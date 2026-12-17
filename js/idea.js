/* The browser only talks to the same-origin intake service. */
(() => {
  const el = name => document.getElementById('idea' + name);
  const dialog = el('Dialog');
  const storageKey = 'idea-session';
  const files = [];
  let config, state, busy = false;
  let token = sessionStorage.getItem(storageKey);

  const draftFields = { summary: el('DraftSummary'), description: el('DraftDescription') };

  // Only edits for this tab and this submission may be restored after a reload.
  function draftKey(field) {
    return storageKey + ':' + token + ':' + field;
  }

  function clearEdits() {
    for (const [field, input] of Object.entries(draftFields)) {
      sessionStorage.removeItem(draftKey(field));
      input.value = '';
      input.setCustomValidity('');
    }
  }

  for (const [field, input] of Object.entries(draftFields)) {
    input.oninput = () => {
      input.setCustomValidity('');
      if (field === 'summary') input.value = input.value.replace(/[\r\n]+/g, ' ');
      sessionStorage.setItem(draftKey(field), input.value);
    };
  }

  function showError(text = '') {
    el('Error').textContent = text;
  }

  function renderFiles() {
    el('FileList').replaceChildren();
    files.forEach((file, i) => {
      const row = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = file.name;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Убрать ' + file.name);
      remove.innerHTML = icon('close');
      remove.addEventListener('click', () => {
        files.splice(i, 1);
        showError();
        renderFiles();
        el('Drop').focus();
      });
      row.append(name, remove);
      el('FileList').append(row);
    });
  }

  function addFiles(batch) {
    if (busy || !config) return;
    const all = [...files, ...batch];
    const names = all.map(file => file.name.trim().toLowerCase());
    if (all.length > config.max_files || all.reduce((n, file) => n + file.size, 0) > config.max_bytes) {
      return showError('Слишком много файлов или превышен лимит размера. ' + el('Limit').textContent);
    }
    if (new Set(names).size !== all.length) return showError('Файл с таким именем уже выбран.');
    if (all.some(file => !file.size)) return showError('Пустой файл прикрепить нельзя.');
    files.push(...batch);
    showError();
    renderFiles();
  }

  el('Drop').onclick = () => el('Files').click();
  el('Files').onchange = e => {
    addFiles(e.target.files);
    e.target.value = '';
  };
  el('Drop').ondragover = e => {
    e.preventDefault();
    el('Drop').classList.add('dragging');
  };
  el('Drop').ondragleave = () => el('Drop').classList.remove('dragging');
  el('Drop').ondrop = e => {
    e.preventDefault();
    el('Drop').classList.remove('dragging');
    addFiles(e.dataTransfer.files);
  };

  const messages = el('Messages');
  let historyIdea;

  function appendMessage(text, fromUser) {
    const bubble = document.createElement('div');
    const title = document.createElement('strong');
    const body = document.createElement('p');
    bubble.className = fromUser ? 'idea-message from-user' : 'idea-message';
    title.textContent = fromUser ? 'Вы' : 'ИИ';
    body.textContent = text;
    bubble.append(title, body);
    messages.append(bubble);
    return bubble;
  }

  function showLatestMessage() {
    const last = messages.lastElementChild;
    if (!last || !messages.clientHeight) return;
    // Keep the beginning of a question in view even if it fills the whole chat.
    messages.scrollTop = last.offsetTop;
  }

  el('History').ontoggle = showLatestMessage;

  function renderHistory(active) {
    el('HistoryLabel').hidden = active;
    el('History').open = active;
    // The prompt to replace a rejected idea isn't part of the saved conversation.
    if (historyIdea !== state?.idea || state?.phase === 'blocked') {
      messages.replaceChildren();
      historyIdea = state?.idea;
    }
    if (!state || state.phase === 'blocked') return;
    el('HistoryLabel').textContent = state.answers.length ? 'История диалога' : 'Исходная идея';
    const transcript = state.idea
      ? [state.idea, ...state.answers.flatMap(turn => [turn.question, turn.answer])]
      : [];
    if (state.question) transcript.push(state.question);

    // A retry can reject the last saved answer and restore the previous question.
    el('Question')?.removeAttribute('id');
    while (messages.childElementCount > transcript.length) messages.lastElementChild.remove();
    // Only announce additions to the accessible log.
    for (let i = messages.childElementCount; i < transcript.length; i++) {
      appendMessage(transcript[i], state.idea && i % 2 === 0);
    }
    if (state.question) messages.lastElementChild.querySelector('p').id = 'ideaQuestion';
    showLatestMessage();
  }

  function render() {
    const phase = state?.phase;
    const live = config.mode === 'live';
    const tracker = config.tracker || 'трекер';
    const destination = config.destination || tracker;
    const done = phase === 'complete';
    const blocked = phase === 'blocked';
    const asking = phase === 'question';
    const draft = phase === 'draft';
    const delivery = phase === 'delivery';
    const reviewing = phase === 'review';
    const chatting = asking || reviewing;
    const pending = delivery || reviewing;
    const sent = done && state.issue_key;
    const step = !state ? 0 : chatting ? 1 : draft ? 2 : 3;
    [...el('Steps').children].forEach((item, index) => {
      item.classList.toggle('passed', index < step);
      if (index === step) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });

    let title = 'Предложить идею';
    let info = 'ИИ уточнит детали и подготовит черновик. ' + (live
      ? 'Заявка попадёт в ' + tracker + ' только после вашего подтверждения.'
      : 'Заявка останется черновиком без отправки в ' + tracker + '.');
    if (blocked) {
      title = 'Заявка заблокирована';
      info = '';
    } else if (asking) {
      title = 'Уточним детали';
      info = state.warning ? '' : 'После уточнений вы сможете отредактировать черновик.';
    } else if (draft) {
      title = 'Проверьте заявку';
      info = live
        ? 'При необходимости измените название и описание. После подтверждения задача попадёт в ' + tracker + ' (' + destination + ').'
        : 'Вы можете изменить название и описание. Заявка останется черновиком без отправки в ' + tracker + '.';
    } else if (done) {
      title = sent ? 'Задача создана' : 'Черновик подтверждён';
      info = sent ? state.issue_key + ' · ' + destination : 'Задача в ' + tracker + ' не создавалась.';
    } else if (delivery) {
      title = 'Завершить отправку';
      info = state.issue_key
        ? 'Задача ' + state.issue_key + ' уже создана. Продолжим с неё.'
        : 'Заявка подтверждена. При повторной отправке текст останется прежним.';
    } else if (reviewing) {
      title = 'Продолжить проверку';
      info = 'Переписка сохранена. Повторно вводить текст не нужно.';
    }
    el('Title').textContent = title;
    el('Info').textContent = info;
    el('Warning').textContent = state?.warning || (blocked ? 'Продолжить диалог и создать задачу по этой заявке нельзя.' : '');
    el('Steps').hidden = blocked;
    el('Form').hidden = !!state;
    el('Thread').hidden = !state || blocked;
    el('Reply').hidden = el('Send').hidden = !asking;
    el('Draft').hidden = !draft;
    el('Result').hidden = !done && !delivery;
    el('Recovery').hidden = !state || blocked;
    el('Recovery').classList.toggle('chat-actions', chatting);
    el('Retry').hidden = !pending;
    el('Confirm').hidden = !draft;
    el('ConfirmLabel').textContent = live ? 'Подтвердить и отправить' : 'Подтвердить черновик';
    el('Reset').hidden = delivery || blocked;
    el('Reset').textContent = done ? 'Предложить ещё идею' : 'Начать заново';
    if (draft) {
      for (const [field, input] of Object.entries(draftFields)) {
        input.value = sessionStorage.getItem(draftKey(field)) ?? state[field];
        if (field === 'summary') input.value = input.value.replace(/[\r\n]+/g, ' ');
      }
    } else {
      clearEdits();
    }
    el('Limit').textContent = 'До ' + config.max_files + ' файлов, суммарно до ' +
      config.max_bytes / 1048576 + ' МБ';
    renderHistory(chatting);
    el('Answer').value = '';
    if (state) {
      el('Summary').textContent = state.summary || '';
      el('Description').textContent = state.description || '';
      const prefix = sent ? 'Прикреплено к задаче' : done ? 'Выбрано для черновика' : 'Вложения';
      el('Attachments').textContent = state.files?.length ? prefix + ' · ' + state.files.join(', ') : '';
      el('Form').reset();
      files.length = 0;
      renderFiles();
    }
    showError(state?.error || (pending ? 'Обработка прервалась. Нажмите «Повторить».' : ''));
    dialog.scrollTop = 0;
  }

  async function request(path, body) {
    const headers = {};
    if (path !== '/config') headers['X-Idea-Token'] = token;
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const response = await fetch('api/ideas' + path, {
      method: body ? 'POST' : 'GET', headers, body, cache: 'no-store'
    });
    if (response.status === 404 && path === '' && !body) return null;
    const data = await response.json();
    if (!response.ok && data.phase !== 'blocked') throw new Error(data.detail || 'Ошибка при отправке заявки.');
    return data;
  }

  async function run(operation, progress) {
    if (busy) return;
    busy = true;
    showError();
    el('Status').textContent = progress;
    for (const id of ['Form', 'Reply', 'Draft', 'Recovery']) el(id).inert = true;
    try {
      await operation();
      render();
    } catch (error) {
      if (!config || (!state && el('Form').hidden)) {
        el('Info').textContent = 'Можно связаться с командой по почте. Контакты указаны внизу страницы.';
        el('Recovery').hidden = el('Retry').hidden = false;
        el('Reset').hidden = true;
        config = null;
      }
      showError(error instanceof TypeError || error instanceof SyntaxError ?
        'Нет связи с сервисом заявок. Попробуйте ещё раз.' : error.message);
    } finally {
      busy = false;
      for (const id of ['Form', 'Reply', 'Draft', 'Recovery']) el(id).inert = false;
      el('Status').textContent = '';
      if (dialog.open) {
        const input = state?.phase === 'question' ? 'Answer' : !el('Form').hidden ? 'Text' : 'Title';
        el(input).focus({preventScroll: true});
      }
    }
  }

  function forgetSession() {
    clearEdits();
    sessionStorage.removeItem(storageKey);
    state = token = null;
  }

  function load() {
    return run(async () => {
      const settings = await request('/config');
      if (!['preview', 'live'].includes(settings.mode)) {
        throw new Error('Проверка идей недоступна. К сервису не подключена модель.');
      }
      config = settings;
      if (token) {
        state = await request('');
        if (!state) forgetSession();
      }
    }, 'Подключаемся…');
  }

  el('Form').onsubmit = e => {
    e.preventDefault();
    if (!el('Text').value.trim()) return showError('Опишите идею в нескольких словах.');
    run(async () => {
      token ||= crypto.randomUUID();
      sessionStorage.setItem(storageKey, token);
      const body = new FormData();
      body.set('mode', config.mode);
      body.set('idea', el('Text').value.trim());
      body.set('contact', el('Contact').value.trim());
      for (const file of files) body.append('files', file);
      state = await request('', body);
    }, 'Проверяем идею…');
  };

  el('Reply').onsubmit = e => {
    e.preventDefault();
    const input = el('Answer');
    const original = input.value;
    const answer = original.trim();
    if (!answer) return showError('Введите ответ на вопрос.');
    run(async () => {
      // Rejected turns advance the request sequence without adding an answer.
      const index = state.answers.length;
      const turn = state.turn ?? index;
      const outgoing = appendMessage(answer, true);
      input.value = '';
      showLatestMessage();
      try {
        state = await request('/answer', {answer, turn});
      } catch (error) {
        input.value = original;
        throw error;
      } finally {
        // A lost response or a replay can leave a different answer on the server.
        if (state.answers?.[index]?.answer !== answer) {
          outgoing.remove();
          showLatestMessage();
        }
      }
    }, 'Проверяем ответ…');
  };

  // Enter in the title field must never submit a ticket.
  el('Draft').onsubmit = e => e.preventDefault();
  draftFields.summary.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      draftFields.description.focus();
    }
  };
  el('Confirm').onclick = () => {
    if (busy || state?.phase !== 'draft') return;
    const edits = {};
    for (const [field, input] of Object.entries(draftFields)) {
      edits[field] = input.value.trim();
      input.setCustomValidity(edits[field] ? '' : 'Заполните это поле.');
    }
    if (!el('Draft').reportValidity()) return;
    if (state.turn != null) edits.turn = state.turn;
    run(async () => {
      state = await request('/confirm', edits);
    }, config.mode === 'live' ? 'Проверяем и отправляем заявку…' : 'Проверяем черновик…');
  };

  el('Retry').onclick = () => config
    ? run(async () => { state = await request('/retry', {}); }, 'Продолжаем обработку…')
    : load();
  el('Reset').onclick = () => {
    if (state?.phase !== 'complete' && !confirm('Начать заново? Этот диалог закроется.')) return;
    forgetSession();
    render();
    el('Text').focus();
  };
  el('Close').onclick = () => dialog.close();
  document.addEventListener('click', e => {
    if (!e.target.closest('a[href="#idea"]')) return;
    e.preventDefault();
    dialog.showModal();
    if (!config || state?.phase === 'blocked') load();
    else showLatestMessage();
  });
})();
