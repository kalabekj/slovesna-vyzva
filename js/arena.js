(() => {
  'use strict';

  const ArenaStatus = Object.freeze({
    READY: 'ready',
    COUNTDOWN: 'countdown',
    PLAYING: 'playing',
    PAUSED: 'paused',
    RESULTS: 'results',
    FINISHED: 'finished',
  });

  const byId = (id) => document.getElementById(id);
  const playerUi = [
    {
      panel: 'arenaBluePanel',
      label: 'arenaBlueLabel',
      score: 'arenaBlueScore',
      question: 'arenaBlueQuestion',
      answers: 'arenaBlueAnswers',
      status: 'arenaBlueStatus',
      icon: '🔵',
    },
    {
      panel: 'arenaRedPanel',
      label: 'arenaRedLabel',
      score: 'arenaRedScore',
      question: 'arenaRedQuestion',
      answers: 'arenaRedAnswers',
      status: 'arenaRedStatus',
      icon: '🔴',
    },
  ];

  let state = null;
  let countdownTimers = [];
  let countdownToken = 0;

  const timer = new window.ArenaTimer({
    refreshMs: 50,
    onTick: renderTimer,
    onExpire: handleTimeout,
  });

  function mix(items) {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const target = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[target]] = [copy[target], copy[index]];
    }
    return copy;
  }

  function uniqueOptions(answer, candidates) {
    const normalized = String(answer).toLocaleLowerCase('cs');
    const others = [...new Set(candidates)].filter(
      (item) => String(item).toLocaleLowerCase('cs') !== normalized,
    );
    return mix([answer, ...mix(others).slice(0, 3)]);
  }

  function buildQuestionBank() {
    const baseForms = data.map((verb) => verb[0]);
    const pastForms = data.map((verb) => verb[1]);
    const participles = data.map((verb) => verb[2]);
    const translations = [...new Set(data.map((verb) => verb[3]))];
    const questions = [];

    data.forEach(([base, past, participle, translation]) => {
      const forms = `${base} – ${past} – ${participle}`;
      questions.push({
        id: `arena-${base}-past`,
        level: 'easy',
        type: 'past',
        prompt: `Jaký je druhý tvar slovesa ${base.toUpperCase()}?`,
        answer: past,
        candidates: pastForms,
        explanation: `${forms}. Sloveso znamená „${translation}“.`,
      });
      questions.push({
        id: `arena-${base}-translation`,
        level: 'easy',
        type: 'translation',
        prompt: `Co znamená sloveso ${base.toUpperCase()}?`,
        answer: translation,
        candidates: translations,
        explanation: `${forms} znamená „${translation}“.`,
      });
      questions.push({
        id: `arena-${base}-participle`,
        level: 'normal',
        type: 'participle',
        prompt: `Jaký je třetí tvar slovesa ${base.toUpperCase()}?`,
        answer: participle,
        candidates: participles,
        explanation: `${forms}. Třetí tvar je „${participle}“.`,
      });
      questions.push({
        id: `arena-${base}-base`,
        level: 'normal',
        type: 'base',
        prompt: `Jaký je základní tvar slovesa ${past.toUpperCase()}?`,
        answer: base,
        candidates: baseForms,
        explanation: `Tvar „${past}“ patří ke slovesu ${forms}.`,
      });
    });

    sentenceBank.forEach((question) => {
      questions.push({
        id: `arena-sentence-${question.id}`,
        level: question.difficulty,
        type: 'sentence',
        prompt: question.question,
        answer: question.answer,
        fixedOptions: [...question.options],
        explanation: question.explanation,
      });
    });

    return questions;
  }

  const questionBank = buildQuestionBank();

  function availableQuestions(difficulty = 'mixed') {
    if (difficulty === 'mixed') return questionBank;
    return questionBank.filter((question) => question.level === difficulty);
  }

  function updateAvailability() {
    const difficulty = byId('arenaDifficulty').value;
    const rounds = Number(byId('arenaRounds').value);
    const count = availableQuestions(difficulty).length;
    const holder = byId('arenaAvailability');
    holder.textContent = `K dispozici je ${count} různých otázek pro zvolenou obtížnost.`;
    holder.classList.toggle('error', count < rounds);
    if (count < rounds) {
      holder.textContent += ` Sniž počet kol nejvýše na ${count} nebo změň obtížnost.`;
    }
  }

  function hideAllScreens() {
    ['setupScreen', 'gameScreen', 'modeScreen', 'tournamentScreen', 'arenaSetupScreen', 'arenaScreen'].forEach(
      (id) => {
        const screen = byId(id);
        if (screen) screen.hidden = true;
      },
    );
  }

  function stopOtherGames() {
    if (typeof stopTimer === 'function') stopTimer();
    if (typeof stopPronunciation === 'function') stopPronunciation();
    if (typeof modeStop === 'function') modeStop();
  }

  function clearCountdown() {
    countdownToken += 1;
    countdownTimers.forEach(clearTimeout);
    countdownTimers = [];
    byId('arenaCountdown').textContent = '';
  }

  function cleanupRound() {
    timer.stop();
    clearCountdown();
    byId('arenaPauseOverlay').hidden = true;
  }

  function openSetup() {
    cleanupRound();
    stopOtherGames();
    hideAllScreens();
    byId('arenaSetupScreen').hidden = false;
    window.ActiveResponder.resetAnnouncement();
    updateAvailability();
  }

  function exitToMenu() {
    cleanupRound();
    state = null;
    hideAllScreens();
    byId('setupScreen').hidden = false;
    window.ActiveResponder.resetAnnouncement();
  }

  function readConfig() {
    return {
      rounds: Number(byId('arenaRounds').value),
      timeLimit: Number(byId('arenaTime').value),
      difficulty: byId('arenaDifficulty').value,
      scoringMode: byId('arenaScoring').value,
      sounds: byId('arenaSound').value === 'on',
      spectator: byId('arenaSpectator').value === 'on',
      names: [
        byId('arenaBlueName').value.trim() || 'Modrý',
        byId('arenaRedName').value.trim() || 'Červený',
      ],
    };
  }

  function newPlayer(id, name) {
    return {
      id,
      name,
      score: 0,
      correct: 0,
      incorrect: 0,
      timeout: 0,
      responseTimes: [],
      answer: null,
      delta: 0,
    };
  }

  function launch() {
    const config = readConfig();
    const available = availableQuestions(config.difficulty).length;
    if (![5, 10, 15, 20].includes(config.rounds)) {
      alert('Vyber 5, 10, 15 nebo 20 kol.');
      return;
    }
    if (![10, 15, 20, 30].includes(config.timeLimit)) {
      alert('Vyber platný časový limit.');
      return;
    }
    if (available < config.rounds) {
      alert(`Pro zvolenou obtížnost je jen ${available} otázek. Sniž počet kol nebo změň obtížnost.`);
      return;
    }

    cleanupRound();
    stopOtherGames();
    if (typeof soundOn !== 'undefined') soundOn = config.sounds;
    state = {
      status: ArenaStatus.READY,
      round: 1,
      totalRounds: config.rounds,
      timeLimit: config.timeLimit,
      scoringMode: config.scoringMode,
      difficulty: config.difficulty,
      spectator: config.spectator,
      players: [newPlayer('blue', config.names[0]), newPlayer('red', config.names[1])],
      currentQuestion: null,
      usedQuestions: new Set(),
      isShootout: false,
      shootoutRound: 0,
      pauseOrigin: null,
    };

    hideAllScreens();
    byId('arenaScreen').hidden = false;
    byId('arenaScreen').classList.toggle('spectator-mode', config.spectator);
    byId('arenaDuel').hidden = false;
    byId('arenaResult').hidden = true;
    byId('arenaNext').hidden = true;
    byId('arenaShootout').hidden = true;
    renderPlayers();
    startRound();
  }

  function restart() {
    if (!state) {
      openSetup();
      return;
    }
    const config = {
      rounds: state.totalRounds,
      timeLimit: state.timeLimit,
      difficulty: state.difficulty,
      scoringMode: state.scoringMode,
      sounds: typeof soundOn === 'undefined' ? true : soundOn,
      spectator: state.spectator,
      names: state.players.map((player) => player.name),
    };
    byId('arenaRounds').value = String(config.rounds);
    byId('arenaTime').value = String(config.timeLimit);
    byId('arenaDifficulty').value = config.difficulty;
    byId('arenaScoring').value = config.scoringMode;
    byId('arenaSound').value = config.sounds ? 'on' : 'off';
    byId('arenaSpectator').value = config.spectator ? 'on' : 'off';
    byId('arenaBlueName').value = config.names[0];
    byId('arenaRedName').value = config.names[1];
    launch();
  }

  function backToArenaSetup() {
    cleanupRound();
    state = null;
    hideAllScreens();
    byId('arenaSetupScreen').hidden = false;
    window.ActiveResponder.resetAnnouncement();
    updateAvailability();
  }

  function pickQuestion(difficulty) {
    let pool = availableQuestions(difficulty).filter((question) => !state.usedQuestions.has(question.id));
    if (!pool.length && difficulty !== 'mixed') {
      pool = availableQuestions('mixed').filter((question) => !state.usedQuestions.has(question.id));
    }
    if (!pool.length) return null;
    const base = mix(pool)[0];
    state.usedQuestions.add(base.id);
    const options = base.fixedOptions
      ? mix(base.fixedOptions)
      : uniqueOptions(base.answer, base.candidates || []);
    return { ...base, options };
  }

  function resetRoundPlayers() {
    state.players.forEach((player) => {
      player.answer = null;
      player.delta = 0;
    });
  }

  function renderPlayers() {
    state.players.forEach((player, index) => {
      const ui = playerUi[index];
      byId(ui.label).textContent = `${ui.icon} ${player.name}`;
      byId(ui.score).textContent = String(player.score);
      byId(ui.panel).classList.remove('answered', 'round-winner');
    });
    updateResponderHighlights();
  }

  function renderQuestion() {
    const question = state.currentQuestion;
    state.players.forEach((player, playerIndex) => {
      const ui = playerUi[playerIndex];
      byId(ui.question).textContent = question.prompt;
      byId(ui.status).textContent = 'Připrav se…';
      const holder = byId(ui.answers);
      holder.replaceChildren();
      question.options.forEach((option) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'arena-answer';
        button.textContent = option;
        button.disabled = true;
        button.addEventListener('click', () => submitAnswer(playerIndex, option, button));
        holder.append(button);
      });
    });
  }

  function setAnswerButtonsEnabled(enabled) {
    state.players.forEach((player, index) => {
      byId(playerUi[index].answers)
        .querySelectorAll('button')
        .forEach((button) => {
          button.disabled = !enabled || player.answer !== null;
        });
    });
  }

  function updateResponderHighlights() {
    if (!state) return;
    const activeNames = [];
    state.players.forEach((player, index) => {
      const ui = playerUi[index];
      const active = state.status === ArenaStatus.PLAYING && player.answer === null;
      window.ActiveResponder.set(byId(ui.panel), active, { badge: '▶ TEĎ ODPOVÍDÁ' });
      byId(ui.status).classList.toggle('is-answering-status', active);
      if (active) activeNames.push(player.name);
    });
    byId('arenaDuel').classList.toggle('has-active-team', activeNames.length > 0);
    if (activeNames.length === 2) {
      window.ActiveResponder.announce(`V aréně právě odpovídají ${activeNames[0]} a ${activeNames[1]}.`);
    } else if (activeNames.length === 1) {
      window.ActiveResponder.announce(`V aréně ještě odpovídá ${activeNames[0]}.`);
    }
  }

  function startRound() {
    cleanupRound();
    resetRoundPlayers();
    const questionDifficulty = state.isShootout ? 'mixed' : state.difficulty;
    state.currentQuestion = pickQuestion(questionDifficulty);
    if (!state.currentQuestion) {
      finishArena(true);
      return;
    }
    state.status = ArenaStatus.COUNTDOWN;
    byId('arenaDuel').hidden = false;
    byId('arenaResult').hidden = true;
    byId('arenaNext').hidden = true;
    byId('arenaShootout').hidden = true;
    byId('arenaPauseOverlay').hidden = true;
    byId('arenaPause').disabled = true;
    byId('arenaPause').textContent = '⏸️ Pauza';
    byId('arenaProgressFill').style.width = `${Math.min(100, ((state.round - 1) / state.totalRounds) * 100)}%`;
    byId('arenaRound').textContent = state.isShootout
      ? `Rozstřel ${state.shootoutRound}`
      : `Kolo ${state.round} z ${state.totalRounds}`;
    renderPlayers();
    renderQuestion();
    renderTimer(state.timeLimit * 1000, state.timeLimit * 1000);
    startCountdown();
  }

  function playArenaSound(kind) {
    if (!state || typeof sound !== 'function' || (typeof soundOn !== 'undefined' && !soundOn)) return;
    sound(kind);
  }

  function startCountdown() {
    clearCountdown();
    state.status = ArenaStatus.COUNTDOWN;
    setAnswerButtonsEnabled(false);
    byId('arenaPause').disabled = false;
    const token = countdownToken;
    const steps = ['3', '2', '1', 'START!'];
    steps.forEach((value, index) => {
      const timeout = setTimeout(() => {
        if (!state || state.status !== ArenaStatus.COUNTDOWN || token !== countdownToken) return;
        byId('arenaCountdown').textContent = value;
        if (index < 3) playArenaSound('tick');
        if (index === 3) beginPlaying();
      }, index * 700);
      countdownTimers.push(timeout);
    });
  }

  function beginPlaying() {
    if (!state || state.status !== ArenaStatus.COUNTDOWN) return;
    clearCountdown();
    byId('arenaCountdown').textContent = 'START!';
    const hideStart = setTimeout(() => {
      if (state && state.status === ArenaStatus.PLAYING) byId('arenaCountdown').textContent = '';
    }, 500);
    countdownTimers.push(hideStart);
    state.status = ArenaStatus.PLAYING;
    state.pauseOrigin = null;
    state.players.forEach((_, index) => {
      byId(playerUi[index].status).textContent = 'Vyber odpověď.';
    });
    setAnswerButtonsEnabled(true);
    updateResponderHighlights();
    byId('arenaPause').disabled = false;
    timer.start(state.timeLimit * 1000);
    playArenaSound('start');
  }

  function renderTimer(remainingMs, durationMs) {
    const text = byId('arenaTimeText');
    const fill = byId('arenaTimeFill');
    const clock = byId('arenaTimer');
    if (!text || !fill || !clock) return;
    const seconds = Math.max(0, remainingMs) / 1000;
    text.textContent = `${seconds.toFixed(1).replace('.', ',')} s`;
    fill.style.width = `${durationMs ? Math.max(0, Math.min(100, (remainingMs / durationMs) * 100)) : 0}%`;
    clock.classList.toggle('danger', seconds <= 5 && seconds > 0);
  }

  function submitAnswer(playerIndex, option, button) {
    if (!state || state.status !== ArenaStatus.PLAYING || timer.getRemaining() <= 0) return;
    const player = state.players[playerIndex];
    if (player.answer !== null) return;
    const question = state.currentQuestion;
    const responseTime = state.timeLimit * 1000 - timer.getRemaining();
    player.answer = {
      answered: true,
      value: option,
      correct: option === question.answer,
      responseTime: Math.max(0, responseTime),
    };
    button.classList.add('chosen');
    byId(playerUi[playerIndex].answers)
      .querySelectorAll('button')
      .forEach((item) => (item.disabled = true));
    byId(playerUi[playerIndex].panel).classList.add('answered');
    byId(playerUi[playerIndex].status).textContent = '🔒 Odpověď uložena.';
    updateResponderHighlights();
    if (state.players.every((item) => item.answer !== null)) evaluateRound();
  }

  function handleTimeout() {
    if (!state || state.status !== ArenaStatus.PLAYING) return;
    evaluateRound();
  }

  function markAnswers(playerIndex) {
    const player = state.players[playerIndex];
    const holder = byId(playerUi[playerIndex].answers);
    holder.querySelectorAll('button').forEach((button) => {
      button.disabled = true;
      if (button.textContent === state.currentQuestion.answer) button.classList.add('correct');
      if (player.answer && button.textContent === player.answer.value && !player.answer.correct) {
        button.classList.add('wrong');
      }
    });
  }

  function evaluateRound() {
    if (!state || state.status !== ArenaStatus.PLAYING) return;
    timer.stop();
    state.status = ArenaStatus.RESULTS;
    updateResponderHighlights();
    const attempts = state.players.map((player) =>
      player.answer || { answered: false, correct: false, responseTime: null, value: null },
    );
    const scoringMode = state.isShootout ? 'speed' : state.scoringMode;
    const deltas = window.ArenaScoring.calculate(attempts, scoringMode);

    state.players.forEach((player, index) => {
      const attempt = attempts[index];
      player.delta = deltas[index];
      player.score = Math.max(0, player.score + player.delta);
      if (!attempt.answered) {
        player.timeout += 1;
        byId(playerUi[index].status).textContent = '⏰ Bez odpovědi · 0 bodů';
      } else if (attempt.correct) {
        player.correct += 1;
        player.responseTimes.push(attempt.responseTime);
        byId(playerUi[index].status).textContent = `✅ Správně · ${formatDelta(player.delta)}`;
      } else {
        player.incorrect += 1;
        byId(playerUi[index].status).textContent = `❌ Chybně · ${formatDelta(player.delta)}`;
      }
      byId(playerUi[index].score).textContent = String(player.score);
      markAnswers(index);
    });

    const bestDelta = Math.max(...deltas);
    const roundWinners = deltas
      .map((delta, index) => ({ delta, index }))
      .filter(({ delta }) => delta === bestDelta && deltas[0] !== deltas[1]);
    roundWinners.forEach(({ index }) => byId(playerUi[index].panel).classList.add('round-winner'));

    renderRoundResult(attempts);
    byId('arenaPause').disabled = true;
    byId('arenaNext').hidden = false;
    byId('arenaNext').textContent = state.isShootout
      ? state.players[0].score === state.players[1].score
        ? 'Další rozstřel ➜'
        : 'Vyhlásit vítěze 🏆'
      : state.round >= state.totalRounds
        ? 'Zobrazit výsledky 🏆'
        : 'Další kolo ➜';
    byId('arenaProgressFill').style.width = `${Math.min(100, (state.round / state.totalRounds) * 100)}%`;
    playArenaSound(attempts.some((attempt) => attempt.correct) ? 'good' : 'bad');
    const correctCount = attempts.filter((attempt) => attempt.correct).length;
    window.EvaluationModal.show({
      status: correctCount === attempts.length ? 'correct' : correctCount === 0 ? 'wrong' : 'neutral',
      team: state.isShootout ? 'Slovesná aréna · rozstřel' : `Slovesná aréna · kolo ${state.round}`,
      title: state.isShootout ? `Výsledek rozstřelu ${state.shootoutRound}` : `Výsledek kola ${state.round}`,
      answer: `Správná odpověď: ${state.currentQuestion.answer}`,
      details: state.players.map((player, index) => ({
        icon: playerUi[index].icon,
        name: player.name,
        status: !attempts[index].answered ? 'neutral' : attempts[index].correct ? 'correct' : 'wrong',
        result: `${formatAttempt(attempts[index])} · ${formatDelta(player.delta)}`,
        score: `Celkem: ${player.score} bodů`,
      })),
      text: state.currentQuestion.explanation,
      button: byId('arenaNext').textContent,
      onContinue: () => byId('arenaNext').click(),
    });
  }

  function formatDelta(delta) {
    if (delta > 0) return `+${delta} bodů`;
    if (delta < 0) return `${delta} bodů`;
    return '0 bodů';
  }

  function formatAttempt(attempt) {
    if (!attempt.answered) return 'bez odpovědi';
    return `${attempt.value} ${attempt.correct ? '✅' : '❌'} · ${(attempt.responseTime / 1000)
      .toFixed(2)
      .replace('.', ',')} s`;
  }

  function renderRoundResult(attempts) {
    const holder = byId('arenaResult');
    holder.replaceChildren();
    holder.hidden = false;
    const heading = document.createElement('h3');
    heading.textContent = state.isShootout ? `⚔️ Výsledek rozstřelu ${state.shootoutRound}` : `Výsledek kola ${state.round}`;
    const answer = document.createElement('p');
    const strong = document.createElement('strong');
    strong.textContent = `Správná odpověď: ${state.currentQuestion.answer}`;
    answer.append(strong);
    const grid = document.createElement('div');
    grid.className = 'arena-result-grid';
    state.players.forEach((player, index) => {
      const card = document.createElement('div');
      card.className = 'arena-result-card';
      const title = document.createElement('strong');
      title.textContent = `${playerUi[index].icon} ${player.name}`;
      const detail = document.createElement('div');
      detail.textContent = `${formatAttempt(attempts[index])} · ${formatDelta(player.delta)} · celkem ${player.score}`;
      card.append(title, detail);
      grid.append(card);
    });
    const explanation = document.createElement('p');
    explanation.className = 'arena-explanation';
    explanation.textContent = state.currentQuestion.explanation;
    holder.append(heading, answer, grid, explanation);
  }

  function nextRound() {
    if (!state || state.status !== ArenaStatus.RESULTS) return;
    if (state.isShootout) {
      if (state.players[0].score !== state.players[1].score) finishArena();
      else startShootout();
      return;
    }
    if (state.round >= state.totalRounds) {
      finishArena();
      return;
    }
    state.round += 1;
    startRound();
  }

  function playerStats(player) {
    const answered = player.correct + player.incorrect;
    const attempts = answered + player.timeout;
    const accuracy = answered ? Math.round((player.correct / answered) * 100) : 0;
    const average = player.responseTimes.length
      ? player.responseTimes.reduce((sum, value) => sum + value, 0) / player.responseTimes.length / 1000
      : 0;
    return { attempts, accuracy, average };
  }

  function finishArena(noQuestions = false) {
    cleanupRound();
    if (!state) return;
    state.status = ArenaStatus.FINISHED;
    updateResponderHighlights();
    window.ActiveResponder.resetAnnouncement();
    byId('arenaDuel').hidden = true;
    byId('arenaNext').hidden = true;
    byId('arenaPause').disabled = true;
    byId('arenaRound').textContent = 'Souboj skončil';
    byId('arenaProgressFill').style.width = '100%';
    const holder = byId('arenaResult');
    holder.replaceChildren();
    holder.hidden = false;
    const tied = state.players[0].score === state.players[1].score;
    const winner = tied ? null : [...state.players].sort((a, b) => b.score - a.score)[0];

    const trophy = document.createElement('div');
    trophy.className = 'arena-trophy';
    trophy.textContent = tied ? '🤝' : '🏆';
    const title = document.createElement('h2');
    title.className = 'arena-final-title';
    title.textContent = tied ? 'Slovesná aréna končí remízou' : `Vítěz Slovesné arény: ${winner.name}`;
    const grid = document.createElement('div');
    grid.className = 'arena-final-grid';
    state.players.forEach((player, index) => {
      const stats = playerStats(player);
      const card = document.createElement('div');
      card.className = 'arena-stat-card';
      const heading = document.createElement('h3');
      heading.textContent = `${playerUi[index].icon} ${player.name} · ${player.score} bodů`;
      const details = document.createElement('p');
      details.textContent = `✅ ${player.correct} · ❌ ${player.incorrect} · ⏰ ${player.timeout} · úspěšnost ${stats.accuracy} % · průměr správné odpovědi ${stats.average.toFixed(2).replace('.', ',')} s`;
      card.append(heading, details);
      grid.append(card);
    });
    holder.append(trophy, title, grid);

    const remaining = questionBank.length - state.usedQuestions.size;
    byId('arenaShootout').hidden = !tied || noQuestions || remaining <= 0;
    if (tied) {
      const note = document.createElement('p');
      note.className = 'arena-explanation';
      note.textContent = noQuestions || remaining <= 0
        ? 'Další neopakující se otázka už není k dispozici. Výsledek zůstává remízou.'
        : 'Skóre je shodné. Spusť rozstřel; pokračuje, dokud jeden hráč nezíská vyšší skóre.';
      holder.append(note);
    }
    if (!tied) playArenaSound('win');
  }

  function startShootout() {
    if (!state || (state.status !== ArenaStatus.FINISHED && state.status !== ArenaStatus.RESULTS)) return;
    const remaining = questionBank.some((question) => !state.usedQuestions.has(question.id));
    if (!remaining) {
      finishArena(true);
      return;
    }
    state.isShootout = true;
    state.shootoutRound += 1;
    startRound();
  }

  function pauseGame() {
    if (!state || ![ArenaStatus.PLAYING, ArenaStatus.COUNTDOWN].includes(state.status)) return;
    state.pauseOrigin = state.status;
    if (state.status === ArenaStatus.PLAYING) timer.pause();
    else clearCountdown();
    state.status = ArenaStatus.PAUSED;
    setAnswerButtonsEnabled(false);
    updateResponderHighlights();
    byId('arenaPauseOverlay').hidden = false;
    byId('arenaPause').textContent = '▶ Pokračovat';
  }

  function resumeGame() {
    if (!state || state.status !== ArenaStatus.PAUSED) return;
    byId('arenaPauseOverlay').hidden = true;
    byId('arenaPause').textContent = '⏸️ Pauza';
    if (state.pauseOrigin === ArenaStatus.COUNTDOWN) {
      startCountdown();
      return;
    }
    state.status = ArenaStatus.PLAYING;
    setAnswerButtonsEnabled(true);
    updateResponderHighlights();
    timer.resume();
  }

  function togglePause() {
    if (!state) return;
    if (state.status === ArenaStatus.PAUSED) resumeGame();
    else pauseGame();
  }

  byId('arenaStart').addEventListener('click', launch);
  byId('arenaSetupBack').addEventListener('click', exitToMenu);
  byId('arenaBack').addEventListener('click', backToArenaSetup);
  byId('arenaRestart').addEventListener('click', restart);
  byId('arenaPause').addEventListener('click', togglePause);
  byId('arenaResume').addEventListener('click', resumeGame);
  byId('arenaNext').addEventListener('click', nextRound);
  byId('arenaShootout').addEventListener('click', startShootout);
  byId('arenaDifficulty').addEventListener('change', updateAvailability);
  byId('arenaRounds').addEventListener('change', updateAvailability);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state && [ArenaStatus.PLAYING, ArenaStatus.COUNTDOWN].includes(state.status)) {
      pauseGame();
    }
  });

  updateAvailability();
  window.SlovesnaArena = Object.freeze({
    openSetup,
    launch,
    restart,
    getStatus: () => (state ? state.status : null),
    getQuestionCount: (difficulty = 'mixed') => availableQuestions(difficulty).length,
    ArenaStatus,
  });
})();
