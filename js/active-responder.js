/* Společná přístupná indikace týmu nebo hráče, který právě odpovídá. */
(() => {
  'use strict';

  const DEFAULT_BADGE = '▶ PRÁVĚ ODPOVÍDÁ';
  let lastAnnouncement = '';

  function ensureBadge(card) {
    let badge = Array.from(card.children).find((child) => child.classList?.contains('active-turn-badge'));
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'active-turn-badge';
      badge.setAttribute('aria-hidden', 'true');
      card.prepend(badge);
    }
    return badge;
  }

  function set(card, active, options = {}) {
    if (!card) return;
    const badge = ensureBadge(card);
    badge.textContent = options.badge || DEFAULT_BADGE;
    badge.hidden = !active;
    card.classList.toggle('is-answering', active);
    card.classList.toggle('active', active);
    if (active) card.setAttribute('aria-current', 'true');
    else card.removeAttribute('aria-current');
  }

  function setGroup(holder, cards, activeIndices, options = {}) {
    const activeSet = new Set(Array.isArray(activeIndices) ? activeIndices : [activeIndices]);
    const validActive = [...activeSet].filter((index) => Number.isInteger(index) && index >= 0);
    holder?.classList.toggle('has-active-team', validActive.length > 0);
    Array.from(cards || []).forEach((card, index) => set(card, activeSet.has(index), options));
  }

  function announce(text) {
    if (!text || text === lastAnnouncement) return;
    lastAnnouncement = text;
    const region = document.getElementById('activeTeamAnnouncer');
    if (!region) return;
    region.textContent = '';
    window.setTimeout(() => {
      region.textContent = text;
    }, 20);
  }

  function resetAnnouncement() {
    lastAnnouncement = '';
  }

  window.ActiveResponder = Object.freeze({ set, setGroup, announce, resetAnnouncement });
})();
