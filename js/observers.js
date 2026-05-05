/* ═══════════════════════════════════════════
   observers.js — IntersectionObservers, theme toggle, nav
   ═══════════════════════════════════════════ */

/**
 * Theme toggle — dark/light.
 * The theme itself is applied from an inline <head> script to prevent flash;
 * this only wires the toggle button.
 */
function initThemeToggle() {
  const btn = document.getElementById('themeToggle');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
  });
}

/**
 * IntersectionObserver-driven reveal-on-scroll for .reveal elements.
 */
function initScrollReveal() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) entry.target.classList.add('visible');
      });
    },
    { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
  );
  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}

/**
 * Highlight the nav link of the top-most visible section.
 * Also wires the mobile burger menu.
 */
function initNavHighlight() {
  const navLinks = document.querySelectorAll('#mainNav a');
  const sections = document.querySelectorAll('section[id]');
  const visible = new Set();

  const setActive = (id) => {
    navLinks.forEach(a => {
      a.classList.toggle('active', a.getAttribute('href') === '#' + id);
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        const id = entry.target.getAttribute('id');
        if (entry.isIntersecting) visible.add(id);
        else visible.delete(id);
      });
      for (const section of sections) {
        if (visible.has(section.getAttribute('id'))) {
          setActive(section.getAttribute('id'));
          return;
        }
      }
    },
    { rootMargin: '-35% 0px -55% 0px', threshold: 0 }
  );
  sections.forEach(s => observer.observe(s));

  // Burger menu
  const burger = document.getElementById('burger');
  const nav = document.getElementById('mainNav');
  if (burger && nav) {
    burger.setAttribute('aria-expanded', 'false');
    burger.addEventListener('click', () => {
      burger.classList.toggle('active');
      nav.classList.toggle('open');
      burger.setAttribute('aria-expanded', nav.classList.contains('open') ? 'true' : 'false');
    });
    navLinks.forEach(a => {
      a.addEventListener('click', () => {
        burger.classList.remove('active');
        nav.classList.remove('open');
        burger.setAttribute('aria-expanded', 'false');
      });
    });
  }
}
