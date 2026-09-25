'use strict';

// Keep anchor targets clear of the navigation at every screen size and zoom level.
const navigation = document.querySelector('.site-nav');
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--nav-height', `${navigation.getBoundingClientRect().height}px`);
}).observe(navigation);

// Links remain usable at full resolution when JavaScript is unavailable.
const viewer = document.querySelector('.image-viewer');
const expandedImage = viewer.querySelector('img');

if (typeof viewer.showModal === 'function') {
  document.querySelectorAll('.figure-link').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      expandedImage.src = link.href;
      expandedImage.alt = link.querySelector('img').alt;
      expandedImage.classList.toggle('paper-matte', link.classList.contains('paper-matte'));
      viewer.showModal();
      viewer.scrollTop = 0;
    });
  });

  viewer.querySelector('.close-viewer').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', (event) => {
    const bounds = viewer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) viewer.close();
  });
}

// Change definition without losing the viewer's place in the main film.
const mainVideo = document.querySelector('#main-video');
const quality = document.querySelector('#video-quality');
quality.closest('label').hidden = false;
let pendingVideoState = null;

quality.addEventListener('change', () => {
  pendingVideoState = pendingVideoState || {
    time: mainVideo.currentTime,
    playing: !mainVideo.paused,
    rate: mainVideo.playbackRate,
  };
  mainVideo.src = quality.value;
  mainVideo.load();
});

mainVideo.addEventListener('loadedmetadata', () => {
  if (!pendingVideoState) return;
  const state = pendingVideoState;
  pendingVideoState = null;
  mainVideo.currentTime = Math.min(state.time, mainVideo.duration);
  mainVideo.playbackRate = state.rate;
  if (state.playing) playVideo(mainVideo);
});

// Autoplay may be blocked by browser preferences; native controls remain available.
function playVideo(video) {
  video.play().catch((error) => {
    if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') {
      console.warn('Video playback could not start:', error);
    }
  });
}

const gallery = document.querySelector('.jellyfish-gallery');
const track = gallery.querySelector('.gallery-track');
const slides = [...gallery.querySelectorAll('.gallery-slide')];
const dots = [...gallery.querySelectorAll('.gallery-dots button')];
const toggle = gallery.querySelector('.gallery-toggle');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const galleryInterval = 10000;
let activeSlide = 0;
let paused = reducedMotion.matches;
let inView = false;
let finishSelectedClip = false;
let advanceTimer;
let scrollTimer;
gallery.querySelector('.gallery-controls').hidden = false;

function canRotateGallery() {
  return !paused && inView && !document.hidden && !viewer.open;
}

function scheduleAdvance() {
  window.clearTimeout(advanceTimer);
  if (!canRotateGallery() || finishSelectedClip || slides[activeSlide].querySelector('video').paused) return;
  advanceTimer = window.setTimeout(() => showSlide(activeSlide + 1), galleryInterval);
}

function updateGallery() {
  toggle.textContent = paused ? 'Play slideshow' : 'Pause slideshow';
  // A manually selected clip may have finished just before the tab was hidden.
  if (finishSelectedClip && slides[activeSlide].querySelector('video').ended && canRotateGallery()) {
    showSlide(activeSlide + 1);
    return;
  }
  slides.forEach((slide, index) => {
    const selected = index === activeSlide;
    slide.inert = !selected;
    dots[index].setAttribute('aria-current', String(selected));
    const video = slide.querySelector('video');
    video.loop = !(selected && finishSelectedClip);
    if (selected && inView && !document.hidden && !viewer.open &&
        (!reducedMotion.matches || !paused) && !(finishSelectedClip && video.ended)) {
      playVideo(video);
    } else {
      video.pause();
    }
  });
  scheduleAdvance();
}

function alignSlide(behaviour = reducedMotion.matches ? 'instant' : 'smooth') {
  const left = slides[activeSlide].offsetLeft - track.firstElementChild.offsetLeft;
  track.scrollTo({ left, behavior: behaviour });
}

function showSlide(index, manual = false) {
  const nextSlide = (index + slides.length) % slides.length;
  const forwards = index === activeSlide + 1;
  const backwards = index === activeSlide - 1;
  const wrapsForwards = forwards && slides[nextSlide] === track.firstElementChild;
  const wrapsBackwards = backwards && slides[nextSlide] === track.lastElementChild;
  if (wrapsForwards || wrapsBackwards) {
    // Move only the off-screen slide, keeping the current frame in place.
    // Reusing the video element also preserves its playback position.
    track.classList.add('is-reordering');
    if (wrapsForwards) track.append(track.firstElementChild);
    else track.prepend(track.lastElementChild);
    alignSlide('instant');
    // Commit the invisible rebase before starting the next smooth scroll.
    void track.offsetWidth;
    track.classList.remove('is-reordering');
  }
  activeSlide = nextSlide;
  finishSelectedClip = manual;
  const video = slides[activeSlide].querySelector('video');
  if (manual && video.ended) video.currentTime = 0;
  // Pausing inactive videos preserves their positions across gallery rotations.
  alignSlide();
  updateGallery();
}

toggle.addEventListener('click', () => {
  paused = !paused;
  updateGallery();
});
gallery.querySelector('.gallery-previous').addEventListener('click', () => showSlide(activeSlide - 1, true));
gallery.querySelector('.gallery-next').addEventListener('click', () => showSlide(activeSlide + 1, true));
dots.forEach((dot, index) => dot.addEventListener('click', () => showSlide(index, true)));

slides.forEach((slide, index) => {
  const video = slide.querySelector('video');
  video.addEventListener('playing', () => {
    if (index === activeSlide) scheduleAdvance();
  });
  video.addEventListener('ended', () => {
    if (index === activeSlide && finishSelectedClip) updateGallery();
  });
  // Using the native video controls also gives this clip time to finish.
  ['pointerdown', 'keydown'].forEach((eventName) => video.addEventListener(eventName, () => {
    if (index !== activeSlide) return;
    finishSelectedClip = true;
    video.loop = false;
    scheduleAdvance();
  }));
});

// Keep swipe/trackpad navigation in sync with the selected film and controls.
track.addEventListener('scroll', () => {
  window.clearTimeout(advanceTimer);
  window.clearTimeout(scrollTimer);
  scrollTimer = window.setTimeout(() => {
    const firstLeft = track.firstElementChild.offsetLeft;
    const index = slides.reduce((nearest, slide, candidate) => {
      const distance = Math.abs(slide.offsetLeft - firstLeft - track.scrollLeft);
      const nearestDistance = Math.abs(slides[nearest].offsetLeft - firstLeft - track.scrollLeft);
      return distance < nearestDistance ? candidate : nearest;
    }, 0);
    if (index !== activeSlide) {
      showSlide(index, true);
      return;
    }
    updateGallery();
  }, 160);
}, { passive: true });
track.addEventListener('keydown', (event) => {
  if (event.target !== track || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  showSlide(activeSlide + (event.key === 'ArrowRight' ? 1 : -1), true);
});

new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting && entry.intersectionRatio >= 0.35;
  updateGallery();
}, { threshold: [0, 0.35] }).observe(track);
new ResizeObserver(() => alignSlide('instant')).observe(track);
new MutationObserver(updateGallery).observe(viewer, { attributes: true, attributeFilter: ['open'] });
document.addEventListener('visibilitychange', updateGallery);
reducedMotion.addEventListener('change', () => {
  paused = reducedMotion.matches;
  updateGallery();
});
updateGallery();
