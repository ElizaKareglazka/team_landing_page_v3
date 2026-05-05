/* ═══════════════════════════════════════════
   effects.js — Cursor/scroll visual effects
   ═══════════════════════════════════════════ */

const _hasCoarsePointer = () =>
  window.matchMedia('(pointer: coarse)').matches;

/**
 * Spotlight hover — cursor-tracked radial highlight on [data-spotlight] elements.
 * Sets --mx/--my (% within element) and --spot (0|1) as CSS vars.
 * Single delegated mousemove listener for perf.
 */
function initSpotlight() {
  if (_hasCoarsePointer()) return;
  const onMove = (e) => {
    const el = e.target.closest('[data-spotlight]');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(2) + '%');
    el.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(2) + '%');
    el.style.setProperty('--spot', '1');
  };
  const onLeave = (e) => {
    const el = e.target.closest?.('[data-spotlight]');
    if (el) el.style.setProperty('--spot', '0');
  };
  document.addEventListener('mousemove', onMove, { passive: true });
  document.addEventListener('mouseout', onLeave, { passive: true });
}

/**
 * Magnetic hover — [data-magnetic] elements pull toward cursor within a radius.
 */
function initMagnetic() {
  if (_hasCoarsePointer()) return;
  const strength = 0.22;
  const radius = 80;
  document.querySelectorAll('[data-magnetic]').forEach(el => {
    el.addEventListener('mousemove', (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      if (Math.hypot(dx, dy) > radius) { el.style.transform = ''; return; }
      el.style.transform = `translate3d(${dx * strength}px, ${dy * strength}px, 0)`;
    });
    el.addEventListener('mouseleave', () => { el.style.transform = ''; });
  });
}

/**
 * CountUp — animates numeric metric values when they enter the viewport.
 * Respects prefers-reduced-motion.
 */
function initCountUp() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const DURATION = 900;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);

      const em = entry.target.querySelector('em');
      if (!em) return;

      const raw = em.textContent;
      const num = parseInt(raw, 10);
      if (isNaN(num) || num <= 1) return;

      const suffix = raw.replace(/^\d+/, '');
      let startTime = null;

      const step = (timestamp) => {
        if (!startTime) startTime = timestamp;
        const progress = Math.min((timestamp - startTime) / DURATION, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        em.textContent = Math.floor(eased * num) + suffix;
        if (progress < 1) requestAnimationFrame(step);
        else em.textContent = num + suffix;
      };

      em.textContent = '0' + suffix;
      requestAnimationFrame(step);
    });
  }, { threshold: 0.7 });

  document.querySelectorAll('.metric-val').forEach(el => observer.observe(el));
}

/**
 * Scroll progress — fills #scrollProgress as the user scrolls.
 * rAF-throttled.
 */
function initScrollProgress() {
  const bar = document.getElementById('scrollProgress');
  if (!bar) return;
  let ticking = false;
  const update = () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    const pct = max > 0 ? (h.scrollTop / max) : 0;
    bar.style.transform = `scaleX(${pct.toFixed(4)})`;
    ticking = false;
  };
  document.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(update);
      ticking = true;
    }
  }, { passive: true });
  update();
}
