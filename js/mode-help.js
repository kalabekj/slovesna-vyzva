(() => {
  'use strict';

  const content = {
    classic: {
      icon: '🏆',
      title: 'Týmová soutěž',
      text: 'Týmy se střídají v otázkách na nepravidelná slovesa.',
      points: [
        'Za správnou odpověď získá tým body. Zobrazení řešení je bez bodu.',
        'Nastavit lze počet otázek, obtížnost, čas, výslovnost i bonusy.',
      ],
    },
    memory: {
      icon: '🃏',
      title: 'Slovesné pexeso',
      text: 'Otáčej dvě kartičky a spoj infinitiv se správným minulým tvarem.',
      points: [
        'Správná dvojice přidá týmu 10 bodů.',
        'Ve spravedlivém režimu dostanou týmy stejný počet pokusů.',
      ],
    },
    speed: {
      icon: '⚡',
      title: 'Rychlovka',
      text: 'Každý tým odpovídá co nejrychleji během svého časového kola.',
      points: [
        'Vyber správný minulý čas nebo minulé příčestí.',
        'Správná odpověď je za +1 bod, chybná za −1 bod.',
      ],
    },
    tournament: {
      icon: '🏅',
      title: 'Slovesný turnaj',
      text: 'Dva až čtyři týmy se střídají v turnajových kolech.',
      points: [
        'Správná odpověď je za +10 bodů, chybná za −5 bodů.',
        'Každé páté kolo je bonusové a správná odpověď přidá 20 bodů.',
        'Každý tým má žolíky; o shodném prvním místě rozhodne rozstřel.',
      ],
    },
    arena: {
      icon: '⚔️',
      title: 'Slovesná aréna',
      text: 'Dva hráči odpovídají současně na stejnou otázku.',
      points: [
        'V klasickém bodování získá správná odpověď +10 bodů.',
        'V rychlostním bodování získá rychlejší správný hráč +15 a druhý +10 bodů.',
        'Chybná odpověď odečte 5 bodů; při remíze následuje rozstřel.',
      ],
    },
  };

  const byId = (id) => document.getElementById(id);
  let returnFocus = null;

  function renderPoints(points) {
    const list = byId('modeHelpPoints');
    list.replaceChildren();
    points.forEach((text) => {
      const item = document.createElement('li');
      item.textContent = text;
      list.append(item);
    });
  }

  function open(mode, trigger) {
    const info = content[mode];
    if (!info) return;
    returnFocus = trigger || document.querySelector('.mode-card.active');
    byId('modeHelpIcon').textContent = info.icon;
    byId('modeHelpTitle').textContent = info.title;
    byId('modeHelpText').textContent = info.text;
    renderPoints(info.points);
    byId('modeHelpOverlay').hidden = false;
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => byId('modeHelpClose').focus());
  }

  function close() {
    if (byId('modeHelpOverlay').hidden) return;
    byId('modeHelpOverlay').hidden = true;
    document.body.classList.remove('modal-open');
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
  }

  function trapFocus(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [byId('modeHelpClose'), byId('modeHelpConfirm')];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  byId('modeHelpClose').addEventListener('click', close);
  byId('modeHelpConfirm').addEventListener('click', close);
  byId('modeHelpOverlay').addEventListener('click', (event) => {
    if (event.target === byId('modeHelpOverlay')) close();
  });
  document.addEventListener('keydown', (event) => {
    if (!byId('modeHelpOverlay').hidden) trapFocus(event);
  });

  window.ModeHelp = Object.freeze({ open, close, content });
})();
