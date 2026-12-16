/* ═══════════════════════════════════════════
   render.js — Render sections from data
   ═══════════════════════════════════════════ */

/**
 * Render the entire site from the data object.
 */
function renderSite(data) {
  renderHero(data.meta, data.contacts);
  renderDirections(data.directions);
  renderTechStack(data.techStack);
  renderTeam(data.team);
  renderProjects(data.projects);
  const showRoadmap = data.meta.showRoadmap === true;
  document.getElementById('roadmap').hidden = !showRoadmap;
  document.querySelector('#mainNav a[href="#roadmap"]').hidden = !showRoadmap;
  if (showRoadmap) renderRoadmap(data.roadmap, data.roadmapTeams);
  renderProcess(data.process);
  renderFaq(data.faq);
  renderFooter(data.contacts);
}

/* ─────────── Hero ─────────── */
function renderHero(meta, contacts) {
  document.getElementById('heroTag').textContent = meta.tagline;
  // headline intentionally allows <em> from data — authored, not user input
  document.getElementById('heroHeadline').innerHTML = meta.headline;
  document.getElementById('heroSubtitle').textContent = meta.subtitle;

  document.getElementById('heroMetrics').innerHTML = meta.metrics
    .map(m => `
      <div class="metric">
        <span class="metric-val">${highlightNumeric(m.value)}</span>
        <span class="metric-label">${escapeHtml(m.label)}</span>
      </div>
    `)
    .join('');

  document.getElementById('heroCta').innerHTML = `
    <a href="#idea" aria-haspopup="dialog" class="btn-primary" data-magnetic>
      <span>Предложить идею</span>
      <span class="btn-icon-wrap">${icon('arrow-right', 14)}</span>
    </a>
    <a href="#projects" class="btn-ghost">Смотреть проекты</a>
    <a href="${escapeUrl('mailto:' + contacts.email)}" class="idea-contact">Связаться с нами</a>
  `;
}

/**
 * Wrap the numeric prefix of a metric value with <em>.
 * "50+" → "<em>50</em>+"  "ИИ" → "ИИ"
 */
function highlightNumeric(v) {
  const str = escapeHtml(v);
  const m = String(v).match(/^(\d+)(.*)$/);
  if (!m) return str;
  return `<em>${escapeHtml(m[1])}</em>${escapeHtml(m[2])}`;
}

/* ─────────── Double-bezel card factory ─────────── */
/**
 * Produce the outer + inner double-bezel wrapper HTML, with optional extras.
 *  - cls:   base class ("about-card" | "team-card" | "project-card")
 *  - i:     index for reveal-delay cascade
 *  - inner: HTML string for the inner body
 */
function doubleBezel({ cls, i, inner, attrs = '' }) {
  const delay = (i % 3) + 1;
  return `
    <article class="${cls} reveal reveal-delay-${delay}" data-spotlight ${attrs}>
      <div class="${cls}-inner">${inner}</div>
    </article>
  `;
}

/* ─────────── About (directions) ─────────── */
function renderDirections(directions) {
  const grid = document.getElementById('aboutGrid');
  grid.innerHTML = directions
    .map((d, i) => `
      <div class="about-card reveal reveal-delay-${(i % 3) + 1}">
        <div class="about-card-inner">
          <h3>${escapeHtml(d.title)}</h3>
          <p>${escapeHtml(d.desc)}</p>
        </div>
      </div>
    `)
    .join('');
}

/* ─────────── Tech stack marquee ─────────── */
function renderTechStack(stack) {
  const track = document.getElementById('techTrack');
  const items = stack
    .map(t => `<div class="tech-item"><span class="tech-dot"></span>${escapeHtml(t)}</div>`)
    .join('');
  // Duplicate for seamless loop
  track.innerHTML = items + items;
}

/* ─────────── Team ─────────── */
function renderTeam(team) {
  const grid = document.getElementById('teamGrid');
  grid.innerHTML = '';

  team.forEach((member, i) => {
    const delay = (i % 3) + 1;
    const card = document.createElement('article');
    card.className = `team-card reveal reveal-delay-${delay}`;
    card.setAttribute('data-spotlight', '');
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `Открыть карточку: ${member.name}`);
    const activate = () => openTeamModal(member);
    card.addEventListener('click', activate);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
    });

    const inner = document.createElement('div');
    inner.className = 'team-card-inner';

    const photoDiv = document.createElement('div');
    photoDiv.className = 'team-card-photo';
    photoDiv.appendChild(createPhotoElement(member.photo, member.name));

    inner.innerHTML = `
      <div class="team-card-name">${escapeHtml(member.name)}</div>
      <div class="team-card-role">${escapeHtml(member.role)}</div>
      <div class="team-card-hint">
        <span>Подробнее</span>
        ${icon('arrow-right', 12)}
      </div>
    `;
    inner.prepend(photoDiv);
    card.appendChild(inner);
    grid.appendChild(card);
  });
}

/* Strip HTML tags to get plain text for preview snippets */
function stripHtml(html) {
  const el = document.createElement('div');
  el.innerHTML = html;
  return el.textContent || el.innerText || '';
}

/* ─────────── Projects ─────────── */
function renderProjects(projects) {
  const grid = document.getElementById('projectsGrid');
  grid.innerHTML = '';

  projects.forEach((p, i) => {
    const delay = (i % 3) + 1;
    const card = document.createElement('article');
    card.className = `project-card reveal reveal-delay-${delay}`;
    card.setAttribute('data-spotlight', '');
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `Открыть проект: ${p.title}`);
    const activate = () => openProjectModal(p);
    card.addEventListener('click', activate);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
    });

    const pattern = coverPatterns[p.pattern] || coverPatterns.default;
    const hasImage = p.cover && p.cover.trim() !== '';
    const coverContent = hasImage
      ? `<img src="${escapeAttr(p.cover)}" alt="${escapeAttr(p.title)}" loading="lazy"
             onerror="this.style.display='none'; this.nextElementSibling.style.display='block'; this.parentElement.querySelector('.project-cover-label').style.display='flex';">
         <div class="project-cover-pattern" style="display:none">${pattern}</div>`
      : `<div class="project-cover-pattern">${pattern}</div>`;

    const resultText = stripHtml(p.result || '');
    const resultSnippet = resultText.length > 90 ? resultText.slice(0, 87) + '…' : resultText;

    card.innerHTML = `
      <div class="project-card-inner">
        <div class="project-cover">${coverContent}</div>
        <div class="project-body">
          <div class="project-tag">${escapeHtml(p.tag)}</div>
          <h3>${escapeHtml(p.title)}</h3>
          <p>${escapeHtml(p.desc)}</p>
          ${resultSnippet ? `<div class="project-result-preview">${escapeHtml(resultSnippet)}</div>` : ''}
          <div class="project-stack">
            ${p.stack.map(s => `<span class="project-stack-tag">${escapeHtml(s)}</span>`).join('')}
          </div>
        </div>
      </div>
    `;

    grid.appendChild(card);
  });

}

/* ─────────── Process timeline ─────────── */
function renderProcess(process) {
  const timeline = document.getElementById('processTimeline');
  timeline.innerHTML = process
    .map(step => `
      <div class="process-step">
        <div class="process-step-line"></div>
        <h3>${escapeHtml(step.title)}</h3>
        <p>${escapeHtml(step.desc)}</p>
      </div>
    `)
    .join('');
}

/* ─────────── FAQ accordion ─────────── */
function renderFaq(faq) {
  const list = document.getElementById('faqList');
  list.innerHTML = '';

  faq.forEach(f => {
    const item = document.createElement('div');
    item.className = 'faq-item';
    // f.a may contain intentional HTML links (authored in data.json, not user input)
    item.innerHTML = `
      <div class="faq-q-row">
        <button class="faq-q" aria-expanded="false">
          <span>${escapeHtml(f.q)}</span>
          <span class="faq-q-icon" aria-hidden="true">+</span>
        </button>
      </div>
      <div class="faq-a"><div class="faq-a-inner">${f.a}</div></div>
    `;

    const btn = item.querySelector('.faq-q');
    btn.addEventListener('click', () => {
      const wasActive = item.classList.contains('active');
      list.querySelectorAll('.faq-item').forEach(el => {
        el.classList.remove('active');
        el.querySelector('.faq-q').setAttribute('aria-expanded', 'false');
      });
      if (!wasActive) {
        item.classList.add('active');
        btn.setAttribute('aria-expanded', 'true');
      }
    });

    list.appendChild(item);
  });
}

/* ─────────── Footer ─────────── */
function renderFooter(contacts) {
  document.getElementById('footerContent').innerHTML = `
    <div class="footer-left">
      <div class="footer-brand">X5 Tech</div>
      <div class="footer-copy">© ${new Date().getFullYear()} Команда разработки</div>
    </div>
    <div class="footer-links">
      <a href="${escapeUrl('mailto:' + contacts.email)}" class="footer-link">
        ${icons.email} ${escapeHtml(contacts.email)}
      </a>
      <a href="${escapeUrl(contacts.telegram)}" class="footer-link" target="_blank" rel="noopener">
        ${icons.telegram} Telegram
      </a>
    </div>
  `;
}
