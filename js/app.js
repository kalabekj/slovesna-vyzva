/* Původní herní režimy a společná logika aplikace. */
const $ = (id) => document.getElementById(id);
const shuffle = (a) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const norm = (s) => s.toLocaleLowerCase('cs').trim().replace(/\s+/g, ' ');
function acceptedTranslations(v) {
  return [v[3], ...(translationAliases[v[0]] || [])].map(norm);
}
function isAcceptedTranslation(v, text) {
  return acceptedTranslations(v).includes(norm(text));
}
function translationOptions(v) {
  let accepted = new Set(acceptedTranslations(v));
  let distractors = [...new Set(data.map((x) => x[3]))].filter((x) => !accepted.has(norm(x)));
  return shuffle([v[3], ...shuffle(distractors).slice(0, 3)]);
}

let sentenceQuestion = null,
  sentenceUsed = { easy: [], medium: [], hard: [] };
function chooseSentence(level, verb = null) {
  let pool = sentenceBank.filter((q) => q.difficulty === level && (!verb || q.verb === verb));
  if (!pool.length) return null;
  let used = sentenceUsed[level];
  let candidates = pool.filter((q) => !used.includes(q.id));
  if (!candidates.length) {
    used.length = 0;
    candidates = pool;
  }
  let item = shuffle(candidates)[0];
  used.push(item.id);
  return item;
}
function renderSentence(q) {
  let t = $('task');
  t.replaceChildren();
  t.className = '';
  $('prompt').textContent =
    q.type === 'correct_sentence' ? '🔍 Oprav chybnou větu:' : '📝 Doplň správný tvar do věty:';
  let p = document.createElement('p');
  p.className = 'sentence-question';
  p.textContent = q.question;
  t.append(p);
  choices = shuffle(q.options);
  let holder = document.createElement('div');
  holder.id = 'options';
  t.append(holder);
  options(choices, holder);
}

let gameStats = [],
  errorVerbs = [],
  practiceMode = false,
  practiceItems = [],
  practiceIndex = 0,
  practiceSelected = -1,
  practiceAnswered = false,
  practiceCorrect = 0,
  practiceReturn = null;
let pronunciationOn = true,
  pronunciationRate = 1,
  spokenAudio = null,
  spokenTimers = [],
  letterTask = false,
  letterTarget = '',
  letterChosen = [],
  letterTiles = [];
let deck = [],
  index = 0,
  total = 20,
  limit = 30,
  teamCount = 2,
  scores = [0, 0],
  names = ['Tým 1', 'Tým 2'],
  streaks = [],
  reviewEnabled = true,
  reviewQueues = [],
  reviewStats = [],
  reviewActive = false,
  reviewVerb = null,
  reviewMode = 0,
  difficulty = 'normal',
  bonusMode = 'random',
  bonusOn = true,
  soundOn = true,
  bonusType = '',
  bonusPoints = 10,
  roundStartedAt = 0,
  audioCtx = null,
  lastBeepSecond = -1,
  sharedBonusRewards = {},
  jokers = [],
  mysteryPending = false,
  mysteryChosen = false,
  mysteryReward = '',
  extraSeconds = 0,
  hintGranted = false,
  wheelPending = false,
  wheelSpinning = false,
  wheelRotation = 0,
  wheelTimer = null,
  answered = false,
  selected = -1,
  choices = [],
  picked = [],
  mode = 0,
  interval = null,
  deadline = 0;
function updateSoundButton() {
  let b = $('soundToggle');
  b.textContent = soundOn ? '🔊 Zvuky zapnuté' : '🔇 Zvuky vypnuté';
  b.setAttribute('aria-pressed', String(soundOn));
  $('sound').value = soundOn ? 'on' : 'off';
}
function sound(kind) {
  if (!soundOn) return;
  try {
    let A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    audioCtx = audioCtx || new A();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    let patterns = {
      start: [
        [392, 0, 0.12],
        [494, 0.14, 0.12],
        [587, 0.28, 0.2],
      ],
      good: [
        [523, 0, 0.1],
        [659, 0.1, 0.12],
        [784, 0.22, 0.22],
      ],
      bad: [
        [330, 0, 0.16],
        [247, 0.18, 0.26],
      ],
      tick: [[720, 0, 0.075]],
      win: [
        [523, 0, 0.14],
        [659, 0.15, 0.14],
        [784, 0.3, 0.14],
        [1046, 0.46, 0.48],
        [784, 0.96, 0.15],
        [1046, 1.12, 0.55],
      ],
      wheel: [
        [392, 0, 0.09],
        [523, 0.1, 0.09],
        [659, 0.2, 0.09],
      ],
      bonus: [
        [659, 0, 0.1],
        [880, 0.12, 0.1],
        [1175, 0.24, 0.28],
      ],
    };
    let notes = patterns[kind] || patterns.start;
    let volume = kind === 'tick' ? 0.045 : 0.095;
    notes.forEach(([hz, delay, duration]) => {
      let at = audioCtx.currentTime + delay,
        osc = audioCtx.createOscillator(),
        gain = audioCtx.createGain();
      osc.type = kind === 'bad' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, at);
      if (kind === 'bad') osc.frequency.exponentialRampToValueAtTime(Math.max(100, hz * 0.75), at + duration);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(volume, at + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(at);
      osc.stop(at + duration + 0.02);
    });
  } catch (e) {}
}
function updateRanking() {
  let order = names.map((name, i) => ({ name, i, score: scores[i] })).sort((a, b) => b.score - a.score);
  $('ranking').textContent =
    '🏅 Průběžné pořadí: ' + order.map((x, j) => j + 1 + '. ' + x.name + ' (' + x.score + ')').join('  ·  ');
}
function stopTimer() {
  if (interval !== null) clearInterval(interval);
  interval = null;
}
function screens(game) {
  $('setupScreen').hidden = game;
  $('gameScreen').hidden = !game;
}
function start() {
  let n = Number($('rounds').value);
  let requestedTeams = Number($('teamCount').value);
  if (!Number.isInteger(requestedTeams) || requestedTeams < 1 || requestedTeams > 4) {
    alert('Vyber 1 až 4 týmy.');
    return;
  }
  teamCount = requestedTeams;
  if (!Number.isInteger(n) || n < teamCount || n > 200 || n % teamCount !== 0) {
    alert(
      'Zadej počet otázek od ' + teamCount + ' do 200, který je dělitelný počtem týmů (' + teamCount + ').',
    );
    return;
  }
  stopTimer();
  closeWheel();
  closeMystery();
  total = n;
  difficulty = $('difficulty').value;
  reviewEnabled = $('smartReview').value === 'on';
  pronunciationOn = $('pronunciationSetting').value === 'on';
  pronunciationRate = Number($('pronunciationSpeed').value) || 1;
  bonusOn = $('bonuses').value === 'on';
  bonusMode = $('bonusMode').value;
  soundOn = $('sound').value === 'on';
  updateSoundButton();
  limit = Number($('seconds').value);
  names = Array.from({ length: teamCount }, (_, i) => $('name' + i).value.trim() || 'Tým ' + (i + 1));
  $('scores').replaceChildren();
  $('scores').style.setProperty('--teams', teamCount);
  names.forEach((x, i) => {
    let card = document.createElement('div');
    card.className = 'team';
    card.id = 'team' + i;
    let mascot = document.createElement('span');
    mascot.className = 'mascot';
    mascot.textContent = ['🥷', '🏴‍☠️', '👾', '🚀'][i];
    card.append(mascot);
    let title = document.createElement('span');
    title.id = 'label' + i;
    title.textContent = x;
    let score = document.createElement('strong');
    score.id = 'score' + i;
    score.textContent = '0';
    card.append(title, score);
    $('scores').append(card);
  });
  deck = shuffle(data);
  index = 0;
  scores = Array(teamCount).fill(0);
  sharedBonusRewards = {};
  streaks = Array(teamCount).fill(0);
  jokers = Array.from({ length: teamCount }, () => ({ hint: 1, time: 1 }));
  gameStats = Array.from({ length: teamCount }, () => ({ correct: 0, wrong: 0, elapsed: 0, bestStreak: 0 }));
  errorVerbs = Array.from({ length: teamCount }, () => new Set());
  practiceMode = false;
  practiceItems = [];
  practiceIndex = 0;
  practiceCorrect = 0;
  $('reviewActions').hidden = true;
  reviewQueues = Array.from({ length: teamCount }, () => []);
  reviewStats = Array.from({ length: teamCount }, () => ({ mistakes: 0, recovered: 0, pending: 0 }));
  sentenceUsed = { easy: [], medium: [], hard: [] };
  reviewActive = false;
  reviewVerb = null;
  updateRanking();
  screens(true);
  sound('start');
  render();
}
function closeMystery() {
  mysteryPending = false;
  mysteryChosen = false;
  $('mysteryOverlay').hidden = true;
}
function closeWheel() {
  if (wheelTimer !== null) clearTimeout(wheelTimer);
  wheelTimer = null;
  wheelPending = false;
  wheelSpinning = false;
  $('wheelOverlay').hidden = true;
}
function back() {
  practiceMode = false;
  $('reviewActions').hidden = true;
  stopPronunciation();
  stopTimer();
  closeWheel();
  closeMystery();
  screens(false);
}
function tick() {
  if (answered || wheelPending || mysteryPending) {
    stopTimer();
    return;
  }
  let remain = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  $('timeText').textContent = remain + ' s';
  $('fill').style.width = (remain / (limit + extraSeconds)) * 100 + '%';
  $('timer').classList.toggle('urgent', remain <= 10);
  if (remain <= 5 && remain > 0 && remain !== lastBeepSecond) {
    lastBeepSecond = remain;
    sound('tick');
  }
  if (remain === 0 && !answered) finish(false, '⏰ Čas vypršel!');
}
function startTimer() {
  stopTimer();
  lastBeepSecond = -1;
  $('timer').hidden = limit === 0;
  if (limit) {
    deadline = Date.now() + (limit + extraSeconds) * 1000;
    tick();
    interval = setInterval(tick, 200);
  }
}
function currentVerb() {
  return sentenceQuestion
    ? data.find((x) => x[0] === sentenceQuestion.verb)
    : reviewActive
      ? reviewVerb
      : deck[(index + (difficulty === 'hard' ? 13 : difficulty === 'easy' ? 0 : 7)) % deck.length];
}
function render() {
  practiceMode = false;
  $('reviewActions').hidden = true;
  stopPronunciation();
  stopTimer();
  closeWheel();
  closeMystery();
  extraSeconds = 0;
  hintGranted = false;
  $('jokerInfo').hidden = true;
  $('wheelBadge').hidden = true;
  if (index >= total) {
    end();
    return;
  }
  answered = false;
  selected = -1;
  picked = [];
  mode = index % 7;
  letterTask = false;
  letterChosen = [];
  letterTiles = [];
  sentenceQuestion = null;
  reviewActive = false;
  reviewVerb = null;
  let reviewTeam = index % teamCount,
    ownTurn = Math.floor(index / teamCount),
    queue = reviewQueues[reviewTeam];
  if (reviewEnabled && queue.length && queue[0].due <= ownTurn && index < total) {
    let item = queue.shift();
    reviewActive = true;
    reviewVerb = item.verb;
    mode = (item.mode + 1 + Math.floor(ownTurn / 2)) % 7;
    reviewStats[reviewTeam].pending = queue.length;
  }
  $('reviewTag').hidden = !reviewActive;
  $('pronunciationBar').hidden = true;
  bonusType = '';
  bonusPoints = 10;
  roundStartedAt = Date.now();
  if (bonusOn && index >= teamCount && Math.floor(index / teamCount) % 3 === 2) {
    bonusType = ['double', 'mystery', 'speed'][Math.floor(index / teamCount / 3) % 3];
    bonusPoints = bonusType === 'double' ? 20 : bonusType === 'mystery' ? 15 : 10;
  }
  if (bonusOn && index >= total - teamCount) {
    bonusType = 'finale';
    bonusPoints = 20;
  }
  if (bonusType === 'double') {
    bonusType = 'wheel';
    bonusPoints = 10;
    wheelPending = true;
  }
  if (bonusType === 'mystery') {
    bonusPoints = 10;
    mysteryPending = true;
  }
  let sp = $('special');
  sp.hidden = !bonusType;
  sp.textContent =
    bonusType === 'wheel'
      ? bonusMode === 'fair'
        ? '🎡 KOLO ŠTĚSTÍ: Stejná hodnota pro všechny týmy!'
        : '🎡 KOLO ŠTĚSTÍ: Každý tým losuje vlastní hodnotu!'
      : bonusType === 'finale'
        ? '🎆 VELKÉ FINÁLE: 20 bodů pro každý tým!'
        : bonusType === 'double'
          ? '🎡 KOLO ŠTĚSTÍ: Dvojnásobné body!'
          : bonusType === 'mystery'
            ? bonusMode === 'fair'
              ? '🎁 TAJEMNÁ OTÁZKA: Stejný bonus pro všechny týmy!'
              : '🎁 TAJEMNÁ OTÁZKA: Každý tým losuje vlastní bonus!'
            : bonusType === 'speed'
              ? '⚡ RYCHLÉ KOLO: Bonus za rychlost!'
              : '';
  let v = deck[(index + (difficulty === 'hard' ? 13 : difficulty === 'easy' ? 0 : 7)) % deck.length],
    team = index % teamCount;
  const teamCards = [];
  for (let i = 0; i < teamCount; i++) {
    teamCards.push($('team' + i));
    $('score' + i).textContent = scores[i];
  }
  window.ActiveResponder.setGroup($('scores'), teamCards, team);
  window.ActiveResponder.announce(`Právě odpovídá tým ${names[team]}.`);
  $('meta').textContent =
    `Otázka ${index + 1}/${total} · ${names[team]}` + (reviewActive ? ' · Opakování' : '');
  $('feedback').textContent = '';
  $('feedback').classList.remove('celebrate', 'miss');
  $('check').hidden = false;
  $('reveal').hidden = false;
  $('next').hidden = true;
  $('progress').textContent =
    'Správná odpověď = ' +
    bonusPoints +
    ' bodů · Série: ' +
    streaks[team] +
    (bonusMode === 'fair' ? ' · Spravedlivé bonusy' : ' · Náhodné bonusy');
  updateJokerButtons();
  let t = $('task');
  t.replaceChildren();
  t.className = '';
  if (mode !== 6 && (index % 2 === 0 || (difficulty === 'hard' && index % 3 !== 1)) && !reviewActive) {
    sentenceQuestion = chooseSentence(difficulty);
    if (sentenceQuestion) {
      renderSentence(sentenceQuestion);
    }
  }
  if (sentenceQuestion) {
  } else if (mode === 6) {
    renderLetters(v);
  } else if (mode === 0) {
    $('prompt').textContent = 'Vyber správné čtyři údaje.';
    let others = shuffle(data.filter((x) => x !== v)).slice(0, 3);
    choices = shuffle([
      v.join(' • '),
      ...others.map((x, i) => v.map((y, j) => (j === i + 1 ? x[j] : y)).join(' • ')),
    ]);
    options(choices);
  } else if (mode === 1) {
    let missing = 1 + (Math.floor(index / 6) % 3);
    $('prompt').textContent = 'Doplň chybějící údaj.';
    let p = document.createElement('p');
    p.style.fontSize = 'clamp(20px,3vw,30px)';
    p.textContent = v.map((x, i) => (i === missing ? '_____' : x)).join(' • ');
    t.append(p);
    let inp = document.createElement('input');
    inp.id = 'answerInput';
    inp.placeholder = 'Napiš odpověď';
    inp.autocomplete = 'off';
    t.append(inp);
  } else if (mode === 2) {
    $('prompt').textContent = 'Seřaď: infinitiv → minulý čas → příčestí → překlad.';
    let slots = document.createElement('div');
    slots.className = 'slots';
    slots.id = 'slots';
    t.append(slots);
    let chips = document.createElement('div');
    chips.className = 'chips';
    chips.id = 'chips';
    t.append(chips);
    shuffle(v.map((x, i) => ({ x, i }))).forEach((o) => {
      let b = document.createElement('button');
      b.className = 'chip';
      b.textContent = o.x;
      b.dataset.i = o.i;
      b.addEventListener('click', () => {
        if (answered) return;
        let pos = picked.indexOf(o.i);
        if (pos >= 0) picked.splice(pos, 1);
        else if (picked.length < 4) picked.push(o.i);
        updateChips();
      });
      chips.append(b);
    });
    updateChips();
  } else if (mode === 4) {
    $('prompt').textContent = 'Spoj dvojici: vyber správný minulý čas.';
    let p = document.createElement('p');
    p.textContent = v[0] + ' • ? • ' + v[2] + ' • ' + v[3];
    p.style.fontSize = 'clamp(20px,3vw,30px)';
    t.append(p);
    choices = shuffle([
      v[1],
      ...shuffle(data.filter((x) => x[1] !== v[1]))
        .slice(0, 3)
        .map((x) => x[1]),
    ]);
    let holder = document.createElement('div');
    holder.id = 'options';
    t.append(holder);
    options(choices, holder);
  } else {
    $('prompt').textContent = 'Vyber správný překlad.';
    let p = document.createElement('p');
    p.style.fontSize = '28px';
    p.textContent = v.slice(0, 3).join(' • ') + ' • ?';
    t.append(p);
    choices = translationOptions(v);
    let holder = document.createElement('div');
    holder.id = 'options';
    t.append(holder);
    options(choices, holder);
  }
  if (wheelPending) showWheel();
  else if (mysteryPending) showMystery();
  else startTimer();
}
function options(items, holder = $('task')) {
  holder.className = 'answers';
  items.forEach((x, i) => {
    let b = document.createElement('button');
    b.className = 'answer';
    b.textContent = x;
    b.addEventListener('click', () => {
      if (answered) return;
      selected = i;
      holder.querySelectorAll('button').forEach((z, j) => z.classList.toggle('selected', j === i));
    });
    holder.append(b);
  });
}
function updateChips() {
  let v = currentVerb();
  $('slots').replaceChildren();
  picked.forEach((i, pos) => {
    let b = document.createElement('button');
    b.className = 'slot';
    b.textContent = v[i];
    b.addEventListener('click', () => {
      if (answered) return;
      picked.splice(pos, 1);
      updateChips();
    });
    $('slots').append(b);
  });
  $('chips')
    .querySelectorAll('button')
    .forEach((b) => b.classList.toggle('used', picked.includes(Number(b.dataset.i))));
}
function finish(correct, message) {
  if (practiceMode) return;
  if (answered || mysteryPending || wheelPending) return;
  answered = true;
  let stats = gameStats[index % teamCount];
  if (correct) {
    stats.correct++;
    stats.bestStreak = Math.max(stats.bestStreak, streaks[index % teamCount] + 1);
  } else {
    stats.wrong++;
    errorVerbs[index % teamCount].add(currentVerb()[0]);
  }
  stats.elapsed += Math.max(0, Math.min(300, (Date.now() - roundStartedAt) / 1000));
  stopPronunciation();
  $('pronunciationBar').hidden = !pronunciationOn;
  updateJokerButtons();
  stopTimer();
  let v = currentVerb();
  let reviewTeam = index % teamCount;
  if (reviewEnabled) {
    if (!correct) {
      reviewStats[reviewTeam].mistakes++;
      let due = Math.floor(index / teamCount) + 2;
      let queue = reviewQueues[reviewTeam];
      if (!queue.some((x) => x.verb[0] === v[0])) queue.push({ verb: v, mode, due });
      queue.sort((a, b) => a.due - b.due);
      reviewStats[reviewTeam].pending = queue.length;
    } else if (reviewActive) {
      reviewStats[reviewTeam].recovered++;
      reviewStats[reviewTeam].pending = reviewQueues[reviewTeam].length;
    }
  }
  if (!correct) streaks[index % teamCount] = 0;
  if (correct) {
    streaks[index % teamCount]++;
    let earned =
      bonusPoints +
      (streaks[index % teamCount] >= 3 ? 5 : 0) +
      (bonusType === 'speed' && Date.now() - roundStartedAt < 10000 ? 5 : 0);
    scores[index % teamCount] += earned;
    let teamEl = $('team' + (index % teamCount));
    teamEl.classList.remove('score-bump');
    void teamEl.offsetWidth;
    teamEl.classList.add('score-bump');
    setTimeout(() => {
      if (teamEl.isConnected) teamEl.classList.remove('score-bump');
    }, 650);
  }
  $('score' + (index % teamCount)).textContent = scores[index % teamCount];
  updateRanking();
  sound(correct ? 'good' : 'bad');
  $('feedback').textContent =
    (correct
      ? '✅ Správně! +' +
        (bonusPoints +
          (streaks[index % teamCount] >= 3 ? 5 : 0) +
          (bonusType === 'speed' && Date.now() - roundStartedAt < 10000 ? 5 : 0)) +
        ' bodů' +
        (streaks[index % teamCount] >= 3 ? ' 🔥 Série!' : '')
      : message || '❌ Nesprávně. +0 bodů') +
    ' | Řešení: ' +
    (letterTask ? 'Správně složené slovo: ' + letterTarget + ' | ' : '') +
    (sentenceQuestion ? sentenceQuestion.answer + ' | ' + sentenceQuestion.explanation + ' | ' : '') +
    v.join(' • ') +
    ((mode === 1 || mode === 3 || mode === 5) && translationAliases[v[0]]?.length
      ? ' | Další uznávané překlady: ' + translationAliases[v[0]].join(', ')
      : '');
  $('feedback').classList.toggle('celebrate', correct);
  $('feedback').classList.toggle('miss', !correct);
  $('check').hidden = true;
  $('reveal').hidden = true;
  $('next').hidden = false;
  let holder = letterTask
    ? null
    : sentenceQuestion
      ? $('options')
      : mode === 3 || mode === 4 || mode === 5
        ? $('options')
        : mode === 0
          ? $('task')
          : null;
  if (holder)
    holder.querySelectorAll('button').forEach((b, i) => {
      if (
        choices[i] ===
        (sentenceQuestion ? sentenceQuestion.answer : mode === 0 ? v.join(' • ') : mode === 4 ? v[1] : v[3])
      )
        b.classList.add('correct');
      else if (i === selected) b.classList.add('wrong');
      b.disabled = true;
    });
  const revealed = typeof message === 'string' && message.startsWith('👀');
  window.EvaluationModal.show({
    status: correct ? 'correct' : revealed ? 'neutral' : 'wrong',
    team: 'Na tahu: ' + names[index % teamCount],
    title: correct ? 'Správně!' : revealed ? 'Zobrazené řešení' : 'Nesprávně',
    text: $('feedback').textContent.replace(/^[^|]*\|\s*/, ''),
    button: index + 1 >= total ? '🏆 Zobrazit výsledky' : 'Další tým ➜',
    onContinue: () => $('next').click(),
  });
}
function check() {
  if (practiceMode) {
    checkPractice();
    return;
  }
  if (answered || wheelPending || mysteryPending) return;
  let v = currentVerb(),
    ok = false;
  if (sentenceQuestion) {
    finish(selected >= 0 && choices[selected] === sentenceQuestion.answer);
    return;
  }
  if (letterTask) {
    finish(letterChosen.map((i) => letterTiles[i]).join('') === letterTarget);
    return;
  }
  if (mode === 0) ok = selected >= 0 && choices[selected] === v.join(' • ');
  if (mode === 1) {
    let missing = 1 + (Math.floor(index / 6) % 3);
    ok =
      missing === 3
        ? isAcceptedTranslation(v, $('answerInput').value)
        : norm($('answerInput').value) === norm(v[missing]);
  }
  if (mode === 2) ok = picked.length === 4 && picked.every((x, i) => norm(v[x]) === norm(v[i]));
  if (mode === 3 || mode === 5) ok = selected >= 0 && isAcceptedTranslation(v, choices[selected]);
  if (mode === 4) ok = selected >= 0 && choices[selected] === v[1];
  finish(ok);
}
function end() {
  practiceMode = false;
  $('reviewActions').hidden = false;
  $('backResults').hidden = true;
  $('practiceMistakes').hidden = !errorVerbs.some((x) => x.size);
  stopPronunciation();
  $('pronunciationBar').hidden = true;
  stopTimer();
  closeWheel();
  closeMystery();
  $('wheelBadge').hidden = true;
  updateJokerButtons();
  sound('win');
  $('special').hidden = true;
  $('timer').hidden = true;
  $('meta').textContent = 'Soutěž skončila';
  window.ActiveResponder.setGroup($('scores'), document.querySelectorAll('#scores .team'), []);
  window.ActiveResponder.resetAnnouncement();
  $('prompt').textContent = '🏆 Konec hry!';
  $('task').replaceChildren();
  let best = Math.max(...scores),
    winners = names.filter((_, i) => scores[i] === best);
  let box = document.createElement('div');
  box.className = 'celebration';
  let trophy = document.createElement('div');
  trophy.className = 'trophy';
  trophy.textContent = winners.length > 1 ? '🤝' : '🏆';
  let title = document.createElement('div');
  title.className = 'winner-title';
  title.textContent = winners.length > 1 ? 'Remíza!' : 'Vítězí ' + winners[0] + '!';
  let subtitle = document.createElement('div');
  subtitle.className = 'winner-subtitle';
  subtitle.textContent = winners.length > 1 ? winners.join(' • ') : 'Gratulujeme k vítězství!';
  box.append(trophy, title, subtitle);
  $('task').append(box);
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let colors = ['#e50922', '#ffca45', '#3bbaec', '#58c991', '#ba7ce8'];
    for (let i = 0; i < 65; i++) {
      let c = document.createElement('span');
      c.className = 'confetti';
      c.style.setProperty('--x', Math.random() * 100 + '%');
      c.style.setProperty('--size', 5 + Math.random() * 7 + 'px');
      c.style.setProperty('--color', colors[i % colors.length]);
      c.style.setProperty('--duration', 2.6 + Math.random() * 2.2 + 's');
      c.style.setProperty('--delay', Math.random() * 1.4 + 's');
      c.style.setProperty('--drift', (Math.random() - 0.5) * 180 + 'px');
      c.style.setProperty('--spin', (Math.random() - 0.5) * 1100 + 'deg');
      box.append(c);
    }
  }
  $('feedback').textContent = names.map((name, i) => name + ': ' + scores[i] + ' bodů').join(' | ');
  if (reviewEnabled) {
    let reviewSummary = document.createElement('div');
    reviewSummary.className = 'review-summary';
    reviewSummary.textContent =
      '🧠 Chytré opakování: ' +
      names
        .map(
          (name, i) =>
            name +
            ' · chyby ' +
            reviewStats[i].mistakes +
            ', opraveno ' +
            reviewStats[i].recovered +
            ', k dalšímu procvičení ' +
            reviewStats[i].pending,
        )
        .join(' | ');
    $('task').append(reviewSummary);
  }
  let podium = document.createElement('div');
  podium.className = 'podium';
  names
    .map((name, i) => ({ name, i, score: scores[i] }))
    .sort((a, b) => b.score - a.score)
    .forEach((x, j) => {
      let c = document.createElement('div');
      c.className = 'podium-card';
      c.textContent = ['🥇', '🥈', '🥉', '🏅'][j] + ' ' + x.name + ' · ' + x.score + ' b.';
      podium.append(c);
    });
  $('task').append(podium);
  let statBox = document.createElement('div');
  statBox.className = 'statistics-box';
  let heading = document.createElement('strong');
  heading.textContent = '📊 Statistiky týmů';
  statBox.append(heading);
  names.forEach((name, i) => {
    let row = document.createElement('div');
    let st = gameStats[i],
      count = st.correct + st.wrong;
    row.textContent =
      name +
      ': ✅ ' +
      st.correct +
      ' · ❌ ' +
      st.wrong +
      ' · úspěšnost ' +
      (count ? Math.round((st.correct / count) * 100) : 0) +
      ' % · průměr ' +
      (count ? (st.elapsed / count).toFixed(1) : '0') +
      ' s · nejlepší série ' +
      st.bestStreak +
      ' · chybná slovesa ' +
      errorVerbs[i].size;
    statBox.append(row);
  });
  $('task').append(statBox);
  $('check').hidden = $('reveal').hidden = $('next').hidden = true;
  $('progress').textContent = `Dokončeno ${total} otázek`;
}
function updateBonusSetup() {
  $('bonusModeLabel').hidden = $('bonuses').value === 'off';
}
$('bonuses').addEventListener('change', updateBonusSetup);
updateBonusSetup();
function updateTeamSetup() {
  let count = Number($('teamCount').value);
  for (let i = 2; i < 4; i++) $('teamName' + i).hidden = i >= count;
  $('roundHint').textContent = 'Počet otázek musí být dělitelný počtem týmů (' + count + ').';
  let rounds = Number($('rounds').value);
  if (Number.isInteger(rounds) && rounds % count !== 0)
    $('rounds').value = Math.max(count, Math.ceil(rounds / count) * count);
}
$('teamCount').addEventListener('change', updateTeamSetup);
updateTeamSetup();
const wheelValues = [10, 15, 20, 25, 10, 30];
function showWheel() {
  stopTimer();
  $('wheelOverlay').hidden = false;
  $('wheelTeam').textContent = 'Na tahu: ' + names[index % teamCount];
  $('wheelResult').textContent =
    bonusMode === 'fair'
      ? 'Všechny týmy v tomto kole získají stejnou hodnotu.'
      : 'Každý tým má vlastní náhodné losování.';
  $('spinWheel').hidden = false;
  $('spinWheel').disabled = false;
  $('wheelContinue').hidden = true;
  let disc = $('wheelDisc');
  disc.classList.remove('spinning');
  disc.style.transform = 'rotate(' + wheelRotation + 'deg)';
  disc.querySelectorAll('.wheel-segment').forEach((e) => e.remove());
  wheelValues.forEach((value, i) => {
    let label = document.createElement('span');
    label.className = 'wheel-segment';
    label.style.setProperty('--angle', i * 60 + 'deg');
    label.textContent = value + ' b.';
    disc.append(label);
  });
}
function spinWheel() {
  if (!wheelPending || wheelSpinning) return;
  wheelSpinning = true;
  $('spinWheel').disabled = true;
  let key =
    'wheel-' + Math.floor(index / teamCount) + (bonusMode === 'random' ? '-team-' + (index % teamCount) : '');
  let target = sharedBonusRewards[key];
  if (target === undefined) {
    let used =
      bonusMode === 'random'
        ? Array.from(
            { length: teamCount },
            (_, i) => sharedBonusRewards['wheel-' + Math.floor(index / teamCount) + '-team-' + i],
          ).filter((x) => x !== undefined)
        : [];
    let available = wheelValues
      .map((_, i) => i)
      .filter((i) => !used.includes(i) && !used.some((j) => wheelValues[j] === wheelValues[i]));
    if (!available.length) available = wheelValues.map((_, i) => i).filter((i) => !used.includes(i));
    target = available[Math.floor(Math.random() * available.length)];
    sharedBonusRewards[key] = target;
  }
  let sector = target * 60;
  let extra = 360 * 6;
  let base = ((wheelRotation % 360) + 360) % 360;
  let offset = (360 - sector - base) % 360;
  let finalRotation = wheelRotation + extra + offset;
  let disc = $('wheelDisc');
  let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  disc.classList.remove('spinning');
  void disc.offsetWidth;
  if (!reduced) disc.classList.add('spinning');
  wheelRotation = finalRotation;
  disc.style.transform = 'rotate(' + wheelRotation + 'deg)';
  sound('wheel');
  wheelTimer = setTimeout(
    () => {
      wheelTimer = null;
      if (!wheelPending) return;
      bonusPoints = wheelValues[target];
      wheelSpinning = false;
      $('wheelResult').textContent = '🎉 Vylosováno ' + bonusPoints + ' bodů!';
      $('wheelContinue').hidden = false;
      $('spinWheel').hidden = true;
      $('special').textContent = '🎡 Kolo štěstí: otázka za ' + bonusPoints + ' bodů';
      $('wheelBadgePoints').textContent = bonusPoints + ' bodů';
      $('wheelBadge').hidden = false;
      $('progress').textContent =
        'Správná odpověď = ' + bonusPoints + ' bodů · Série: ' + streaks[index % teamCount];
      sound('bonus');
    },
    reduced ? 80 : 4100,
  );
}
function continueWheel() {
  if (wheelSpinning || !wheelPending) return;
  closeWheel();
  roundStartedAt = Date.now();
  updateJokerButtons();
  startTimer();
}

function updateJokerButtons() {
  let t = index % teamCount;
  let state = jokers[t];
  $('jokerHint').disabled = answered || mysteryPending || wheelPending || !state || state.hint === 0;
  $('jokerTime').disabled =
    answered || mysteryPending || wheelPending || !state || state.time === 0 || limit === 0;
  $('jokerHint').textContent = '💡 Nápověda (' + (state ? state.hint : 0) + '×)';
  $('jokerTime').textContent = '⏱️ +15 s (' + (state ? state.time : 0) + '×)';
}
function useHint(free = false) {
  let t = index % teamCount;
  if (answered || mysteryPending || wheelPending || (!free && jokers[t].hint < 1)) return;
  if (!free) jokers[t].hint = 0;
  hintGranted = true;
  let v = currentVerb();
  let text = '';
  if (letterTask) {
    text = 'Nápověda: první písmeno je „' + letterTarget[0].toUpperCase() + '“.';
  } else if (sentenceQuestion) {
    let holder = $('options');
    Array.from(holder.querySelectorAll('button'))
      .filter((b) => b.textContent !== sentenceQuestion.answer)
      .slice(0, 2)
      .forEach((b) => {
        b.disabled = true;
        b.classList.add('eliminated');
      });
    text = 'Dvě nesprávné možnosti byly odstraněny.';
  } else if (mode === 1) {
    let missing = 1 + (Math.floor(index / 6) % 3);
    text = 'Nápověda: začíná na „' + v[missing].charAt(0).toUpperCase() + '“. ';
  } else if (mode === 2) {
    text = 'Nápověda: první údaj je „' + v[0] + '“. ';
  } else {
    let correct = mode === 0 ? v.join(' • ') : mode === 4 ? v[1] : v[3];
    let holder = mode === 0 ? $('task') : $('options');
    let wrong = Array.from(holder.querySelectorAll('button')).filter((b) => b.textContent !== correct);
    wrong.slice(0, 2).forEach((b) => {
      b.disabled = true;
      b.classList.add('eliminated');
    });
    text = 'Nápověda: dvě nesprávné možnosti byly odstraněny.';
  }
  $('jokerInfo').textContent = '💡 ' + text;
  $('jokerInfo').hidden = false;
  updateJokerButtons();
  sound('bonus');
}
function useTime() {
  let t = index % teamCount;
  if (answered || mysteryPending || wheelPending || jokers[t].time < 1 || limit === 0) return;
  jokers[t].time = 0;
  extraSeconds += 15;
  if (interval !== null) {
    deadline += 15000;
  }
  $('jokerInfo').textContent = '⏱️ Přidáno 15 sekund!';
  $('jokerInfo').hidden = false;
  updateJokerButtons();
  sound('bonus');
}
const mysteryRewards = [
  { id: 'double', label: '⭐ Dvojnásobné body!', points: 20 },
  { id: 'time', label: '⏱️ +15 sekund na odpověď!', points: 10 },
  { id: 'hint', label: '💡 Nápověda zdarma!', points: 10 },
  { id: 'jackpot', label: '🏆 Otázka za 30 bodů!', points: 30 },
];
function showMystery() {
  stopTimer();
  $('mysteryOverlay').hidden = false;
  $('mysteryTeam').textContent =
    'Na tahu: ' +
    names[index % teamCount] +
    (bonusMode === 'fair'
      ? ' · Stejná odměna pro všechny týmy v kole.'
      : ' · Každý tým losuje vlastní odměnu.');
  $('mysteryResult').textContent = '';
  $('mysteryContinue').hidden = true;
  document.querySelectorAll('.mystery-box').forEach((b) => {
    b.disabled = false;
    b.classList.remove('opened', 'dimmed');
    b.firstChild.textContent = '🎁';
  });
  updateJokerButtons();
}
function chooseMystery(n) {
  if (!mysteryPending || mysteryChosen) return;
  mysteryChosen = true;
  let key =
    'mystery-' +
    Math.floor(index / teamCount) +
    (bonusMode === 'random' ? '-team-' + (index % teamCount) : '');
  let rewardIndex = sharedBonusRewards[key];
  if (rewardIndex === undefined) {
    let used =
      bonusMode === 'random'
        ? Array.from(
            { length: teamCount },
            (_, i) => sharedBonusRewards['mystery-' + Math.floor(index / teamCount) + '-team-' + i],
          ).filter((x) => x !== undefined)
        : [];
    let available = mysteryRewards.map((_, i) => i).filter((i) => !used.includes(i));
    rewardIndex = available[Math.floor(Math.random() * available.length)];
    sharedBonusRewards[key] = rewardIndex;
  }
  let reward = mysteryRewards[rewardIndex];
  mysteryReward = reward.id;
  bonusPoints = reward.points;
  if (reward.id === 'time') extraSeconds += 15;
  if (reward.id === 'hint') hintGranted = true;
  document.querySelectorAll('.mystery-box').forEach((b) => {
    b.disabled = true;
    if (Number(b.dataset.box) === n) {
      b.classList.add('opened');
      b.firstChild.textContent = '🎉';
    } else b.classList.add('dimmed');
  });
  $('mysteryResult').textContent = reward.label;
  $('mysteryContinue').hidden = false;
  $('special').textContent = '🎁 Tajemná krabička: ' + reward.label;
  $('progress').textContent = 'Správná odpověď = ' + bonusPoints + ' bodů';
  sound('bonus');
}
function continueMystery() {
  if (!mysteryChosen) return;
  closeMystery();
  if (mysteryReward === 'hint') useHint(true);
  roundStartedAt = Date.now();
  updateJokerButtons();
  startTimer();
}
$('jokerHint').addEventListener('click', () => useHint(false));
$('jokerTime').addEventListener('click', useTime);
document
  .querySelectorAll('.mystery-box')
  .forEach((b) => b.addEventListener('click', () => chooseMystery(Number(b.dataset.box))));
$('mysteryContinue').addEventListener('click', continueMystery);
$('soundToggle').addEventListener('click', () => {
  soundOn = !soundOn;
  updateSoundButton();
  if (soundOn) sound('good');
});
$('spinWheel').addEventListener('click', spinWheel);
$('wheelContinue').addEventListener('click', continueWheel);
updateSoundButton();
function stopPronunciation() {
  spokenTimers.forEach(clearTimeout);
  spokenTimers = [];
  if (spokenAudio) {
    spokenAudio.pause();
    spokenAudio.currentTime = 0;
    spokenAudio = null;
  }
}
function sayWord(word) {
  if (!pronunciationOn || !answered || index >= total) return;
  stopPronunciation();
  let b64 = pronunciationAudio[word];
  if (!b64) return;
  try {
    spokenAudio = new Audio('data:audio/mpeg;base64,' + b64);
    spokenAudio.playbackRate = pronunciationRate;
    spokenAudio.play().catch(() => {});
  } catch (e) {}
}
function sayForms() {
  if (!pronunciationOn || !answered || index >= total) return;
  stopPronunciation();
  let forms = currentVerb().slice(0, 3);
  let position = 0;
  function next() {
    if (position >= forms.length) return;
    let word = forms[position++],
      b64 = pronunciationAudio[word];
    if (!b64) {
      spokenTimers.push(setTimeout(next, 400));
      return;
    }
    let audio = new Audio('data:audio/mpeg;base64,' + b64);
    spokenAudio = audio;
    audio.playbackRate = pronunciationRate;
    audio.addEventListener(
      'ended',
      () => {
        spokenTimers.push(setTimeout(next, 350));
      },
      { once: true },
    );
    audio.play().catch(() => {});
  }
  next();
}
function renderLetters(v) {
  letterTask = true;
  letterChosen = [];
  let which = Math.floor(index / 7) % 2 === 0 ? 1 : 2;
  letterTarget = v[which].split(' / ')[0].toLowerCase();
  letterTiles = shuffle(Array.from(letterTarget));
  $('prompt').textContent =
    '🔤 Sestav ' + (which === 1 ? 'minulý čas' : 'minulé příčestí') + ' klikáním na písmena:';
  let t = $('task');
  t.replaceChildren();
  t.className = 'letter-task';
  let heading = document.createElement('div');
  heading.className = 'letter-hint';
  heading.textContent = 'Infinitiv: ' + v[0] + ' · Překlad: ' + v[3];
  t.append(heading);
  let output = document.createElement('div');
  output.className = 'letter-output';
  output.id = 'letterOutput';
  output.setAttribute('aria-live', 'polite');
  t.append(output);
  let tray = document.createElement('div');
  tray.className = 'letter-tray';
  tray.id = 'letterTray';
  t.append(tray);
  let reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'secondary';
  reset.textContent = '↩ Vrátit poslední písmeno';
  reset.addEventListener('click', () => {
    if (!answered && letterChosen.length) {
      letterChosen.pop();
      updateLetters();
    }
  });
  t.append(reset);
  updateLetters();
}
function updateLetters() {
  if (!letterTask) return;
  let output = $('letterOutput'),
    tray = $('letterTray');
  output.textContent =
    letterChosen
      .map((i) => letterTiles[i])
      .join('')
      .toUpperCase() || 'Klikni na písmena';
  tray.replaceChildren();
  letterTiles.forEach((ch, i) => {
    let b = document.createElement('button');
    b.type = 'button';
    b.className = 'letter-tile';
    b.textContent = ch.toUpperCase();
    b.disabled = answered || letterChosen.includes(i);
    b.addEventListener('click', () => {
      if (answered || letterChosen.includes(i)) return;
      letterChosen.push(i);
      updateLetters();
    });
    tray.append(b);
  });
}
$('sayBase').addEventListener('click', () => sayWord(currentVerb()[0]));
$('sayPast').addEventListener('click', () => sayWord(currentVerb()[1]));
$('sayParticiple').addEventListener('click', () => sayWord(currentVerb()[2]));
$('sayAll').addEventListener('click', sayForms);

function beginPractice() {
  let entries = [];
  errorVerbs.forEach((set, team) => {
    set.forEach((verb) => entries.push({ team, verb }));
  });
  if (!entries.length) return;
  practiceMode = true;
  practiceItems = entries;
  practiceIndex = 0;
  practiceCorrect = 0;
  stopTimer();
  stopPronunciation();
  $('reviewActions').hidden = false;
  $('practiceMistakes').hidden = true;
  $('backResults').hidden = false;
  renderPractice();
}
function renderPractice() {
  if (!practiceMode) return;
  stopTimer();
  stopPronunciation();
  $('timer').hidden = true;
  $('special').hidden = true;
  $('wheelBadge').hidden = true;
  $('jokerBar').hidden = true;
  $('jokerInfo').hidden = true;
  $('pronunciationBar').hidden = true;
  $('check').hidden = false;
  $('reveal').hidden = true;
  $('next').hidden = true;
  practiceSelected = -1;
  practiceAnswered = false;
  let task = $('task');
  task.replaceChildren();
  task.className = '';
  if (practiceIndex >= practiceItems.length) {
    $('meta').textContent = '🧠 Procvičování dokončeno';
    $('prompt').textContent = 'Výborně!';
    let p = document.createElement('p');
    p.className = 'practice-summary';
    p.textContent =
      'Správně ' + practiceCorrect + ' z ' + practiceItems.length + '. Výsledky soutěže se nezměnily.';
    task.append(p);
    $('check').hidden = true;
    $('next').hidden = true;
    $('feedback').textContent = '';
    return;
  }
  let item = practiceItems[practiceIndex],
    v = data.find((x) => x[0] === item.verb);
  $('meta').textContent =
    '🧠 Procvičování ' + (practiceIndex + 1) + '/' + practiceItems.length + ' · ' + names[item.team];
  $('prompt').textContent = 'Vyber minulý čas slovesa ' + v[0] + ':';
  let wrong = [...new Set(data.map((x) => x[1]).filter((x) => x !== v[1] && x !== v[0] && x !== v[2]))];
  let opts = shuffle([v[1], ...shuffle(wrong).slice(0, 3)]);
  let holder = document.createElement('div');
  holder.className = 'answers';
  task.append(holder);
  opts.forEach((text) => {
    let b = document.createElement('button');
    b.type = 'button';
    b.className = 'answer';
    b.textContent = text;
    b.addEventListener('click', () => {
      if (practiceAnswered) return;
      practiceSelected = text;
      holder.querySelectorAll('button').forEach((x) => x.classList.toggle('selected', x === b));
    });
    holder.append(b);
  });
  $('feedback').textContent = 'Bez bodování a časového limitu.';
  $('progress').textContent = 'Procvičování chyb · skóre týmů zůstává beze změny';
}
function checkPractice() {
  if (!practiceMode || practiceAnswered || practiceIndex >= practiceItems.length) return;
  let item = practiceItems[practiceIndex],
    v = data.find((x) => x[0] === item.verb);
  practiceAnswered = true;
  let correct = practiceSelected === v[1];
  if (correct) practiceCorrect++;
  $('feedback').textContent =
    (correct ? '✅ Správně!' : '❌ Zkus si sloveso zapamatovat.') + ' ' + v.join(' • ');
  $('task')
    .querySelectorAll('button')
    .forEach((b) => {
      b.disabled = true;
      if (b.textContent === v[1]) b.classList.add('correct');
      else if (b.textContent === practiceSelected) b.classList.add('wrong');
    });
  $('check').hidden = true;
  $('next').hidden = false;
  window.EvaluationModal.show({
    status: correct ? 'correct' : 'wrong',
    team: 'Procvičování · ' + names[item.team],
    title: correct ? 'Správně!' : 'Ještě procvičíme',
    text: $('feedback').textContent,
    button: practiceIndex + 1 >= practiceItems.length ? 'Dokončit procvičování ➜' : 'Další sloveso ➜',
    onContinue: () => $('next').click(),
  });
}
function returnResults() {
  practiceMode = false;
  $('jokerBar').hidden = false;
  $('reviewActions').hidden = true;
  end();
}
$('practiceMistakes').addEventListener('click', beginPractice);
$('backResults').addEventListener('click', returnResults);

// Samostatné režimy nemění stav klasické týmové soutěže.
let selectedMode = 'classic',
  modeTeamCount = 2,
  modeNames = [],
  modeScores = [],
  modeState = null,
  modeClock = null,
  modeDeadline = 0,
  memoryEvaluationTimer = null;
function chooseMode(mode) {
  selectedMode = mode;
  document
    .querySelectorAll('.mode-card')
    .forEach((b) => {
      const selected = b.dataset.mode === mode;
      b.classList.toggle('active', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
  $('memoryPairsLabel').hidden = mode !== 'memory';
  $('memoryRulesLabel').hidden = mode !== 'memory';
  $('speedTimeLabel').hidden = mode !== 'speed';
  $('tournamentRoundsLabel').hidden = mode !== 'tournament';
  $('tournamentTimeLabel').hidden = mode !== 'tournament';
  document.querySelectorAll('.shared-settings').forEach((element) => {
    element.hidden = mode === 'arena';
  });
  document.querySelectorAll('.classic-only').forEach((e) => (e.hidden = mode !== 'classic'));
  $('roundHint').hidden = mode !== 'classic';
  $('start').textContent = mode === 'arena' ? '⚔️ Nastavit arénu' : '▶ Spustit hru';
}
function modeStop() {
  if (modeClock !== null) clearInterval(modeClock);
  modeClock = null;
  if (memoryEvaluationTimer !== null) clearTimeout(memoryEvaluationTimer);
  memoryEvaluationTimer = null;
}
function modeShow() {
  stopTimer();
  stopPronunciation();
  modeStop();
  $('setupScreen').hidden = true;
  $('gameScreen').hidden = true;
  $('modeScreen').hidden = false;
  $('modeNext').hidden = true;
  $('modeFeedback').textContent = '';
}
function modeExit() {
  modeStop();
  $('modeScreen').hidden = true;
  $('setupScreen').hidden = false;
  window.ActiveResponder.resetAnnouncement();
}
function modeScoreCards() {
  let box = $('modeScores');
  box.replaceChildren();
  box.style.setProperty('--teams', modeTeamCount);
  modeNames.forEach((name, i) => {
    let c = document.createElement('div');
    c.className = 'team';
    c.id = 'modeTeam' + i;
    let title = document.createElement('span');
    title.textContent = name;
    let score = document.createElement('strong');
    score.id = 'modeScore' + i;
    score.textContent = modeScores[i];
    c.append(title, score);
    box.append(c);
  });
  modeHighlight();
}
function modeHighlight() {
  const cards = [];
  for (let i = 0; i < modeTeamCount; i++) {
    cards.push($('modeTeam' + i));
    $('modeScore' + i).textContent = modeScores[i];
  }
  const activeTeam = modeState && modeState.kind !== 'finished' ? modeState.team : -1;
  window.ActiveResponder.setGroup($('modeScores'), cards, activeTeam);
  if (activeTeam >= 0) window.ActiveResponder.announce(`Právě odpovídá tým ${modeNames[activeTeam]}.`);
}
function modeLaunch() {
  if (selectedMode === 'arena') {
    window.SlovesnaArena.openSetup();
    return;
  }
  let count = Number($('teamCount').value);
  if (!Number.isInteger(count) || count < 1 || count > 4) {
    alert('Vyber 1 až 4 týmy.');
    return;
  }
  modeTeamCount = count;
  modeNames = Array.from({ length: count }, (_, i) => $('name' + i).value.trim() || 'Tým ' + (i + 1));
  modeScores = Array(count).fill(0);
  if (selectedMode === 'tournament') {
    window.SlovesnyTournament.launch({ teamCount: count, names: modeNames });
    return;
  }
  modeShow();
  modeState = { kind: 'initial', team: 0 };
  modeScoreCards();
  if (selectedMode === 'memory') memoryStart();
  else speedStart();
}
// Memory cards have unique display labels; avoid same-form ambiguity.
function memoryStart() {
  let requested = Number($('memoryPairs').value),
    candidates = data.filter((v) => v[0] !== v[1] && !v[1].includes('/') && v[0] !== v[2]);
  let chosen = [],
    used = new Set();
  for (let v of shuffle(candidates)) {
    if (used.has(v[0]) || used.has(v[1])) continue;
    chosen.push(v);
    used.add(v[0]);
    used.add(v[1]);
    if (chosen.length === requested) break;
  }
  let cards = shuffle(
    chosen.flatMap((v, i) => [
      { pair: i, word: v[0], kind: 'Infinitiv', open: false, found: false },
      { pair: i, word: v[1], kind: 'Past Simple', open: false, found: false },
    ]),
  );
  modeState = {
    kind: 'memory',
    team: 0,
    cards,
    opened: [],
    locked: false,
    found: 0,
    pairs: requested,
    turns: 0,
    attempts: Array(modeTeamCount).fill(0),
    rules: $('memoryRules').value,
    finalTurns: [],
    finalAnswered: false,
    finalQuestion: null,
  };
  memoryRender();
}
function memoryRender() {
  let st = modeState;
  modeHighlight();
  $('modeTimer').hidden = true;
  $('modeMeta').textContent =
    '🃏 Pexeso · ' + modeNames[st.team] + ' · ' + st.found + '/' + st.pairs + ' dvojic';
  $('modePrompt').textContent = 'Otoč dvě kartičky. Infinitiv spoj s minulým časem.';
  let board = $('modeBoard');
  board.replaceChildren();
  board.className = 'memory-board';
  st.cards.forEach((card, i) => {
    let b = document.createElement('button');
    b.type = 'button';
    b.className = 'memory-card' + (card.found ? ' matched' : '');
    b.textContent = card.open || card.found ? card.kind + '\n' + card.word : '❔';
    b.disabled = st.locked || card.open || card.found;
    b.addEventListener('click', () => memoryFlip(i));
    board.append(b);
  });
  $('modeNext').hidden = true;
}
function memoryFlip(i) {
  let st = modeState;
  if (st.kind !== 'memory' || st.locked || st.cards[i].open || st.cards[i].found) return;
  st.cards[i].open = true;
  st.opened.push(i);
  if (st.opened.length === 2) st.locked = true;
  memoryRender();
  if (st.opened.length === 2) {
    let [a, b] = st.opened.map((x) => st.cards[x]);
    const matched = a.pair === b.pair && a.kind !== b.kind;
    st.turns++;
    st.attempts[st.team]++;
    if (matched) {
      a.found = b.found = true;
      st.found++;
      modeScores[st.team] += 10;
    }
    $('modeNext').textContent =
      st.found === st.pairs ? (st.rules === 'fair' ? '⚖️ Dokončit kolo' : '🏆 Výsledky') : 'Další pokus ➜';
    modeHighlight();
    memoryEvaluationTimer = setTimeout(() => {
      memoryEvaluationTimer = null;
      if (modeState !== st || st.kind !== 'memory' || st.opened.length !== 2) return;
      $('modeFeedback').textContent = matched ? '✅ Správná dvojice! +10 bodů' : '❌ Dvojice nesouhlasí.';
      sound(matched ? 'good' : 'bad');
      $('modeNext').hidden = false;
      window.EvaluationModal.show({
        status: matched ? 'correct' : 'wrong',
        team: 'Na tahu: ' + modeNames[st.team],
        title: matched ? 'Správná dvojice!' : 'Dvojice nesouhlasí',
        text: `${a.kind}: ${a.word} ↔ ${b.kind}: ${b.word}`,
        button: $('modeNext').textContent,
        onContinue: () => $('modeNext').click(),
      });
    }, 650);
  }
}
function memoryAdvance() {
  let st = modeState;
  if (memoryEvaluationTimer !== null) clearTimeout(memoryEvaluationTimer);
  memoryEvaluationTimer = null;
  st.opened.forEach((i) => (st.cards[i].open = false));
  st.opened = [];
  st.locked = false;
  if (st.found === st.pairs) {
    if (st.rules === 'classic' || modeTeamCount === 1) {
      modeFinish();
      return;
    }
    let max = Math.max(...st.attempts);
    st.finalTurns = [];
    for (let t = 0; t < modeTeamCount; t++) for (let n = st.attempts[t]; n < max; n++) st.finalTurns.push(t);
    if (!st.finalTurns.length) {
      modeFinish();
      return;
    }
    st.finalQuestion = shuffle(data.filter((v) => v[0] !== v[1] && !v[1].includes('/')))[0];
    memoryFinalTurn();
    return;
  }
  st.team = (st.team + 1) % modeTeamCount;
  $('modeFeedback').textContent = '';
  memoryRender();
}
function memoryFinalTurn() {
  let st = modeState;
  if (!st.finalTurns.length) {
    modeFinish();
    return;
  }
  st.kind = 'memory-final';
  st.team = st.finalTurns[0];
  st.finalAnswered = false;
  modeHighlight();
  $('modeMeta').textContent = '⚖️ Vyrovnávací tah · ' + modeNames[st.team];
  $('modePrompt').textContent =
    'Všechny týmy dokončí stejný počet pokusů. Vyber minulý čas: ' + st.finalQuestion[0];
  $('modeFeedback').textContent = 'Správná odpověď = 10 bodů. Každý zbývající tým má jeden pokus.';
  let v = st.finalQuestion,
    other = [...new Set(data.map((x) => x[1]).filter((x) => x !== v[1]))];
  let options = shuffle([v[1], ...shuffle(other).slice(0, 3)]);
  let board = $('modeBoard');
  board.replaceChildren();
  board.className = 'speed-options';
  options.forEach((text) => {
    let b = document.createElement('button');
    b.type = 'button';
    b.className = 'answer';
    b.textContent = text;
    b.addEventListener('click', () => {
      if (st.finalAnswered) return;
      st.finalAnswered = true;
      st.attempts[st.team]++;
      let ok = text === v[1];
      if (ok) modeScores[st.team] += 10;
      modeHighlight();
      board.querySelectorAll('button').forEach((x) => {
        x.disabled = true;
        if (x.textContent === v[1]) x.classList.add('correct');
        else if (x === b) x.classList.add('wrong');
      });
      $('modeFeedback').textContent =
        (ok ? '✅ Správně! +10 bodů.' : '❌ Nesprávně. +0 bodů.') + ' ' + v.slice(0, 3).join(' → ');
      $('modeNext').hidden = false;
      $('modeNext').textContent = st.finalTurns.length === 1 ? '🏆 Výsledky' : 'Další tým ➜';
      window.EvaluationModal.show({
        status: ok ? 'correct' : 'wrong',
        team: 'Na tahu: ' + modeNames[st.team],
        title: ok ? 'Správně!' : 'Nesprávně',
        text: $('modeFeedback').textContent,
        button: $('modeNext').textContent,
        onContinue: () => $('modeNext').click(),
      });
    });
    board.append(b);
  });
  $('modeNext').hidden = true;
}
function memoryFinalAdvance() {
  let st = modeState;
  if (!st.finalAnswered) return;
  st.finalTurns.shift();
  if (!st.finalTurns.length) {
    modeFinish();
    return;
  }
  memoryFinalTurn();
}
// One timed turn per team. Each correct answer yields one point.
function speedStart() {
  modeState = {
    kind: 'speed',
    team: 0,
    seconds: Number($('speedTime').value),
    answered: false,
    question: null,
    used: [],
    correct: 0,
  };
  speedTurn();
}
function speedTurn() {
  let st = modeState;
  st.answered = false;
  st.used = [];
  $('modeNext').hidden = true;
  $('modeFeedback').textContent = '';
  modeDeadline = Date.now() + st.seconds * 1000;
  $('modeTimer').hidden = false;
  modeStop();
  modeClock = setInterval(speedTick, 100);
  speedQuestion();
  speedTick();
}
function speedTick() {
  if (modeState.kind !== 'speed') return;
  let remaining = Math.max(0, Math.ceil((modeDeadline - Date.now()) / 1000));
  $('modeTimeText').textContent = remaining + ' s';
  $('modeTimeFill').style.width = (remaining / modeState.seconds) * 100 + '%';
  $('modeTimer').classList.toggle('urgent', remaining <= 5);
  if (remaining === 0) {
    modeStop();
    $('modeBoard')
      .querySelectorAll('button')
      .forEach((b) => (b.disabled = true));
    $('modeFeedback').textContent = '⏰ Čas vypršel.';
    $('modeNext').hidden = false;
    $('modeNext').textContent = modeState.team === modeTeamCount - 1 ? '🏆 Výsledky' : 'Další tým ➜';
    window.EvaluationModal.show({
      status: 'neutral',
      team: modeNames[modeState.team],
      title: 'Čas vypršel',
      text: 'Tým získal ' + modeScores[modeState.team] + ' bodů.',
      button: $('modeNext').textContent,
      onContinue: () => $('modeNext').click(),
    });
  }
}
function speedQuestion() {
  let st = modeState,
    available = data.filter((v) => !st.used.includes(v[0]));
  if (!available.length) {
    st.used = [];
    available = data;
  }
  let v = shuffle(available)[0];
  st.used.push(v[0]);
  st.question = v;
  let form = st.used.length % 3 === 0 ? 2 : 1;
  let correct = v[form],
    wrong = [...new Set(data.map((x) => x[form]).filter((x) => x !== correct))];
  let opts = shuffle([correct, ...shuffle(wrong).slice(0, 3)]);
  $('modeMeta').textContent = '⚡ Rychlovka · ' + modeNames[st.team] + ' · ' + modeScores[st.team] + ' bodů';
  $('modePrompt').textContent = 'Vyber ' + (form === 1 ? 'minulý čas' : 'minulé příčestí') + ': ' + v[0];
  let board = $('modeBoard');
  board.replaceChildren();
  board.className = 'speed-options';
  opts.forEach((x) => {
    let b = document.createElement('button');
    b.className = 'answer';
    b.type = 'button';
    b.textContent = x;
    b.addEventListener('click', () => speedAnswer(x === correct));
    board.append(b);
  });
}
function speedAnswer(ok) {
  if (modeState.kind !== 'speed' || modeClock === null || Date.now() >= modeDeadline) return;
  if (ok) {
    modeScores[modeState.team]++;
    sound('good');
  } else {
    modeScores[modeState.team]--;
    sound('bad');
  }
  modeHighlight();
  speedQuestion();
}
function speedAdvance() {
  modeStop();
  if (modeState.team >= modeTeamCount - 1) {
    modeFinish();
    return;
  }
  modeState.team++;
  speedTurn();
  modeHighlight();
}
function modeFinish() {
  modeStop();
  $('modeTimer').hidden = true;
  $('modeBoard').replaceChildren();
  $('modeBoard').className = '';
  let ranking = modeNames
      .map((name, i) => ({ name, score: modeScores[i] }))
      .sort((a, b) => b.score - a.score),
    best = ranking[0].score,
    winners = ranking.filter((x) => x.score === best);
  $('modeMeta').textContent = '🏆 Konec hry';
  $('modePrompt').textContent =
    winners.length > 1
      ? '🤝 Remíza: ' + winners.map((x) => x.name).join(', ')
      : '🏆 Vítězí ' + winners[0].name + '!';
  ranking.forEach((x, i) => {
    let row = document.createElement('div');
    row.className = 'mode-result';
    row.textContent = ['🥇', '🥈', '🥉', '🏅'][i] + ' ' + x.name + ' · ' + x.score + ' bodů';
    $('modeBoard').append(row);
  });
  $('modeFeedback').textContent = 'Můžeš spustit novou hru nebo se vrátit do nastavení.';
  $('modeNext').hidden = true;
  modeState.kind = 'finished';
  modeHighlight();
  window.ActiveResponder.resetAnnouncement();
  sound('win');
}
$('modeBack').addEventListener('click', modeExit);
$('modeRestart').addEventListener('click', modeLaunch);
$('modeNext').addEventListener('click', () => {
  if (modeState.kind === 'memory') memoryAdvance();
  else if (modeState.kind === 'memory-final') memoryFinalAdvance();
  else if (modeState.kind === 'speed') speedAdvance();
});
document
  .querySelectorAll('.mode-card')
  .forEach((b) => b.addEventListener('click', () => chooseMode(b.dataset.mode)));
document
  .querySelectorAll('.mode-info')
  .forEach((b) =>
    b.addEventListener('click', () => {
      if (window.ModeHelp) window.ModeHelp.open(b.dataset.modeInfo, b);
    }),
  );
chooseMode('classic');
$('start').addEventListener('click', () => {
  if (selectedMode === 'classic') start();
  else modeLaunch();
});
$('settings').addEventListener('click', () => {
  back();
});
$('newGame').addEventListener('click', () => {
  start();
});
$('check').addEventListener('click', check);
$('reveal').addEventListener('click', () => finish(false, '👀 Zobrazeno řešení. +0 bodů'));
$('next').addEventListener('click', () => {
  if (practiceMode) {
    practiceIndex++;
    renderPractice();
  } else {
    index++;
    render();
  }
});
