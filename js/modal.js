/* ═══════════════════════════════════════════
   modal.js — Unified modal factory + openers
   ═══════════════════════════════════════════ */

/**
 * Bind overlay click, close-button click, and Escape-key handlers
 * for a modal overlay. Returns { open, close } controls.
 *
 * - overlayId: id of the .modal-overlay root
 * - closeId:   id of the close button inside the modal
 *
 * Opening sets body.overflow = hidden; closing restores it.
 */
const FOCUSABLE_SELECTORS =
  'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

function createModal({ overlayId, closeId }) {
  const overlay = document.getElementById(overlayId);
  const closeBtn = document.getElementById(closeId);
  if (!overlay || !closeBtn) {
    return { open: () => {}, close: () => {} };
  }

  let opener = null;
  let removeTrap = null;

  const close = () => {
    overlay.classList.remove('active');
    document.body.style.overflow = '';
    removeTrap?.();
    removeTrap = null;
    opener?.focus();
    opener = null;
  };

  const open = () => {
    opener = document.activeElement;
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';

    const modal = overlay.querySelector('.modal');
    const focusable = [...modal.querySelectorAll(FOCUSABLE_SELECTORS)];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    requestAnimationFrame(() => closeBtn.focus());

    const trapHandler = (e) => {
      if (e.key !== 'Tab') return;
      if (focusable.length === 0) { e.preventDefault(); return; }
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };

    modal.addEventListener('keydown', trapHandler);
    removeTrap = () => modal.removeEventListener('keydown', trapHandler);
  };

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('active')) close();
  });

  return { open, close };
}

/* ─── Team member modal ─── */
const teamModal = createModal({ overlayId: 'modalOverlay', closeId: 'modalClose' });

function openTeamModal(member) {
  const photoContainer = document.getElementById('modalPhoto');
  photoContainer.innerHTML = '';
  photoContainer.appendChild(createPhotoElement(member.photo, member.name));

  document.getElementById('modalName').textContent = member.name;
  document.getElementById('modalRole').textContent = member.role;
  document.getElementById('modalBio').textContent = member.bio;

  document.getElementById('modalTags').innerHTML = member.skills
    .map(s => `<span class="modal-tag">${escapeHtml(s)}</span>`)
    .join('');

  document.getElementById('modalContacts').innerHTML = member.contacts
    .map(c => {
      const iconHtml = c.type === 'email' ? icons.email : icons.telegram;
      const href = c.type === 'email'
        ? `mailto:${c.value}`
        : `https://t.me/${c.value.replace('@', '')}`;
      return `<a href="${escapeUrl(href)}" class="modal-contact" target="_blank" rel="noopener">${iconHtml}${escapeHtml(c.value)}</a>`;
    })
    .join('');

  teamModal.open();
}

/* ─── Project modal ─── */
const projectModal = createModal({ overlayId: 'projectModalOverlay', closeId: 'projectModalClose' });

function openProjectModal(project) {
  document.getElementById('projectModalCover').style.display = 'none';

  document.getElementById('projectModalTag').textContent = project.tag;
  document.getElementById('projectModalTitle').textContent = project.title;
  document.getElementById('projectModalDesc').textContent = project.desc;
  document.getElementById('projectModalTask').textContent = project.task;
  // Result may contain intentional HTML (links) authored in data.json — NOT user input.
  document.getElementById('projectModalResult').innerHTML = project.result;

  const subContainer = document.getElementById('projectModalSubprojects');
  if (project.subprojects && project.subprojects.length > 0) {
    subContainer.innerHTML = project.subprojects
      .map(sp => `
        <div class="subproject-section">
          <h4 class="subproject-title">${escapeHtml(sp.title)}</h4>
          <p class="subproject-desc">${escapeHtml(sp.desc)}</p>
          <div class="modal-section">
            <div class="modal-section-title">Задача</div>
            <p>${escapeHtml(sp.task)}</p>
          </div>
          <div class="modal-section">
            <div class="modal-section-title">Результат</div>
            <p>${escapeHtml(sp.result)}</p>
          </div>
        </div>
      `)
      .join('');
  } else {
    subContainer.innerHTML = '';
  }

  document.getElementById('projectModalStack').innerHTML = project.stack
    .map(s => `<span class="modal-tag">${escapeHtml(s)}</span>`)
    .join('');

  projectModal.open();
}
