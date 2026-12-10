(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const teamThemes = [
    { color: '#d94141', soft: '#fff0f0', icon: '🔴', fallback: 'Červení' },
    { color: '#2878d0', soft: '#eef6ff', icon: '🔵', fallback: 'Modří' },
    { color: '#24854d', soft: '#edfff4', icon: '🟢', fallback: 'Zelení' },
    { color: '#b88700', soft: '#fff9dc', icon: '🟡', fallback: 'Žlutí' },
  ];

  let state = null;
  let timerId = null;
  let freezeId = null;
  let remainingAfterFreeze = 0;

  const mix = (items) => {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const target = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[target]] = [copy[target], copy[index]];
    }
    return copy;
  };

  const uniqueOptions = (answer, candidates) => {
    const normalizedAnswer = String(answer).toLocaleLowerCase('cs');
    const others = [...new Set(candidates)].filter(
      (item) => String(item).toLocaleLowerCase('cs') !== normalizedAnswer,
    );
    return mix([answer, ...mix(others).slice(0, 3)]);
  };

  function buildQuestionBank() {
    const baseForms = data.map((verb) => verb[0]);
    const pastForms = data.map((verb) => verb[1]);
    const participles = data.map((verb) => verb[2]);
    const translations = [...new Set(data.map((verb) => verb[3]))];
    const questions = [];

    data.forEach((verb) => {
      const [base, past, participle, translation] = verb;
      questions.push({
        id: `verb-${base}-past`,
        level: 'normal',
        prompt: `Jaký je minulý čas slovesa ${base.toUpperCase()}?`,
        answer: past,
        options: uniqueOptions(past, pastForms),
        explanation: `${base} – ${past} – ${participle} znamená „${translation}“.`,
      });
      questions.push({
        id: `verb-${base}-participle`,
        level: 'hard',
        prompt: `Jaký je třetí tvar slovesa ${base.toUpperCase()}?`,
        answer: participle,
        options: uniqueOptions(participle, participles),
        explanation: `${base} – ${past} – ${participle}. Třetí tvar je „${participle}“.`,
      });
      questions.push({
        id: `verb-${base}-base`,
        level: 'normal',
        prompt: `Jaký je infinitiv tvaru ${past.toUpperCase()}?`,
        answer: base,
        options: uniqueOptions(base, baseForms),
        explanation: `Tvar „${past}“ patří ke slovesu ${base} – ${past} – ${participle}.`,
      });
      questions.push({
        id: `verb-${base}-translation`,
        level: 'easy',
        prompt: `Co znamená anglické sloveso ${base.toUpperCase()}?`,
        answer: translation,
        options: uniqueOptions(translation, translations),
        explanation: `${base} – ${past} – ${participle} znamená „${translation}“.`,
      });
    });

    sentenceBank.forEach((question) => {
      questions.push({
        id: `sentence-${question.id}`,
        level: question.difficulty,
        prompt: question.question,
        answer: question.answer,
        options: mix(question.options),
        explanation: question.explanation,
      });
    });
    return questions;
  }

  const questionBank = buildQuestionBank();

  function clearTimers() {
    if (timerId !== null) clearInterval(timerId);
    if (freezeId !== null) clearTimeout(freezeId);
    timerId = null;
    freezeId = null;
  }

  function showOnlyTournament() {
    clearTimers();
    stopTimer();
    stopPronunciation();
    modeStop();
    byId('setupScreen').hidden = true;
    byId('gameScreen').hidden = true;
    byId('modeScreen').hidden = true;
    byId('tournamentScreen').hidden = false;
  }

  function exit() {
    clearTimers();
    state = null;
    byId('tournamentScreen').hidden = true;
    byId('setupScreen').hidden = false;
    window.ActiveResponder.resetAnnouncement();
  }

  function createTeams(count, names) {
    return Array.from({ length: count }, (_, index) => ({
      id: index,
      name: names[index].trim() || teamThemes[index].fallback,
      score: 0,
      correct: 0,
      incorrect: 0,
      timeout: 0,
      jokersUsed: 0,
      jokers: { freeze: 1, fifty: 1 },
    }));
  }

  function launch({ teamCount, names }) {
    if (!Number.isInteger(teamCount) || teamCount < 2 || teamCount > 4) {
      alert('Slovesný turnaj je určen pro 2 až 4 týmy.');
      return;
    }

    const totalRounds = Number(byId('tournamentRounds').value);
    const timeLimit = Number(byId('tournamentTime').value);
    state = {
      status: 'playing',
      totalRounds,
      timeLimit,
      round: 1,
      order: Array.from({ length: teamCount }, (_, index) => index),
      orderIndex: 0,
      teams: createTeams(teamCount, names),
      usedQuestions: new Set(),
      currentQuestion: null,
      answered: false,
      turnToken: 0,
      timerEnd: 0,
      shootout: null,
    };

    showOnlyTournament();
    startTurn();
  }

  function currentTeamIndex() {
    if (state.status === 'shootout') {
      return state.shootout.participants[state.shootout.cursor];
    }
    return state.order[state.orderIndex];
  }

  function currentTeam() {
    return state.teams[currentTeamIndex()];
  }

  function isBonusRound() {
    return state.status === 'playing' && state.round % 5 === 0;
  }

  function pickQuestion(preferHard = false) {
    let available = questionBank.filter((question) => !state.usedQuestions.has(question.id));
    if (!available.length) return null;
    if (preferHard) {
      const hard = available.filter((question) => question.level === 'hard');
      if (hard.length) available = hard;
    }
    const question = mix(available)[0];
    state.usedQuestions.add(question.id);
    return { ...question, options: mix(question.options) };
  }

  function renderScores() {
    const holder = byId('tournamentScores');
    holder.replaceChildren();
    holder.style.setProperty('--teams', state.teams.length);
    const active = state.status === 'finished' ? -1 : currentTeamIndex();

    state.teams.forEach((team, index) => {
      const theme = teamThemes[index];
      const card = document.createElement('div');
      card.className = 'tournament-score';
      card.style.setProperty('--team-color', theme.color);
      card.style.setProperty('--team-soft', theme.soft);
      card.innerHTML = `<span>${theme.icon} ${escapeHtml(team.name)}</span><strong>${team.score}</strong><small>bodů</small>`;
      holder.append(card);
    });
    window.ActiveResponder.setGroup(holder, holder.children, active);
  }

  function escapeHtml(value) {
    const span = document.createElement('span');
    span.textContent = value;
    return span.innerHTML;
  }

  function setBanner(text, variant = '') {
    const banner = byId('tournamentBanner');
    banner.textContent = text;
    banner.className = `tournament-banner ${variant}`.trim();
  }

  function updateJokers() {
    const team = currentTeam();
    const freeze = byId('tournamentFreeze');
    const fifty = byId('tournamentFifty');
    freeze.disabled =
      state.answered || state.timeLimit === 0 || team.jokers.freeze === 0 || state.status === 'finished';
    fifty.disabled = state.answered || team.jokers.fifty === 0 || state.status === 'finished';
    freeze.textContent = team.jokers.freeze ? '🧊 Zastavení času (1×)' : '🧊 Zastavení času (použito)';
    fifty.textContent = team.jokers.fifty ? '✂️ Půl na půl (1×)' : '✂️ Půl na půl (použito)';
  }

  function renderQuestion() {
    const question = state.currentQuestion;
    const answers = byId('tournamentAnswers');
    answers.className = 'tournament-answers';
    answers.style.removeProperty('--teams');
    answers.replaceChildren();
    question.options.forEach((option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tournament-answer';
      button.textContent = option;
      button.dataset.correct = String(option === question.answer);
      button.addEventListener('click', () => answerQuestion(button, option === question.answer));
      answers.append(button);
    });
  }

  function startTurn() {
    clearTimers();
    state.turnToken += 1;
    state.answered = false;
    state.currentQuestion = pickQuestion(isBonusRound() || state.status === 'shootout');
    if (!state.currentQuestion) {
      finishWithSharedResult();
      return;
    }

    const team = currentTeam();
    const theme = teamThemes[currentTeamIndex()];
    byId('tournamentActive').textContent = `${theme.icon} Na tahu: ${team.name}`;
    byId('tournamentActive').style.setProperty('--team-color', theme.color);
    window.ActiveResponder.announce(`V turnaji právě odpovídá tým ${team.name}.`);
    byId('tournamentPrompt').textContent = state.currentQuestion.prompt;
    byId('tournamentFeedback').textContent = '';
    byId('tournamentFeedback').className = 'feedback';
    byId('tournamentNext').hidden = true;
    byId('tournamentJokers').hidden = false;

    if (state.status === 'shootout') {
      byId('tournamentRound').textContent = `Rozstřel · série ${state.shootout.wave}`;
      setBanner('⚔️ ROZSTŘEL', 'shootout');
    } else {
      byId('tournamentRound').textContent = `Kolo ${state.round} z ${state.totalRounds}`;
      setBanner(
        isBonusRound() ? '🔥 BONUSOVÉ KOLO – HRAJE SE O 20 BODŮ!' : 'Každý tým dostane jednu otázku.',
        isBonusRound() ? 'bonus' : '',
      );
    }

    renderScores();
    renderQuestion();
    updateJokers();
    startClock(state.timeLimit * 1000);
  }

  function startClock(durationMs) {
    const timer = byId('tournamentTimer');
    if (state.timeLimit === 0) {
      timer.hidden = true;
      return;
    }
    timer.hidden = false;
    state.timerEnd = Date.now() + durationMs;
    updateClock();
    timerId = setInterval(updateClock, 200);
  }

  function updateClock() {
    if (!state || state.answered || state.status === 'finished') {
      clearTimers();
      return;
    }
    const remaining = Math.max(0, state.timerEnd - Date.now());
    const seconds = Math.ceil(remaining / 1000);
    byId('tournamentTimeText').textContent = `${seconds} s`;
    byId('tournamentTimeFill').style.width =
      `${Math.min(100, (remaining / (state.timeLimit * 1000)) * 100)}%`;
    byId('tournamentTimer').classList.toggle('danger', seconds <= 5);
    if (remaining <= 0) handleTimeout();
  }

  function freezeTime() {
    if (
      !state ||
      state.answered ||
      state.timeLimit === 0 ||
      currentTeam().jokers.freeze === 0 ||
      freezeId !== null
    )
      return;
    const token = state.turnToken;
    const team = currentTeam();
    team.jokers.freeze = 0;
    team.jokersUsed += 1;
    remainingAfterFreeze = Math.max(0, state.timerEnd - Date.now());
    if (timerId !== null) clearInterval(timerId);
    timerId = null;
    setBanner('🧊 Čas je zastaven na 10 sekund!', 'freeze');
    updateJokers();
    freezeId = setTimeout(() => {
      freezeId = null;
      if (!state || state.answered || state.turnToken !== token) return;
      state.timerEnd = Date.now() + remainingAfterFreeze;
      setBanner(
        state.status === 'shootout'
          ? '⚔️ ROZSTŘEL'
          : isBonusRound()
            ? '🔥 BONUSOVÉ KOLO – HRAJE SE O 20 BODŮ!'
            : 'Čas znovu běží.',
        state.status === 'shootout' ? 'shootout' : isBonusRound() ? 'bonus' : '',
      );
      updateClock();
      timerId = setInterval(updateClock, 200);
    }, 10000);
  }

  function useFiftyFifty() {
    if (!state || state.answered || currentTeam().jokers.fifty === 0) return;
    const wrong = [...byId('tournamentAnswers').querySelectorAll('[data-correct="false"]:not([hidden])')];
    mix(wrong)
      .slice(0, 2)
      .forEach((button) => {
        button.hidden = true;
        button.disabled = true;
      });
    currentTeam().jokers.fifty = 0;
    currentTeam().jokersUsed += 1;
    setBanner('✂️ Dvě nesprávné možnosti byly odstraněny.', 'joker');
    updateJokers();
  }

  function lockAnswers(selectedButton = null) {
    byId('tournamentAnswers')
      .querySelectorAll('button')
      .forEach((button) => {
        button.disabled = true;
        button.hidden = false;
        if (button.dataset.correct === 'true') button.classList.add('correct');
        if (selectedButton === button && button.dataset.correct !== 'true') button.classList.add('incorrect');
      });
  }

  function scoreRegularAnswer(correct) {
    const team = currentTeam();
    if (correct) {
      const points = isBonusRound() ? 20 : 10;
      team.score += points;
      team.correct += 1;
      return `✅ Správně! +${points} bodů.`;
    }
    team.score = Math.max(0, team.score - 5);
    team.incorrect += 1;
    return '❌ Nesprávně. −5 bodů (skóre neklesne pod nulu).';
  }

  function recordShootoutAnswer(correct, timedOut = false) {
    const team = currentTeam();
    if (timedOut) team.timeout += 1;
    else if (correct) team.correct += 1;
    else team.incorrect += 1;
    state.shootout.results.set(currentTeamIndex(), correct);
    return correct ? '✅ Správně v rozstřelu!' : timedOut ? '⏰ Čas vypršel.' : '❌ V rozstřelu nesprávně.';
  }

  function answerQuestion(button, correct) {
    if (!state || state.answered) return;
    state.answered = true;
    clearTimers();
    lockAnswers(button);
    const result = state.status === 'shootout' ? recordShootoutAnswer(correct) : scoreRegularAnswer(correct);
    const feedback = byId('tournamentFeedback');
    feedback.className = `feedback ${correct ? 'ok' : 'bad'}`;
    feedback.textContent = `${result} ${state.currentQuestion.explanation}`;
    byId('tournamentNext').hidden = false;
    updateJokers();
    renderScores();
    sound(correct ? 'good' : 'bad');
    window.EvaluationModal.show({
      status: correct ? 'correct' : 'wrong',
      team: 'Na tahu: ' + currentTeam().name,
      title: correct ? 'Správně!' : 'Nesprávně',
      answer: 'Správná odpověď: ' + state.currentQuestion.answer,
      text: feedback.textContent,
      button: byId('tournamentNext').textContent,
      onContinue: () => byId('tournamentNext').click(),
    });
  }

  function handleTimeout() {
    if (!state || state.answered) return;
    state.answered = true;
    clearTimers();
    lockAnswers();
    const team = currentTeam();
    const result =
      state.status === 'shootout'
        ? recordShootoutAnswer(false, true)
        : (() => {
            team.timeout += 1;
            return '⏰ Čas vypršel. 0 bodů.';
          })();
    const feedback = byId('tournamentFeedback');
    feedback.className = 'feedback bad';
    feedback.textContent = `${result} ${state.currentQuestion.explanation}`;
    byId('tournamentNext').hidden = false;
    updateJokers();
    renderScores();
    sound('bad');
    window.EvaluationModal.show({
      status: 'neutral',
      team: 'Na tahu: ' + team.name,
      title: 'Čas vypršel',
      answer: 'Správná odpověď: ' + state.currentQuestion.answer,
      text: feedback.textContent,
      button: byId('tournamentNext').textContent,
      onContinue: () => byId('tournamentNext').click(),
    });
  }

  function rotateOrder() {
    state.order = [...state.order.slice(1), state.order[0]];
  }

  function nextRegularTurn() {
    state.orderIndex += 1;
    if (state.orderIndex < state.order.length) {
      startTurn();
      return;
    }
    state.orderIndex = 0;
    state.round += 1;
    // U dvou týmů by otočení [0, 1] na [1, 0] způsobilo, že tým,
    // který uzavřel předchozí kolo, začne i kolo následující.
    // Pro 3–4 týmy zachováváme dosavadní rotaci začínajícího týmu.
    if (state.order.length > 2) rotateOrder();
    if (state.round > state.totalRounds) finishTournament();
    else startTurn();
  }

  function finishTournament() {
    clearTimers();
    const bestScore = Math.max(...state.teams.map((team) => team.score));
    const leaders = state.teams.filter((team) => team.score === bestScore).map((team) => team.id);
    if (leaders.length === 1) showResults(leaders);
    else beginShootout(leaders);
  }

  function beginShootout(participants) {
    state.status = 'shootout';
    state.shootout = { participants, cursor: 0, wave: 1, results: new Map() };
    startTurn();
  }

  function nextShootoutTurn() {
    const shootout = state.shootout;
    shootout.cursor += 1;
    if (shootout.cursor < shootout.participants.length) {
      startTurn();
      return;
    }

    const successful = shootout.participants.filter((teamId) => shootout.results.get(teamId));
    if (successful.length === 1) {
      showResults(successful);
      return;
    }
    if (successful.length > 1 && successful.length < shootout.participants.length) {
      shootout.participants = successful;
    }
    shootout.cursor = 0;
    shootout.wave += 1;
    shootout.results = new Map();
    startTurn();
  }

  function finishWithSharedResult() {
    clearTimers();
    if (state.status === 'shootout') {
      showResults(state.shootout.participants, 'Došly nepoužité otázky. Turnaj končí sdíleným vítězstvím.');
      return;
    }
    showResults([], 'Došly nepoužité otázky. Turnaj byl bezpečně ukončen.');
  }

  function next() {
    if (!state || !state.answered) return;
    if (state.status === 'shootout') nextShootoutTurn();
    else nextRegularTurn();
  }

  function showResults(winnerIds, note = '') {
    clearTimers();
    state.status = 'finished';
    state.answered = true;
    byId('tournamentTimer').hidden = true;
    byId('tournamentJokers').hidden = true;
    byId('tournamentNext').hidden = true;
    byId('tournamentActive').textContent = '';
    window.ActiveResponder.resetAnnouncement();
    byId('tournamentRound').textContent = 'Konečné výsledky';
    setBanner(winnerIds.length > 1 ? '🤝 Sdílené vítězství' : '🏆 Turnaj dokončen', 'result');

    const winnerSet = new Set(winnerIds);
    const ranking = [...state.teams].sort((first, second) => {
      const winnerDifference = Number(winnerSet.has(second.id)) - Number(winnerSet.has(first.id));
      return winnerDifference || second.score - first.score || second.correct - first.correct;
    });
    const winnerNames = ranking.filter((team) => winnerSet.has(team.id)).map((team) => team.name);
    byId('tournamentPrompt').textContent = winnerNames.length
      ? winnerNames.length === 1
        ? `🏆 Vítězí ${winnerNames[0]}!`
        : `🏆 Vítězí ${winnerNames.join(' a ')}!`
      : 'Turnaj skončil.';

    const holder = byId('tournamentAnswers');
    holder.replaceChildren();
    holder.className = 'tournament-results';
    holder.style.setProperty('--teams', state.teams.length);
    ranking.forEach((team, index) => {
      const attempts = team.correct + team.incorrect + team.timeout;
      const successRate = attempts ? Math.round((team.correct / attempts) * 100) : 0;
      const row = document.createElement('article');
      row.className = `tournament-result${winnerSet.has(team.id) ? ' winner' : ''}`;
      row.innerHTML = `<div class="result-place">${['🥇', '🥈', '🥉', '🏅'][index]} ${index + 1}. místo</div><h3>${escapeHtml(team.name)}</h3><strong>${team.score} bodů</strong><div>✅ ${team.correct} · ❌ ${team.incorrect} · ⏰ ${team.timeout}</div><div>Úspěšnost ${successRate} % · využito žolíků ${team.jokersUsed}/2</div>`;
      holder.append(row);
    });
    const feedback = byId('tournamentFeedback');
    feedback.className = 'feedback ok';
    feedback.textContent =
      note || (state.shootout ? 'O vítězi rozhodl rozstřel.' : 'Každý tým odehrál stejný počet kol.');
    renderScores();
    sound('win');
  }

  function restart() {
    const count = Number(byId('teamCount').value);
    const names = Array.from(
      { length: count },
      (_, index) => byId(`name${index}`).value.trim() || teamThemes[index].fallback,
    );
    launch({ teamCount: count, names });
  }

  byId('tournamentFreeze').addEventListener('click', freezeTime);
  byId('tournamentFifty').addEventListener('click', useFiftyFifty);
  byId('tournamentNext').addEventListener('click', next);
  byId('tournamentBack').addEventListener('click', exit);
  byId('tournamentRestart').addEventListener('click', restart);

  const originalNames = [
    'Nepravidelní ninjové',
    'Past Simple Piráti',
    'Participle Příšerky',
    'Slovesní mimozemšťani',
  ];
  document.querySelector('[data-mode="tournament"]').addEventListener('click', () => {
    if (Number(byId('teamCount').value) < 2) byId('teamCount').value = '2';
    originalNames.forEach((original, index) => {
      if (byId(`name${index}`).value === original) byId(`name${index}`).value = teamThemes[index].fallback;
    });
    updateTeamSetup();
  });

  window.SlovesnyTournament = { launch, exit };
})();
