/* Přístupné vyskakovací vyhodnocení sdílené všemi herními režimy. */
(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const overlay = byId('evaluationOverlay');
  const dialog = byId('evaluationDialog');
  const continueButton = byId('evaluationContinue');
  let pendingAction = null;
  let previousFocus = null;

  if (!overlay || !dialog || !continueButton) {
    window.EvaluationModal = Object.freeze({
      show: () => {},
      close: () => {},
      isOpen: () => false,
    });
    return;
  }

  function normalizeStatus(status) {
    return ['correct', 'wrong', 'neutral'].includes(status) ? status : 'neutral';
  }

  function setText(id, value) {
    const element = byId(id);
    element.textContent = value || '';
    element.hidden = !value;
  }

  function renderDetails(details) {
    const holder = byId('evaluationDetails');
    holder.replaceChildren();
    holder.hidden = !Array.isArray(details) || details.length === 0;
    if (holder.hidden) return;

    details.forEach((detail) => {
      const card = document.createElement('article');
      card.className = `evaluation-result-card ${normalizeStatus(detail.status)}`;
      const name = document.createElement('strong');
      name.textContent = `${detail.icon || ''} ${detail.name || ''}`.trim();
      const result = document.createElement('span');
      result.textContent = detail.result || '';
      card.append(name, result);
      if (detail.score) {
        const score = document.createElement('span');
        score.textContent = detail.score;
        card.append(score);
      }
      holder.append(card);
    });
  }

  function show({
    status = 'neutral',
    team = '',
    title = 'Vyhodnocení',
    answer = '',
    text = '',
    details = [],
    button = 'Pokračovat ➜',
    onContinue = null,
  } = {}) {
    previousFocus = document.activeElement;
    pendingAction = typeof onContinue === 'function' ? onContinue : null;
    const normalizedStatus = normalizeStatus(status);
    dialog.className = `evaluation-dialog ${normalizedStatus}`;
    byId('evaluationIcon').textContent = normalizedStatus === 'correct' ? '✅' : normalizedStatus === 'wrong' ? '❌' : '💡';
    setText('evaluationTeam', team);
    setText('evaluationTitle', title || 'Vyhodnocení');
    setText('evaluationAnswer', answer);
    setText('evaluationText', text);
    renderDetails(details);
    continueButton.textContent = button || 'Pokračovat ➜';
    overlay.hidden = false;
    document.body.classList.add('evaluation-open');
    requestAnimationFrame(() => continueButton.focus({ preventScroll: true }));
  }

  function close(runAction = true) {
    if (overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove('evaluation-open');
    const action = pendingAction;
    pendingAction = null;
    if (runAction && action) {
      action();
      return;
    }
    if (previousFocus && previousFocus.isConnected && typeof previousFocus.focus === 'function') {
      previousFocus.focus({ preventScroll: true });
    }
  }

  continueButton.addEventListener('click', () => close(true));
  overlay.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target !== continueButton) {
      event.preventDefault();
      continueButton.click();
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      continueButton.focus({ preventScroll: true });
    }
  });

  window.EvaluationModal = Object.freeze({
    show,
    close,
    isOpen: () => !overlay.hidden,
  });
})();
