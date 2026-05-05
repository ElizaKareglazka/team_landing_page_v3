/* ═══════════════════════════════════════════
   roadmap.js — Gantt chart
   ═══════════════════════════════════════════ */

let currentRoadmapFilter = '';

/**
 * Render the Gantt chart from roadmap data.
 */
function renderRoadmap(roadmapData, roadmapTeams) {
  const container = document.getElementById('ganttContainer');
  if (!roadmapData || roadmapData.length === 0) {
    container.innerHTML = '<p style="color:var(--text3);font-size:14px;">Roadmap пока пуст.</p>';
    renderRoadmapFilters([], roadmapTeams);
    renderRoadmapCards([]);
    return;
  }

  // Date range
  const allDates = roadmapData.flatMap(r => [r.start, r.end]);
  const minDate = allDates.reduce((a, b) => (a < b ? a : b));
  const maxDate = allDates.reduce((a, b) => (a > b ? a : b));

  const startDate = parseMonth(minDate);
  startDate.setMonth(startDate.getMonth() - 1);
  const endDate = parseMonth(maxDate);
  endDate.setMonth(endDate.getMonth() + 1);

  // Month cells
  const months = [];
  const cursor = new Date(startDate);
  while (cursor <= endDate) {
    months.push({
      year: cursor.getFullYear(),
      month: cursor.getMonth(),
      key: `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  const totalMonths = months.length;

  const today = new Date();
  const todayFraction = getMonthFraction(today, startDate, endDate);
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

  // Build HTML
  let html = '<div class="gantt-chart">';

  // Month headers
  html += '<div class="gantt-header">';
  months.forEach(m => {
    const isCurrent = m.key === todayKey;
    html += `<div class="gantt-month${isCurrent ? ' current' : ''}">${monthNames[m.month]} ${String(m.year).slice(2)}</div>`;
  });
  html += '</div>';

  // Body
  html += '<div class="gantt-body" style="position:relative">';

  // Grid lines
  months.forEach((_, i) => {
    const frac = i / totalMonths;
    html += `<div class="gantt-grid-line" style="left:calc(var(--label-w) + (100% - var(--label-w)) * ${frac})"></div>`;
  });

  // Rows
  roadmapData.forEach((item, idx) => {
    const barLeft = getBarPosition(item.start, months, totalMonths);
    const barRight = getBarPosition(item.end, months, totalMonths);
    const barWidth = barRight - barLeft;

    const statusLabel = item.status === 'in_progress' ? 'В работе'
      : item.status === 'done' ? 'Завершён' : 'Планируется';

    html += `
      <div class="gantt-row" data-team="${escapeAttr(item.team || '')}" data-idx="${idx}">
        <div class="gantt-row-label">${escapeHtml(item.name)}</div>
        <div class="gantt-row-track">
          <div class="gantt-bar ${escapeAttr(item.status)}"
               style="left:${barLeft}%;width:${Math.max(barWidth, 2)}%"
               data-idx="${idx}"
               data-name="${escapeAttr(item.name)}"
               data-start="${escapeAttr(formatMonth(item.start))}"
               data-end="${escapeAttr(formatMonth(item.end))}"
               data-status="${escapeAttr(statusLabel)}"
               data-owner="${escapeAttr(item.owner || '')}"
               data-desc="${escapeAttr(item.description || '')}"></div>
        </div>
      </div>
    `;
  });

  // Today line
  if (todayFraction !== null) {
    const frac = todayFraction / 100;
    html += `<div class="gantt-today" style="left:calc(var(--label-w) + (100% - var(--label-w)) * ${frac})"></div>`;
  }

  html += '</div>'; // body
  html += '</div>'; // chart

  container.innerHTML = html;

  // Wire tooltip via delegation (no inline onmouseenter).
  bindGanttTooltips(container, roadmapData);

  // Mobile card view (shown via CSS on small screens)
  renderRoadmapCards(roadmapData);

  // Reset filter if the active team no longer exists
  if (currentRoadmapFilter && !roadmapTeams?.some(t => t.name === currentRoadmapFilter)) {
    currentRoadmapFilter = '';
  }

  // Filter pills (above gantt)
  renderRoadmapFilters(roadmapData, roadmapTeams);

  // Re-apply active filter after re-render
  if (currentRoadmapFilter) applyRoadmapFilter(currentRoadmapFilter);
}

/**
 * Bar position as % of the track.
 */
function getBarPosition(dateStr, months, totalMonths) {
  const [year, month] = dateStr.split('-').map(Number);
  const idx = months.findIndex(m => m.year === year && m.month === month - 1);
  if (idx === -1) return 0;
  return (idx / totalMonths) * 100;
}

/**
 * Today's fractional position within the range (0..100 or null if out-of-range).
 */
function getMonthFraction(date, startDate, endDate) {
  if (date < startDate || date > endDate) return null;
  const totalMs = endDate.getTime() - startDate.getTime();
  const currentMs = date.getTime() - startDate.getTime();
  return (currentMs / totalMs) * 100;
}

/* ─── Tooltip (delegated) ─── */
const ganttTooltip = document.getElementById('ganttTooltip');

function fillTooltip(bar, roadmapData) {
  document.getElementById('tooltipName').textContent = bar.dataset.name;
  document.getElementById('tooltipMeta').innerHTML =
    `<span>${escapeHtml(bar.dataset.start)} → ${escapeHtml(bar.dataset.end)}</span><span>${escapeHtml(bar.dataset.status)}</span>`;
  document.getElementById('tooltipDesc').textContent = bar.dataset.desc;
  document.getElementById('tooltipOwner').textContent = bar.dataset.owner
    ? `→ ${bar.dataset.owner}` : '';

  // Subprojects
  const subEl = document.getElementById('tooltipSubprojects');
  const idx = parseInt(bar.dataset.idx, 10);
  const item = roadmapData?.[idx];
  const subs = item?.subprojects || [];
  if (subs.length > 0) {
    subEl.innerHTML = `
      <div class="sub-label">Подпроекты</div>
      <ul>${subs.map(s => `<li>${escapeHtml(s.title || s.name || '')}</li>`).join('')}</ul>
    `;
  } else {
    subEl.innerHTML = '';
  }
}

function bindGanttTooltips(container, roadmapData) {
  // Mouse (desktop)
  container.addEventListener('mouseover', (e) => {
    const bar = e.target.closest('.gantt-bar');
    if (!bar) return;
    fillTooltip(bar, roadmapData);
    ganttTooltip.classList.add('visible');
    moveTooltip(e);
  });
  container.addEventListener('mousemove', (e) => {
    if (e.target.closest('.gantt-bar')) moveTooltip(e);
  });
  container.addEventListener('mouseout', (e) => {
    if (e.target.closest('.gantt-bar') && !e.relatedTarget?.closest?.('.gantt-bar')) {
      ganttTooltip.classList.remove('visible');
    }
  });

  // Touch (mobile) — tap a bar to show tooltip, tap elsewhere to dismiss
  container.addEventListener('touchstart', (e) => {
    const bar = e.target.closest('.gantt-bar');
    if (!bar) return;
    e.preventDefault();
    fillTooltip(bar, roadmapData);
    const touch = e.touches[0];
    const x = Math.min(touch.clientX + 12, window.innerWidth - 296);
    const y = Math.max(touch.clientY - 100, 8);
    ganttTooltip.style.left = x + 'px';
    ganttTooltip.style.top = y + 'px';
    ganttTooltip.classList.add('visible');
  }, { passive: false });

  document.addEventListener('touchstart', (e) => {
    if (!e.target.closest('.gantt-bar') && !e.target.closest('#ganttTooltip')) {
      ganttTooltip.classList.remove('visible');
    }
  }, { passive: true });
}

/* ─── Mobile card list (alternative to Gantt on small screens) ─── */
function renderRoadmapCards(roadmapData) {
  const roadmapSection = document.getElementById('roadmap');
  let cardsEl = roadmapSection.querySelector('.roadmap-cards');
  if (!cardsEl) {
    cardsEl = document.createElement('div');
    cardsEl.className = 'roadmap-cards';
    const ganttEl = roadmapSection.querySelector('.gantt');
    ganttEl?.insertAdjacentElement('afterend', cardsEl);
  }

  const statusLabel = { in_progress: 'В работе', done: 'Завершён', planned: 'Планируется' };

  cardsEl.innerHTML = roadmapData.map(item => {
    const subs = item.subprojects || [];
    const subsHtml = subs.length > 0 ? `
      <div class="roadmap-card-subprojects">
        <div class="roadmap-card-subprojects-label">Подпроекты</div>
        <ul>${subs.map(s => `<li>${escapeHtml(s.title || s.name || '')}</li>`).join('')}</ul>
      </div>
    ` : '';
    return `
    <div class="roadmap-card" data-team="${escapeAttr(item.team || '')}">
      <div class="roadmap-card-bar ${escapeAttr(item.status)}"></div>
      <div>
        ${item.team ? `<div class="roadmap-card-team">${escapeHtml(item.team)}</div>` : ''}
        <div class="roadmap-card-name">${escapeHtml(item.name)}</div>
        <div class="roadmap-card-meta">
          ${escapeHtml(formatMonth(item.start))} → ${escapeHtml(formatMonth(item.end))}
          · ${escapeHtml(statusLabel[item.status] || item.status)}
        </div>
        ${item.description ? `<div class="roadmap-card-desc">${escapeHtml(item.description)}</div>` : ''}
        ${subsHtml}
      </div>
    </div>
  `;
  }).join('');
}

/* ─── Filter pills ─── */
function renderRoadmapFilters(roadmapData, roadmapTeams) {
  const roadmapSection = document.getElementById('roadmap');
  const headerReveal = roadmapSection.querySelector(':scope > .reveal');

  // Remove old filters
  roadmapSection.querySelector('.roadmap-filters')?.remove();

  if (!roadmapTeams || roadmapTeams.length === 0) return;

  const filtersEl = document.createElement('div');
  filtersEl.className = 'roadmap-filters reveal';

  // "Все" pill
  const allPill = document.createElement('button');
  allPill.type = 'button';
  allPill.className = 'roadmap-filter-pill' + (currentRoadmapFilter === '' ? ' active' : '');
  allPill.textContent = 'Все';
  allPill.dataset.team = '';
  filtersEl.appendChild(allPill);

  roadmapTeams.forEach(team => {
    const count = roadmapData.filter(r => r.team === team.name).length;
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'roadmap-filter-pill' + (currentRoadmapFilter === team.name ? ' active' : '');
    pill.textContent = count > 0 ? `${team.name} · ${count}` : team.name;
    pill.dataset.team = team.name;
    filtersEl.appendChild(pill);
  });

  // Insert after section header (.reveal), before the gantt
  headerReveal?.insertAdjacentElement('afterend', filtersEl);

  filtersEl.addEventListener('click', (e) => {
    const pill = e.target.closest('.roadmap-filter-pill');
    if (!pill) return;
    filtersEl.querySelectorAll('.roadmap-filter-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    currentRoadmapFilter = pill.dataset.team || '';
    applyRoadmapFilter(currentRoadmapFilter);
  });
}

function applyRoadmapFilter(teamName) {
  document.querySelectorAll('#ganttContainer .gantt-row').forEach(row => {
    const match = !teamName || row.dataset.team === teamName;
    row.style.display = match ? '' : 'none';
  });
  document.querySelectorAll('.roadmap-card').forEach(card => {
    const match = !teamName || card.dataset.team === teamName;
    card.style.display = match ? '' : 'none';
  });
}

function moveTooltip(event) {
  ganttTooltip.style.left = (event.clientX + 16) + 'px';
  ganttTooltip.style.top = (event.clientY - 10) + 'px';
}
