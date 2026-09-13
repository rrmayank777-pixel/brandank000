(() => {
  'use strict';

  const TOTAL_FRAMES = 240;
  const CONCURRENCY = 18;
  const LERP_FACTOR = 0.12;

  // DOM Elements
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const loader = document.getElementById('loader');
  const loaderBar = document.getElementById('loader-bar');
  const loaderPercent = document.getElementById('loader-percent');
  const navLinks = document.querySelectorAll('.nav-link');

  // Animation State
  const frames = new Array(TOTAL_FRAMES + 1);
  let loadedCount = 0;
  let targetFrame = 1;
  let currentFrame = 1;
  let lastRenderedFrame = -1;
  let isReady = false;
  let lenisInstance = null;

  // Frame URL Helper
  function getFrameUrl(index) {
    const padded = String(index).padStart(4, '0');
    return `frames/frame_${padded}.png`;
  }

  // Set Canvas Resolution for Retina / High DPI Displays
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    if (lastRenderedFrame > 0) {
      renderFrame(lastRenderedFrame, true);
    }
  }

  // Draw Frame with "Cover" aspect-fit logic
  function renderFrame(index, force = false) {
    if (!force && index === lastRenderedFrame) return;

    let img = frames[index];
    if (!img || !img.complete) {
      img = getNearestLoadedFrame(index);
    }

    if (!img || !img.complete || img.naturalWidth === 0) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    const canvasAspect = cw / ch;
    const imgAspect = iw / ih;

    let drawWidth, drawHeight, offsetX, offsetY;

    if (canvasAspect > imgAspect) {
      drawWidth = cw;
      drawHeight = Math.ceil(cw / imgAspect);
      offsetX = 0;
      offsetY = Math.floor((ch - drawHeight) / 2);
    } else {
      drawWidth = Math.ceil(ch * imgAspect);
      drawHeight = ch;
      offsetX = Math.floor((cw - drawWidth) / 2);
      offsetY = 0;
    }

    ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
    lastRenderedFrame = index;
  }

  // Fallback to closest available frame to prevent flickering
  function getNearestLoadedFrame(target) {
    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      const prev = target - offset;
      if (prev >= 1 && frames[prev] && frames[prev].complete) {
        return frames[prev];
      }
      const next = target + offset;
      if (next <= TOTAL_FRAMES && frames[next] && frames[next].complete) {
        return frames[next];
      }
    }
    return null;
  }

  // Native Scroll Fallback Handler
  function updateScrollTargetFromWindow() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;

    if (maxScroll <= 0) {
      targetFrame = 1;
      return;
    }

    const progress = Math.min(Math.max(scrollTop / maxScroll, 0), 1);
    targetFrame = 1 + progress * (TOTAL_FRAMES - 1);
    updateActiveNav();
  }

  // Active Navigation Pill Highlighting
  function updateActiveNav() {
    const sections = ['hero', 'about', 'services', 'work', 'skills', 'contact', 'testimonials'];
    const scrollPos = (window.scrollY || document.documentElement.scrollTop || 0) + 180;

    for (let i = sections.length - 1; i >= 0; i--) {
      const el = document.getElementById(sections[i]);
      if (el && el.offsetTop <= scrollPos) {
        const targetHref = '#' + sections[i];
        navLinks.forEach((link) => {
          const href = link.getAttribute('href');
          if (href === targetHref || (sections[i] === 'hero' && href === '#about')) {
            link.classList.add('active');
          } else {
            link.classList.remove('active');
          }
        });
        break;
      }
    }
  }

  // Smooth Render Loop using Lenis + Physics-based Lerp
  function tick(time) {
    if (lenisInstance) {
      lenisInstance.raf(time);
    }

    const diff = targetFrame - currentFrame;
    if (Math.abs(diff) > 0.001) {
      currentFrame += diff * LERP_FACTOR;
    } else {
      currentFrame = targetFrame;
    }

    const frameToRender = Math.min(Math.max(Math.round(currentFrame), 1), TOTAL_FRAMES);
    renderFrame(frameToRender);

    requestAnimationFrame(tick);
  }

  // Dismiss loader
  function dismissLoader() {
    if (isReady) return;
    isReady = true;
    loader.classList.add('loaded');
  }

  // Update Loading Screen Progress
  function updateProgress() {
    const percent = Math.min(Math.floor((loadedCount / TOTAL_FRAMES) * 100), 100);
    loaderBar.style.width = `${percent}%`;
    loaderPercent.textContent = `${percent}%`;

    // Release loader as soon as initial batch is ready for immediate interaction
    if (loadedCount >= 24) {
      dismissLoader();
    }
  }

  // Load Single Frame
  function loadFrame(index) {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = getFrameUrl(index);

      const onDone = () => {
        frames[index] = img;
        loadedCount++;
        updateProgress();

        if (index === 1 && lastRenderedFrame < 1) {
          renderFrame(1, true);
        }
        resolve();
      };

      if (img.decode) {
        img.decode().then(onDone).catch(onDone);
      } else {
        img.onload = onDone;
        img.onerror = onDone;
      }
    });
  }

  // Progressive Queue Loader
  async function preloadAllFrames() {
    // Priority 1: Render Frame 1 immediately
    await loadFrame(1);
    renderFrame(1, true);

    // Priority 2: Preload initial buffer
    for (let i = 2; i <= Math.min(20, TOTAL_FRAMES); i++) {
      await loadFrame(i);
    }

    // Safety timeout
    setTimeout(dismissLoader, 800);

    // Stream the rest concurrently in the background
    let currentIndex = 21;

    async function worker() {
      while (currentIndex <= TOTAL_FRAMES) {
        const index = currentIndex++;
        await loadFrame(index);
      }
    }

    const workers = [];
    for (let i = 0; i < CONCURRENCY; i++) {
      workers.push(worker());
    }

    await Promise.all(workers);
    dismissLoader();
  }

  // Smooth anchor scrolling with Lenis
  function setupSmoothNavLinks() {
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', (e) => {
        const href = anchor.getAttribute('href');
        if (href === '#' || href === '') return;
        const target = document.querySelector(href);
        if (target) {
          e.preventDefault();
          if (lenisInstance) {
            lenisInstance.scrollTo(target, { offset: -70, duration: 1.2 });
          } else {
            target.scrollIntoView({ behavior: 'smooth' });
          }
        }
      });
    });
  }

  // Setup Lenis Smooth Scroll
  function setupLenis() {
    if (typeof Lenis !== 'undefined') {
      lenisInstance = new Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        gestureOrientation: 'vertical',
        smoothWheel: true,
        wheelMultiplier: 1.0,
        touchMultiplier: 1.5,
      });

      lenisInstance.on('scroll', (e) => {
        const progress = e.progress !== undefined ? e.progress : (e.scroll / e.limit);
        targetFrame = 1 + Math.min(Math.max(progress, 0), 1) * (TOTAL_FRAMES - 1);
        updateActiveNav();
      });
    } else {
      window.addEventListener('scroll', updateScrollTargetFromWindow, { passive: true });
    }
  }

  // Initialization
  function init() {
    resizeCanvas();
    setupLenis();
    setupSmoothNavLinks();
    updateScrollTargetFromWindow();
    currentFrame = targetFrame;

    window.addEventListener('resize', resizeCanvas, { passive: true });

    // Start 60/120fps physics loop
    requestAnimationFrame(tick);

    // Begin progressive streaming
    preloadAllFrames();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
