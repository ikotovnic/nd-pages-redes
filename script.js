const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const desktopPointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const revealElements = [...document.querySelectorAll('[data-reveal]')];
const parallaxElements = [...document.querySelectorAll('[data-parallax]')];
const hero = document.querySelector('[data-hero-parallax]');

const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.replace('awaiting', 'revealed');
    observer.unobserve(entry.target);
  }
}, { threshold: 0.08, rootMargin: '0px 0px 24px' }) : null;

const stories = [...document.querySelectorAll('[data-motion-story]')];
const frameSection = document.querySelector('[data-frame-sequence]');
const canvas = frameSection.querySelector('canvas');
const frameContext = canvas.getContext('2d', { alpha: false });
const mobileFrames = matchMedia('(max-width: 680px)');
const gallery = document.querySelector('[data-horizontal-gallery]');
const galleryWindow = gallery.querySelector('.space-window');
const galleryTrack = gallery.querySelector('.space-track');
const galleryCards = [...galleryTrack.querySelectorAll('.space-pair')];
const galleryControls = gallery.querySelector('.space-controls');
const galleryButtons = [...galleryControls.querySelectorAll('button')];
const dailyLayers = [...document.querySelectorAll('[data-daily-float]')].map(element => ({
  element,
  amplitudes: element.dataset.dailyFloat.split(' ').map(Number),
}));

const clamp01 = value => Math.max(0, Math.min(1, value));
const progressOf = (bounds, start, end) => clamp01((start - bounds.top) / (start - end));
const channel = (start, end, ratio) => Math.round(start + (end - start) * ratio);

function paintHero(range) {
  const bounds = hero.getBoundingClientRect();
  const travel = clamp01(-bounds.top / bounds.height);
  const tint = clamp01(travel / 0.4);
  if (!travel && !hero.style.getPropertyValue('--hero-bg')) return;
  const rgb = [channel(32, 245, tint), channel(32, 245, tint), channel(32, 247, tint)];
  const light = rgb[1] >= 117;
  hero.style.setProperty('--hero-bg', `rgb(${rgb.join(' ')})`);
  hero.style.setProperty('--hero-ink', light ? '#000' : '#fff');
  // Keep the award text readable through the neutral middle of the transition.
  hero.style.setProperty('--hero-accent', tint < 0.2 ? '#f07955' : tint > 0.76 ? '#a93619' : 'var(--hero-ink)');
  hero.style.setProperty('--hero-title-y', `${(travel * 112 * range).toFixed(2)}px`);
  hero.style.setProperty('--hero-building-y', `${(travel * -52 * range).toFixed(2)}px`);
  hero.style.setProperty('--hero-sun-y', `${(travel * 67 * range).toFixed(2)}px`);
}

function paintStories(range) {
  for (const story of stories) {
    const bounds = story.getBoundingClientRect();
    if (bounds.bottom < 0 || bounds.top > innerHeight) continue;
    const progress = progressOf(bounds, innerHeight * 0.95, -bounds.height * 0.62);
    const sweep = (progress - 0.5) * 2;
    const direction = story.dataset.motionStory === 'reverse' ? -1 : 1;
    const distance = Math.min(111, bounds.width * 0.092) * range;
    story.style.setProperty('--story-image-x', `${(sweep * distance * direction).toFixed(2)}px`);
    story.style.setProperty('--story-text-x', `${(-sweep * distance * direction * 0.73).toFixed(2)}px`);
    story.style.setProperty('--story-r', `${(sweep * 5.5 * direction * range).toFixed(2)}deg`);
  }
}

let galleryDistance = 0;
let galleryFrame = 0;
let galleryAutoPosition = null;
let galleryTarget = null;
function measureGallery() {
  galleryDistance = Math.max(0, galleryTrack.scrollWidth - galleryWindow.clientWidth);
  const linked = galleryDistance > 0 && !reducedMotion.matches;
  gallery.classList.toggle('scroll-linked', linked);
  galleryControls.hidden = galleryDistance <= 1;
  updateGalleryButtons();
  if (linked) scheduleParallax();
  scheduleGalleryCards();
}
function paintGallery() {
  if (!galleryDistance || !gallery.classList.contains('scroll-linked')) return;
  const bounds = gallery.getBoundingClientRect();
  const progress = progressOf(bounds, innerHeight * 0.72, -bounds.height * 0.57);
  const automatic = progress * galleryDistance;
  const previous = galleryAutoPosition;
  galleryAutoPosition = automatic;
  if (previous === null || Math.abs(automatic - previous) > 0.75) {
    const current = galleryTarget ?? galleryWindow.scrollLeft;
    galleryTarget = null;
    galleryWindow.scrollLeft = previous === null ? automatic : current + automatic - previous;
    updateGalleryButtons();
  }
  scheduleGalleryCards();
}
function updateGalleryButtons() {
  const position = galleryTarget ?? galleryWindow.scrollLeft;
  galleryButtons[0].disabled = position <= 1;
  galleryButtons[1].disabled = position >= galleryDistance - 1;
}
function stepGallery(direction) {
  const width = galleryWindow.clientWidth;
  const position = galleryTarget ?? galleryWindow.scrollLeft;
  const targets = [...new Set(galleryCards.map(card => Math.max(0, Math.min(
    galleryDistance, card.offsetLeft + card.offsetWidth / 2 - width / 2
  ))))];
  let nearest = 0;
  for (let i = 1; i < targets.length; i++) {
    if (Math.abs(targets[i] - position) < Math.abs(targets[nearest] - position)) nearest = i;
  }
  galleryTarget = targets[nearest + direction] ?? (direction > 0 ? galleryDistance : 0);
  galleryWindow.scrollTo({ left: galleryTarget, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  updateGalleryButtons();
}
function paintGalleryCards() {
  galleryFrame = 0;
  if (reducedMotion.matches) return;
  const width = galleryWindow.clientWidth;
  if (!width) return;
  const compact = width <= 680 || !desktopPointer.matches;
  const center = galleryWindow.scrollLeft + width / 2;
  for (const card of galleryCards) {
    const cardWidth = card.offsetWidth;
    const distance = card.offsetLeft + cardWidth / 2 - center;
    const direction = Math.sign(distance);
    const edge = clamp01(Math.abs(distance) / (width / 2 + cardWidth * 0.2));
    const focus = Math.exp(-2.6 * (Math.abs(distance) / cardWidth) ** 2);
    const turn = direction * edge ** 0.7 * (compact ? 26 : 39);
    const distortion = -direction * edge * (compact ? 2.7 : 4.6);
    const scale = 1 + focus * (compact ? 0.16 : 0.24) - edge * 0.095;
    card.style.setProperty('--card-turn', `${turn.toFixed(2)}deg`);
    card.style.setProperty('--card-skew', `${distortion.toFixed(2)}deg`);
    card.style.setProperty('--card-scale-x', (scale - edge * 0.075).toFixed(4));
    card.style.setProperty('--card-scale-y', scale.toFixed(4));
    card.style.setProperty('--card-order', String(Math.round((1 - edge) * 100)));
  }
}
function scheduleGalleryCards() {
  if (!galleryFrame && !reducedMotion.matches) galleryFrame = requestAnimationFrame(paintGalleryCards);
}

function paintDailyLayers(range) {
  for (const { element, amplitudes: [x, y] } of dailyLayers) {
    const bounds = element.getBoundingClientRect();
    if (bounds.bottom < 0 || bounds.top > innerHeight) continue;
    const center = bounds.top + bounds.height / 2;
    const travel = (clamp01((innerHeight - center) / innerHeight) * 2 - 1) * range;
    element.style.setProperty('--daily-x', `${desktopPointer.matches ? (x * travel).toFixed(2) : 0}px`);
    element.style.setProperty('--daily-y', `${(y * travel).toFixed(2)}px`);
  }
}

const frameCount = 150;
const frameCache = new Map();
const pendingFrames = new Set();
const failedFrames = new Set();
let frameVariant = mobileFrames.matches ? 'mobile' : 'desktop';
let desiredFrame = 0;
let displayedFrame = -1;
let previousDesiredFrame = 0;

function frameKey(index) { return `${frameVariant}/${index}`; }
function drawSequenceFrame() {
  if (!frameContext || reducedMotion.matches || displayedFrame === desiredFrame) return;
  const bitmap = frameCache.get(frameKey(desiredFrame));
  if (!bitmap) return;
  if (canvas.width !== bitmap.naturalWidth || canvas.height !== bitmap.naturalHeight) {
    canvas.width = bitmap.naturalWidth;
    canvas.height = bitmap.naturalHeight;
  }
  frameContext.drawImage(bitmap, 0, 0);
  canvas.hidden = false;
  displayedFrame = desiredFrame;
  frameSection.dataset.displayedFrame = displayedFrame;
}
function queueSequenceFrames() {
  if (!frameContext || reducedMotion.matches) return;
  const direction = desiredFrame >= previousDesiredFrame ? 1 : -1;
  const candidateFrames = [desiredFrame];
  for (let gap = 1; gap <= 5; gap++) candidateFrames.push(desiredFrame + direction * gap, desiredFrame - direction * gap);
  for (const index of candidateFrames) {
    if (pendingFrames.size >= 3) break;
    if (index < 0 || index >= frameCount) continue;
    const key = frameKey(index);
    if (frameCache.has(key) || pendingFrames.has(key) || failedFrames.has(key)) continue;
    const variant = frameVariant;
    const image = new Image();
    pendingFrames.add(key);
    image.src = `assets/nearhome/${variant}/${String(index).padStart(3, '0')}.webp`;
    image.decode().then(() => {
      if (variant !== frameVariant || reducedMotion.matches) return;
      frameCache.set(key, image);
      while (frameCache.size > 22) frameCache.delete(frameCache.keys().next().value);
      drawSequenceFrame();
    }).catch(() => failedFrames.add(key)).finally(() => {
      pendingFrames.delete(key);
      const bounds = frameSection.getBoundingClientRect();
      if (bounds.top < innerHeight + 250 && bounds.bottom > -200) queueSequenceFrames();
    });
  }
}
function paintSequence() {
  const bounds = frameSection.getBoundingClientRect();
  if (bounds.top > innerHeight + 250 || bounds.bottom < -200) return;
  const amount = progressOf(bounds, innerHeight * 0.78, Math.min(0, innerHeight * 0.25 - bounds.height));
  const next = Math.round(amount * (frameCount - 1));
  if (next !== desiredFrame) {
    previousDesiredFrame = desiredFrame;
    desiredFrame = next;
  }
  drawSequenceFrame();
  queueSequenceFrames();
}
function resetSequence() {
  frameVariant = mobileFrames.matches ? 'mobile' : 'desktop';
  displayedFrame = -1;
  canvas.hidden = true;
  delete frameSection.dataset.displayedFrame;
  frameCache.clear();
  failedFrames.clear();
}

let parallaxFrame = 0;
function paintParallax() {
  parallaxFrame = 0;
  if (reducedMotion.matches) return;
  const range = desktopPointer.matches ? 1 : 0.5;
  paintHero(range);
  paintStories(range);
  paintGallery();
  paintDailyLayers(range);
  paintSequence();
  for (const section of parallaxElements) {
    const courtyard = section.dataset.parallax === 'courtyard';
    const daily = section.dataset.parallax === 'daily';
    if (!courtyard && !daily && !desktopPointer.matches) continue;
    const bounds = section.getBoundingClientRect();
    if (bounds.bottom <= 0 || bounds.top >= innerHeight) continue;
    const progress = progressOf(bounds, innerHeight, -bounds.height);
    let amplitude = Math.min(26, bounds.height * 0.042);
    if (courtyard) amplitude = Math.min(58, bounds.height * 0.095) * range;
    if (daily) amplitude = Math.min(56, bounds.height * 0.075) * range;
    section.style.setProperty('--parallax', `${((progress * 2 - 1) * amplitude).toFixed(2)}px`);
  }
}
function scheduleParallax() {
  if (!parallaxFrame && !reducedMotion.matches) parallaxFrame = requestAnimationFrame(paintParallax);
}

let scrollFrame = 0;
let targetScroll = window.scrollY;
let renderedScroll = targetScroll;
let previousTime = 0;
const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - innerHeight);
const clampScroll = value => Math.min(maxScroll(), Math.max(0, value));

function resumeNativeScroll() {
  cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  previousTime = 0;
  targetScroll = renderedScroll = window.scrollY;
}
function lerpScroll(time) {
  const elapsed = previousTime ? Math.min(50, time - previousTime) : 16.7;
  previousTime = time;
  targetScroll = clampScroll(targetScroll);
  const remaining = targetScroll - renderedScroll;
  const settled = Math.abs(remaining) < 0.85;
  renderedScroll = settled ? targetScroll : renderedScroll + remaining * (1 - Math.exp(-elapsed / 135));
  window.scrollTo({ top: renderedScroll, behavior: 'instant' });
  if (settled) {
    scrollFrame = 0;
    previousTime = 0;
  } else {
    scrollFrame = requestAnimationFrame(lerpScroll);
  }
}

function isNestedScrollable(target, direction) {
  for (let node = target; node instanceof HTMLElement && node !== document.body; node = node.parentElement) {
    if (node.matches('dialog, input, textarea, select, [contenteditable]')) return true;
    if (!/auto|scroll/.test(getComputedStyle(node).overflowY)) continue;
    const remaining = node.scrollHeight - node.clientHeight - node.scrollTop;
    if ((direction > 0 && remaining > 1) || (direction < 0 && node.scrollTop > 0)) return true;
  }
  return false;
}
function onWheel(event) {
  if (reducedMotion.matches || !desktopPointer.matches || !event.cancelable ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented ||
      Math.abs(event.deltaX) >= Math.abs(event.deltaY) || isNestedScrollable(event.target, event.deltaY)) return;
  if (!scrollFrame) targetScroll = renderedScroll = window.scrollY;
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
  const next = clampScroll(targetScroll + event.deltaY * unit);
  if (next === targetScroll && !scrollFrame) return;
  event.preventDefault();
  targetScroll = next;
  if (!scrollFrame) scrollFrame = requestAnimationFrame(lerpScroll);
}

function resetMotionSettings() {
  resumeNativeScroll();
  document.documentElement.classList.toggle('motion-ready', !reducedMotion.matches);
  if (reducedMotion.matches) {
    observer?.disconnect();
    revealElements.forEach(element => element.classList.remove('awaiting'));
  }
  if (reducedMotion.matches) {
    for (const name of ['title-y', 'building-y', 'sun-y', 'bg', 'ink', 'accent']) hero.style.removeProperty(`--hero-${name}`);
    stories.forEach(story => ['--story-image-x', '--story-text-x', '--story-r'].forEach(name => story.style.removeProperty(name)));
    resetSequence();
    parallaxElements.forEach(element => element.style.removeProperty('--parallax'));
    dailyLayers.forEach(({ element }) => {
      element.style.removeProperty('--daily-x');
      element.style.removeProperty('--daily-y');
    });
  } else if (!desktopPointer.matches) {
    parallaxElements.filter(element => !element.dataset.parallax)
      .forEach(element => element.style.removeProperty('--parallax'));
  }
  measureGallery();
  scheduleParallax();
}
if (!reducedMotion.matches && observer) {
  for (const element of revealElements) {
    if (element.getBoundingClientRect().top <= innerHeight) continue;
    element.classList.add('awaiting');
    observer.observe(element);
  }
}
resetMotionSettings();
mobileFrames.addEventListener('change', () => {
  resetSequence();
  scheduleParallax();
});
const galleryResize = new ResizeObserver(measureGallery);
galleryResize.observe(galleryWindow);
galleryResize.observe(galleryTrack);
galleryWindow.addEventListener('scroll', () => {
  if (galleryTarget !== null && Math.abs(galleryWindow.scrollLeft - galleryTarget) < 1) galleryTarget = null;
  updateGalleryButtons();
  scheduleGalleryCards();
}, { passive: true });
galleryWindow.addEventListener('pointerdown', () => { galleryTarget = null; }, { passive: true });
galleryButtons.forEach(button => button.addEventListener('click', () => stepGallery(Number(button.dataset.galleryStep))));
let wheelAttached = false;
function syncWheel() {
  const shouldAttach = desktopPointer.matches && !reducedMotion.matches;
  if (shouldAttach === wheelAttached) return;
  if (shouldAttach) window.addEventListener('wheel', onWheel, { passive: false });
  else window.removeEventListener('wheel', onWheel);
  wheelAttached = shouldAttach;
}
syncWheel();
for (const media of [reducedMotion, desktopPointer]) {
  media.addEventListener('change', () => {
    resetMotionSettings();
    syncWheel();
  });
}
window.addEventListener('scroll', () => {
  if (scrollFrame && Math.abs(window.scrollY - renderedScroll) > 2) resumeNativeScroll();
  scheduleParallax();
}, { passive: true });
window.addEventListener('resize', resetMotionSettings, { passive: true });
window.addEventListener('keydown', event => {
  if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) resumeNativeScroll();
});
window.addEventListener('pointerdown', resumeNativeScroll, { passive: true });
window.addEventListener('hashchange', resumeNativeScroll);
