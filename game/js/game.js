/* Brine & Banner — game rules and flow.
   A lane duel across three channels: 60-card deck, four guild suits with a
   rotating tide bonus, ink costs, 8 Charter powers, combos, harbor seals
   (first to 3), a fair-wind streak, three modes and five AI captains.
   Rendering is render.js, captain choices are ai.js, sound is audio.js. */
'use strict';

/* ---------------- power and combos (pure helpers, used by ai.js) ---------------- */

function combosOf(cards) {
  var combos = [];
  var byValue = {}, bySuit = {}, values = [];
  cards.forEach(function (c) {
    byValue[c.value] = (byValue[c.value] || 0) + 1;
    bySuit[c.suit] = (bySuit[c.suit] || 0) + 1;
    if (values.indexOf(c.value) === -1) values.push(c.value);
  });
  var counts = Object.keys(byValue).map(function (k) { return byValue[k]; });
  var pairs = counts.filter(function (n) { return n === 2; }).length;
  if (counts.some(function (n) { return n >= 3; })) combos.push({ label: 'Three of a kind', pts: 9 });
  else if (pairs >= 2) combos.push({ label: 'Two pairs', pts: 7 });
  else if (pairs === 1) combos.push({ label: 'Pair', pts: 4 });

  values.sort(function (a, b) { return a - b; });
  var run = 1, bestRun = 1;
  for (var i = 1; i < values.length; i += 1) {
    run = values[i] === values[i - 1] + 1 ? run + 1 : 1;
    if (run > bestRun) bestRun = run;
  }
  if (bestRun >= 4) combos.push({ label: 'Long run', pts: 9 });
  else if (bestRun === 3) combos.push({ label: 'Run', pts: 6 });

  var suitCounts = Object.keys(bySuit).map(function (k) { return bySuit[k]; });
  var flush = Math.max.apply(null, suitCounts.concat([0]));
  if (flush >= 4) combos.push({ label: 'Guild flush', pts: 8 });
  else if (flush === 3) combos.push({ label: 'Guild flush', pts: 5 });

  if (cards.length >= 4) combos.push({ label: 'Full harbor', pts: 3 });
  return combos;
}

/* Power of one side of one channel. fogCount = enemy Fogbanks in the lane,
   mod = permanent Charter modifier (Undertow). */
function powerOfCards(cards, tideSuit, fogCount, mod) {
  var base = 0, tideBonus = 0;
  cards.forEach(function (c) {
    var v = c.value;
    if (c.charter === 'ballast') v += 4;
    if (c.charter === 'writ' && cards.length >= 3) v += c.value;
    base += v;
    if (c.suit === tideSuit) tideBonus += 3;
  });
  var combos = combosOf(cards);
  var comboPts = combos.reduce(function (s, c) { return s + c.pts; }, 0);
  var fogPenalty = fogCount * 2 * cards.length;
  var total = Math.max(0, base + tideBonus + comboPts + (mod || 0) - fogPenalty);
  return {
    total: total, base: base, tideBonus: tideBonus, comboPts: comboPts,
    fogPenalty: fogPenalty, mod: mod || 0, combos: combos
  };
}

function laneSidePower(G, laneIdx, side) {
  var lane = G.lanes[laneIdx];
  var foe = side === 'you' ? 'opp' : 'you';
  var fog = lane[foe].filter(function (c) { return c.charter === 'fogbank'; }).length;
  return powerOfCards(lane[side], lane.tide, fog, lane.mod[side]);
}

/* ---------------- state ---------------- */

var G = null;
var records = loadRecords();
var selectedCaptain = 1; /* Sable Vane by default: a fair first duel */
var ladderProgress = loadLadder();

function loadRecords() {
  var fallback = { wins: 0, ladderBest: 0, endlessBest: 0, bestStreak: 0 };
  try {
    var raw = localStorage.getItem('brine-banner-records');
    if (raw) return Object.assign(fallback, JSON.parse(raw));
  } catch (e) { /* storage unavailable */ }
  return fallback;
}
function saveRecords() {
  try { localStorage.setItem('brine-banner-records', JSON.stringify(records)); } catch (e) { /* ignore */ }
}
function loadLadder() {
  try { return Math.min(5, parseInt(localStorage.getItem('brine-banner-ladder') || '0', 10) || 0); }
  catch (e) { return 0; }
}
function saveLadder() {
  try { localStorage.setItem('brine-banner-ladder', String(ladderProgress)); } catch (e) { /* ignore */ }
}

function freshState(mode, captainIdx, seed) {
  return {
    mode: mode,
    captainIdx: captainIdx,
    captain: CAPTAINS[captainIdx],
    ladderRung: mode === 'ladder' ? captainIdx : 0,
    phase: 'play',           /* play | roundEnd | matchEnd | title */
    round: 1,
    seals: { you: 0, opp: 0 },
    points: { you: 0, opp: 0 },
    hull: 24,
    deck: [], discard: [],
    hands: { you: [], opp: [] },
    ink: { you: 3, opp: 3 },
    lanes: LANES.map(function () {
      return { tide: 'anchor', you: [], opp: [], mod: { you: 0, opp: 0 } };
    }),
    turn: 'you',
    turnsTaken: { you: 0, opp: 0 },
    selected: -1,
    streak: 0,
    log: [],
    stats: { lanesWon: 0, lanesLost: 0, combos: 0, charters: 0, bestStreak: 0, roundsWon: 0 },
    rng: makeRng(seed || (Date.now() % 2147483647)),
    lastPlayedId: null, justStolenId: null, justDealt: false,
    busy: false, lastRound: null, matchWon: null
  };
}

function addLog(html, cls) {
  G.log.push({ html: html, cls: cls || '' });
  if (G.log.length > 90) G.log.shift();
}
function whoHtml(side) {
  return side === 'you'
    ? '<span class="who-you">You</span>'
    : '<span class="who-opp">' + esc(G.captain.name) + '</span>';
}
function cardRef(card) {
  return '<b style="color:' + SUITS[card.suit].color + '">' + esc(card.name) +
    ' (' + card.value + ')</b>';
}

/* ---------------- match and round flow ---------------- */

function newMatch(mode, captainIdx) {
  G = freshState(mode, captainIdx);
  addLog('⚑ <b>' + esc(G.captain.name) + '</b>, ' + esc(G.captain.title) +
    ', takes the far side of the table.', 'big');
  addLog('“' + esc(G.captain.taunt) + '”', 'sys');
  if (mode === 'ladder') addLog('Harbor Ladder, rung ' + (captainIdx + 1) + ' of 5. Win to climb.', 'sys');
  if (mode === 'endless') addLog('Endless Tide: your hull holds 24. Lost channels breach it.', 'sys');
  startRound();
  showOverlay(null);
  renderAll(G);
  maybeAiTurn();
}

function startRound() {
  G.deck = shuffle(buildDeck(), G.rng);
  G.discard = [];
  G.hands = { you: [], opp: [] };
  for (var i = 0; i < 7; i += 1) {
    G.hands.you.push(G.deck.pop());
    G.hands.opp.push(G.deck.pop());
  }
  var tides = shuffle(SUIT_KEYS.slice(), G.rng);
  G.lanes = LANES.map(function (def, idx) {
    return { tide: tides[idx], you: [], opp: [], mod: { you: 0, opp: 0 } };
  });
  G.ink = { you: 3, opp: G.captain.skill >= 0.84 ? 4 : 3 };
  if (G.mode === 'endless') G.ink.opp = 3 + Math.min(3, Math.floor(G.round / 3));
  G.turnsTaken = { you: 0, opp: 0 };
  G.turn = G.round % 2 === 1 ? 'you' : 'opp';
  G.selected = -1;
  G.lastPlayedId = null;
  G.justStolenId = null;
  G.justDealt = true;
  G.phase = 'play';
  addLog('— Round ' + G.round + ' dealt. Tides: ' + G.lanes.map(function (lane, idx) {
    return LANES[idx].short + ' favours <b style="color:' + SUITS[lane.tide].color + '">' +
      SUITS[lane.tide].name + '</b>';
  }).join(', ') + '. ' + (G.turn === 'you' ? 'You lead.' : esc(G.captain.name) + ' leads.'), 'sys');
  Sound.deal();
  setTimeout(function () { G.justDealt = false; }, 450);
}

function drawCards(side, n) {
  var drawn = 0;
  for (var i = 0; i < n; i += 1) {
    if (!G.deck.length && G.discard.length) {
      G.deck = shuffle(G.discard, G.rng);
      G.discard = [];
      addLog('The discard is shuffled back into the deck.', 'sys');
    }
    if (!G.deck.length || G.hands[side].length >= 9) break;
    G.hands[side].push(G.deck.pop());
    drawn += 1;
  }
  return drawn;
}

function beginTurn(side) {
  if (G.turnsTaken[side] > 0) {
    G.ink[side] = Math.min(8, G.ink[side] + 1);
    drawCards(side, 1);
  }
}

/* ---------------- playing cards ---------------- */

function applyCharter(side, card, laneIdx) {
  var foe = side === 'you' ? 'opp' : 'you';
  var lane = G.lanes[laneIdx];
  if (side === 'you') G.stats.charters += 1;
  switch (card.charter) {
    case 'ballast':
      addLog(whoHtml(side) + ' anchor the ' + LANES[laneIdx].short + ' with extra weight (+4).');
      break;
    case 'fairwind': {
      var n = drawCards(side, 2);
      addLog(whoHtml(side) + ' catch a fair wind and draw ' + n + ' card' + (n === 1 ? '' : 's') + '.');
      break;
    }
    case 'secondbell': {
      G.ink[side] = Math.min(8, G.ink[side] + 3);
      drawCards(side, 1);
      addLog(whoHtml(side) + ' ring the second bell: +3 ink, draw 1.');
      Sound.ink();
      break;
    }
    case 'fogbank':
      addLog('Fog rolls over the ' + LANES[laneIdx].short + ': enemy cards there count −2 each.');
      break;
    case 'mutiny': {
      if (lane[foe].length) {
        var weakest = lane[foe].slice().sort(function (a, b) { return a.value - b.value; })[0];
        lane[foe] = lane[foe].filter(function (c) { return c.id !== weakest.id; });
        if (lane[side].length < 4) lane[side].push(weakest);
        else G.hands[side].push(weakest);
        G.justStolenId = weakest.id;
        addLog('Mutiny! ' + whoHtml(side) + ' steal ' + cardRef(weakest) + ' in the ' +
          LANES[laneIdx].short + '.');
        Sound.steal();
      } else {
        addLog('The mutiny finds no crew to turn in the ' + LANES[laneIdx].short + '.', 'sys');
      }
      break;
    }
    case 'kraken': {
      if (lane[foe].length) {
        var strongest = lane[foe].slice().sort(function (a, b) { return b.value - a.value; })[0];
        lane[foe] = lane[foe].filter(function (c) { return c.id !== strongest.id; });
        G.discard.push(strongest);
        addLog('The Kraken collects: ' + cardRef(strongest) + ' is dragged under.');
        Sound.destroy();
      } else {
        addLog('The Kraken circles an empty channel and leaves hungry.', 'sys');
      }
      break;
    }
    case 'undertow':
      lane.mod[foe] -= 5;
      addLog('An undertow drags at the enemy in the ' + LANES[laneIdx].short + ' (−5 power).');
      break;
    case 'writ':
      addLog(whoHtml(side) + ' present the Sovereign’s Writ in the ' + LANES[laneIdx].short + '.');
      break;
    default:
      break;
  }
}

function playCard(side, cardId, laneIdx) {
  if (G.phase !== 'play' || G.turn !== side) return false;
  var hand = G.hands[side];
  var idx = hand.findIndex(function (c) { return c.id === cardId; });
  if (idx === -1) return false;
  var card = hand[idx];
  if (card.cost > G.ink[side]) {
    if (side === 'you') { showToast('Not enough ink ◆ — that card costs ' + card.cost + '.'); Sound.error(); }
    return false;
  }
  if (G.lanes[laneIdx][side].length >= 4) {
    if (side === 'you') { showToast('That channel already holds 4 of your cards.'); Sound.error(); }
    return false;
  }
  hand.splice(idx, 1);
  G.ink[side] -= card.cost;
  G.lanes[laneIdx][side].push(card);
  G.lastPlayedId = card.id;
  G.justStolenId = null;
  if (side === 'you') G.selected = -1;
  var tideNote = card.suit === G.lanes[laneIdx].tide ? ' <span style="color:#7fd4ff">(+3 tide)</span>' : '';
  addLog(whoHtml(side) + ' play ' + cardRef(card) + ' to the ' + LANES[laneIdx].name + '.' + tideNote);
  if (card.charter) { Sound.charter(); applyCharter(side, card, laneIdx); }
  else Sound.play();
  renderAll(G);
  endTurn(side);
  return true;
}

function discardAndDraw(side, cardId) {
  if (G.phase !== 'play' || G.turn !== side) return false;
  var hand = G.hands[side];
  var idx = hand.findIndex(function (c) { return c.id === cardId; });
  if (idx === -1) return false;
  var card = hand.splice(idx, 1)[0];
  G.discard.push(card);
  G.ink[side] = Math.min(8, G.ink[side] + 1);
  var n = drawCards(side, 1);
  if (side === 'you') G.selected = -1;
  addLog(whoHtml(side) + ' discard ' + cardRef(card) + ', draw ' + n + ' and gain 1 ink.');
  Sound.deal();
  renderAll(G);
  endTurn(side);
  return true;
}

function passTurn(side) {
  if (G.phase !== 'play' || G.turn !== side) return false;
  G.ink[side] = Math.min(8, G.ink[side] + 2);
  if (side === 'you') G.selected = -1;
  addLog(whoHtml(side) + ' hold position and bank 2 ink.');
  Sound.ink();
  renderAll(G);
  endTurn(side);
  return true;
}

function endTurn(side) {
  G.turnsTaken[side] += 1;
  if (G.turnsTaken.you >= 8 && G.turnsTaken.opp >= 8) {
    G.phase = 'scoring';
    renderAll(G);
    setTimeout(scoreRound, 900);
    return;
  }
  G.turn = side === 'you' ? 'opp' : 'you';
  beginTurn(G.turn);
  renderAll(G);
  maybeAiTurn();
}

function maybeAiTurn() {
  if (!G || G.phase !== 'play' || G.turn !== 'opp' || G.busy) return;
  G.busy = true;
  var delay = 620 + G.rng() * 420;
  setTimeout(function () {
    G.busy = false;
    if (G.phase !== 'play' || G.turn !== 'opp') return;
    if (!G.hands.opp.length) { passTurn('opp'); return; }
    var move = CaptainAI.chooseMove(G, 'opp', G.rng);
    if (move.type === 'play') playCard('opp', move.card.id, move.lane);
    else if (move.type === 'discard') discardAndDraw('opp', move.card.id);
    else passTurn('opp');
  }, delay);
}

/* ---------------- scoring ---------------- */

function scoreRound() {
  var rows = [];
  var laneWins = { you: 0, opp: 0 };
  var roundPoints = { you: 0, opp: 0 };
  var hullDamage = 0;

  for (var i = 0; i < 3; i += 1) {
    var youP = laneSidePower(G, i, 'you');
    var oppP = laneSidePower(G, i, 'opp');
    var margin = Math.abs(youP.total - oppP.total);
    var winner = youP.total > oppP.total ? 'you' : oppP.total > youP.total ? 'opp' : null;
    var pts = 0, bonus = 0;
    if (winner) {
      laneWins[winner] += 1;
      pts = 2 + Math.min(3, Math.floor(margin / 8));
      if (winner === 'you') {
        if (G.streak >= 3) { bonus = 1; pts += 1; }
        G.streak += 1;
        G.stats.lanesWon += 1;
        G.stats.combos += youP.combos.length;
        if (G.streak > G.stats.bestStreak) G.stats.bestStreak = G.streak;
      } else {
        G.streak = 0;
        G.stats.lanesLost += 1;
        hullDamage += 2 + Math.floor(margin / 8);
      }
      roundPoints[winner] += pts;
      G.points[winner] += pts;
    }
    rows.push({
      lane: LANES[i].name, you: youP.total, opp: oppP.total,
      winner: winner, pts: pts, bonus: bonus,
      youCombos: youP.combos, oppCombos: oppP.combos
    });
  }

  var sealWinner = laneWins.you >= 2 ? 'you' : laneWins.opp >= 2 ? 'opp' : null;
  if (sealWinner) {
    G.seals[sealWinner] += 1;
    if (sealWinner === 'you') G.stats.roundsWon += 1;
  }
  if (G.mode === 'endless') G.hull = Math.max(0, G.hull - hullDamage);
  G.lastRound = { rows: rows, laneWins: laneWins, roundPoints: roundPoints, sealWinner: sealWinner, hullDamage: hullDamage };

  addLog('Round ' + G.round + ' scored: channels ' + laneWins.you + '–' + laneWins.opp +
    ', points +' + roundPoints.you + ' / +' + roundPoints.opp +
    (sealWinner ? '. Seal to ' + (sealWinner === 'you' ? 'you' : esc(G.captain.name)) + '.' : '. No seal — the harbor stays contested.'),
    'big');
  if (G.mode === 'endless' && hullDamage) {
    addLog('Your hull takes ' + hullDamage + ' damage. ' + G.hull + ' of 24 remains.', 'sys');
  }
  if (sealWinner === 'you') Sound.roundWin();
  else if (sealWinner === 'opp') Sound.laneLose();

  renderAll(G);
  rows.forEach(function (row, idx) {
    if (row.winner) {
      floatText((row.winner === 'you' ? '+' : '−') + row.pts + ' pts', idx, row.winner !== 'you');
    }
  });

  var matchOver = matchDecided();
  setTimeout(function () {
    if (matchOver) endMatch();
    else showRoundPanel();
  }, 1100);
}

function matchDecided() {
  if (G.mode === 'endless') return G.hull <= 0;
  return G.seals.you >= 3 || G.seals.opp >= 3;
}

function showRoundPanel() {
  G.phase = 'roundEnd';
  var r = G.lastRound;
  document.getElementById('roundKicker').textContent = 'ROUND ' + G.round + ' COMPLETE';
  document.getElementById('roundTitle').textContent =
    r.sealWinner === 'you' ? 'The seal is yours' :
    r.sealWinner === 'opp' ? esc(G.captain.name) + ' takes the seal' :
    'A contested round — no seal';
  document.getElementById('roundBreakdown').innerHTML = r.rows.map(function (row) {
    var verdict = row.winner === 'you'
      ? '<span class="winner-you">You take it</span>'
      : row.winner === 'opp'
        ? '<span class="winner-opp">' + esc(G.captain.name) + ' takes it</span>'
        : '<span>Level — nobody scores</span>';
    var comboNote = row.youCombos.length
      ? ' · your ' + row.youCombos.map(function (c) { return c.label + ' +' + c.pts; }).join(', ')
      : '';
    return '<div class="break-row"><span class="lane-tag">' + row.lane + '</span>' +
      '<span>' + row.you + ' — ' + row.opp + comboNote + '</span>' +
      '<span>' + verdict + '</span>' +
      '<span class="pts">' + (row.winner ? '+' + row.pts + (row.bonus ? ' (fair wind)' : '') : '—') + '</span></div>';
  }).join('');
  document.getElementById('roundSeals').innerHTML = G.mode === 'endless'
    ? 'Hull ' + G.hull + ' / 24 · Points ' + G.points.you + ' — ' + G.points.opp
    : 'Seals &nbsp;' + sealsHtml(G.seals.you, 3) + ' &nbsp;you&nbsp; · &nbsp;' +
      sealsHtml(G.seals.opp, 3) + ' &nbsp;' + esc(G.captain.name);
  document.getElementById('btnNextRound').textContent =
    G.mode === 'endless' ? 'Face round ' + (G.round + 1) : 'Deal round ' + (G.round + 1);
  showOverlay('roundScreen');
}

function nextRound() {
  G.round += 1;
  if (G.mode === 'endless' && G.round % 2 === 1 && G.captainIdx < 4) {
    G.captainIdx += 1;
    G.captain = CAPTAINS[G.captainIdx];
    addLog('A new sail on the horizon: <b>' + esc(G.captain.name) + '</b>, ' +
      esc(G.captain.title) + ', takes the far side.', 'big');
  }
  showOverlay(null);
  startRound();
  renderAll(G);
  maybeAiTurn();
}

/* ---------------- match end: victory and defeat ---------------- */

function endMatch() {
  G.phase = 'matchEnd';
  var won = G.mode === 'endless' ? false : G.seals.you >= 3;
  G.matchWon = won;

  if (G.stats.bestStreak > records.bestStreak) records.bestStreak = G.stats.bestStreak;
  if (won) records.wins += 1;
  if (G.mode === 'ladder') {
    if (won) {
      ladderProgress = Math.max(ladderProgress, G.ladderRung + 1);
      records.ladderBest = Math.max(records.ladderBest, ladderProgress);
      saveLadder();
    }
  }
  if (G.mode === 'endless') {
    records.endlessBest = Math.max(records.endlessBest, G.round);
  }
  saveRecords();

  var title, text, kicker;
  if (G.mode === 'endless') {
    kicker = 'THE TIDE PREVAILS';
    title = 'The harbor takes your ship';
    text = 'You held the channels for ' + G.round + ' round' + (G.round === 1 ? '' : 's') +
      ' and scored ' + G.points.you + ' points before the hull gave way. ' +
      'Best survival on record: ' + records.endlessBest + ' rounds.';
  } else if (won && G.mode === 'ladder' && G.ladderRung >= 4) {
    kicker = 'HARBOR MASTER';
    title = 'The harbor is yours';
    text = 'All five captains beaten, from Pip’s ferry to the Drowned Admiral himself. ' +
      'Every banner in the harbor flies your colours tonight.';
  } else if (won) {
    kicker = 'VICTORY';
    title = 'Harbor secured';
    text = 'Three seals to ' + G.seals.opp + ' — ' + esc(G.captain.name) +
      ' strikes their banner and yields the channels to you.';
  } else {
    kicker = 'DEFEAT';
    title = 'The tide takes the harbor';
    text = esc(G.captain.name) + ' takes the third seal, ' + G.seals.opp + ' to ' + G.seals.you +
      '. The channels close, the fog comes in, and the harbor keeps its secrets another night.';
  }

  var stars = 0;
  if (won) stars = G.seals.opp === 0 ? 3 : G.seals.opp === 1 ? 2 : 1;
  if (G.mode === 'endless') stars = G.round >= 9 ? 3 : G.round >= 6 ? 2 : G.round >= 4 ? 1 : 0;

  document.getElementById('endKicker').textContent = kicker;
  document.getElementById('endMark').innerHTML = BRAND_MARK;
  document.getElementById('endTitle').textContent = title;
  document.getElementById('endText').textContent = text;
  document.getElementById('endStars').innerHTML =
    '★'.repeat(stars) + '<span class="star-off">' + '★'.repeat(3 - stars) + '</span>';
  document.getElementById('endBreakdown').innerHTML =
    breakRow('Final seals', G.seals.you + ' — ' + G.seals.opp) +
    breakRow('Match points', G.points.you + ' — ' + G.points.opp) +
    breakRow('Rounds played', G.round) +
    breakRow('Channels won', G.stats.lanesWon + ' won · ' + G.stats.lanesLost + ' lost') +
    breakRow('Combos landed', G.stats.combos) +
    breakRow('Charters played', G.stats.charters) +
    breakRow('Best fair-wind streak', G.stats.bestStreak);
  document.getElementById('btnRematch').textContent =
    G.mode === 'ladder' && won && G.ladderRung < 4
      ? 'Climb to rung ' + (G.ladderRung + 2) + ': ' + CAPTAINS[G.ladderRung + 1].name
      : 'Sail again';
  showOverlay('endScreen');
  if (won) Sound.victory(); else Sound.defeat();
  renderAll(G);
}

function breakRow(label, value) {
  return '<div class="break-row"><span class="lane-tag">' + label + '</span>' +
    '<span class="pts">' + value + '</span></div>';
}

/* ---------------- input: mouse and keyboard ---------------- */

function selectCard(index) {
  if (!G || G.phase !== 'play' || G.turn !== 'you') return;
  if (index < 0 || index >= G.hands.you.length) return;
  G.selected = G.selected === index ? -1 : index;
  Sound.select();
  renderAll(G);
}

function playSelectedTo(laneIdx) {
  if (!G || G.phase !== 'play' || G.turn !== 'you' || G.selected < 0) return;
  var card = G.hands.you[G.selected];
  if (card) playCard('you', card.id, laneIdx);
}

function bestLaneFor(card) {
  var best = -1, bestScore = -Infinity;
  for (var i = 0; i < 3; i += 1) {
    if (G.lanes[i].you.length >= 4) continue;
    var s = CaptainAI.scorePlay(G, 'you', card, i, 0.8);
    if (s > bestScore) { bestScore = s; best = i; }
  }
  return best;
}

function wireInput() {
  document.getElementById('yourHand').addEventListener('click', function (ev) {
    var el = ev.target.closest('.card');
    if (!el) return;
    var idx = G.hands.you.findIndex(function (c) { return c.id === el.dataset.cardId; });
    if (idx !== -1) selectCard(idx);
  });
  document.getElementById('yourHand').addEventListener('dblclick', function (ev) {
    var el = ev.target.closest('.card');
    if (!el || G.phase !== 'play' || G.turn !== 'you') return;
    var card = G.hands.you.find(function (c) { return c.id === el.dataset.cardId; });
    if (!card || card.cost > G.ink.you) return;
    var lane = bestLaneFor(card);
    if (lane !== -1) playCard('you', card.id, lane);
  });
  document.getElementById('lanes').addEventListener('click', function (ev) {
    var el = ev.target.closest('.lane');
    if (!el) return;
    if (G.selected < 0) { showToast('Pick a card from your hand first.'); return; }
    playSelectedTo(parseInt(el.dataset.lane, 10));
  });
  document.getElementById('turnBanner').addEventListener('click', function (ev) {
    if (ev.target.id === 'btnPass') passTurn('you');
    if (ev.target.id === 'btnDiscard') {
      var card = G.selected >= 0 ? G.hands.you[G.selected]
        : G.hands.you.slice().sort(function (a, b) { return a.value - b.value; })[0];
      if (card) discardAndDraw('you', card.id);
    }
  });

  document.getElementById('modeRow').addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-mode]');
    if (!el) return;
    Sound.unlock(); Sound.click();
    var mode = el.dataset.mode;
    if (mode === 'ladder') newMatch('ladder', Math.min(ladderProgress, 4));
    else if (mode === 'endless') newMatch('endless', 0);
    else newMatch('quick', selectedCaptain);
  });
  document.getElementById('captainRow').addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-captain]');
    if (!el) return;
    selectedCaptain = parseInt(el.dataset.captain, 10);
    Sound.click();
    renderTitle(records, selectedCaptain, ladderProgress);
  });

  document.getElementById('btnHelp').addEventListener('click', function () { showOverlay('helpScreen'); });
  document.getElementById('btnCloseHelp').addEventListener('click', function () {
    showOverlay(G && G.phase === 'title' ? 'titleScreen' : null);
  });
  document.getElementById('btnSound').addEventListener('click', function () {
    Sound.toggle(); if (G) renderAll(G);
  });
  document.getElementById('btnPause').addEventListener('click', function () {
    if (G && G.phase === 'play') showOverlay('pauseScreen');
  });
  document.getElementById('btnResume').addEventListener('click', function () {
    showOverlay(null); maybeAiTurn();
  });
  document.getElementById('btnPauseTitle').addEventListener('click', goTitle);
  document.getElementById('btnQuit').addEventListener('click', goTitle);
  document.getElementById('btnEndTitle').addEventListener('click', goTitle);
  document.getElementById('btnNextRound').addEventListener('click', function () {
    Sound.click(); nextRound();
  });
  document.getElementById('btnRematch').addEventListener('click', function () {
    Sound.click();
    if (G.mode === 'ladder' && G.matchWon && G.ladderRung < 4) {
      newMatch('ladder', G.ladderRung + 1);
    } else if (G.mode === 'ladder') {
      newMatch('ladder', Math.min(ladderProgress, 4));
    } else {
      newMatch(G.mode, G.mode === 'endless' ? 0 : G.captainIdx);
    }
  });

  document.addEventListener('keydown', function (ev) {
    var key = ev.key.toLowerCase();
    if (key === 'm') { Sound.toggle(); if (G) renderAll(G); return; }
    if (key === 'h') {
      var help = document.getElementById('helpScreen');
      if (help.classList.contains('hidden')) showOverlay('helpScreen');
      else showOverlay(G && G.phase === 'title' ? 'titleScreen' : null);
      return;
    }
    if (key === 'escape') {
      showOverlay(G && G.phase === 'title' ? 'titleScreen' : null);
      return;
    }
    if (!G || G.phase !== 'play') {
      if (key === 'enter' && G && G.phase === 'roundEnd') nextRound();
      return;
    }
    if (key === 'p') { showOverlay('pauseScreen'); return; }
    if (G.turn !== 'you') return;
    if (key >= '1' && key <= '9') selectCard(parseInt(key, 10) - 1);
    else if (key === 'q') playSelectedTo(0);
    else if (key === 'w') playSelectedTo(1);
    else if (key === 'e') playSelectedTo(2);
    else if (key === 'arrowleft') {
      ev.preventDefault();
      selectCard(G.selected <= 0 ? G.hands.you.length - 1 : G.selected - 1);
    } else if (key === 'arrowright') {
      ev.preventDefault();
      selectCard(G.selected >= G.hands.you.length - 1 ? 0 : G.selected + 1);
    } else if (key === 'd') {
      var card = G.selected >= 0 ? G.hands.you[G.selected]
        : G.hands.you.slice().sort(function (a, b) { return a.value - b.value; })[0];
      if (card) discardAndDraw('you', card.id);
    } else if (key === ' ') {
      ev.preventDefault();
      passTurn('you');
    }
  });
}

function goTitle() {
  if (G) G.phase = 'title';
  renderTitle(records, selectedCaptain, ladderProgress);
  showOverlay('titleScreen');
}

/* ---------------- demo scenes (screenshot staging) ----------------
   ?scene=table1 | table2 | victory | defeat builds a real mid-match state
   through the same state and render path as live play, so screenshots are
   honest renders of the game. No scene parameter means the title screen. */

function demoCard(suit, value) { return makeCard(suit, value); }
function demoCharter(key) { return makeCharter(charterDef(key)); }

function stageTable(variant) {
  var captainIdx = variant === 2 ? 3 : 1;
  G = freshState('quick', captainIdx, 20261218 + variant);
  G.phase = 'play';
  G.turn = 'you';
  G.deck = shuffle(buildDeck(), G.rng);
  G.discard = G.deck.splice(0, variant === 2 ? 17 : 13);
  G.deck = G.deck.slice(0, variant === 2 ? 9 : 21);

  if (variant === 1) {
    G.round = 3; G.seals = { you: 1, opp: 1 }; G.points = { you: 14, opp: 12 };
    G.ink = { you: 5, opp: 4 }; G.streak = 2;
    G.turnsTaken = { you: 4, opp: 5 };
    G.stats = { lanesWon: 5, lanesLost: 4, combos: 4, charters: 2, bestStreak: 3, roundsWon: 1 };
    G.lanes = [
      { tide: 'anchor', mod: { you: 0, opp: 0 },
        opp: [demoCard('anchor', 12), demoCard('kelp', 9)],
        you: [demoCard('anchor', 10), demoCard('anchor', 7), demoCard('compass', 5)] },
      { tide: 'coral', mod: { you: 0, opp: 0 },
        opp: [demoCard('coral', 13), demoCard('coral', 8), demoCard('anchor', 4)],
        you: [demoCard('coral', 11), demoCard('kelp', 11)] },
      { tide: 'kelp', mod: { you: 0, opp: 0 },
        opp: [demoCard('kelp', 6), demoCard('compass', 12)],
        you: [demoCharter('ballast'), demoCard('kelp', 8), demoCard('kelp', 3)] }
    ];
    G.hands.you = [
      demoCard('coral', 14), demoCard('compass', 9), demoCard('anchor', 13),
      demoCharter('fairwind'), demoCard('kelp', 10), demoCard('coral', 7),
      demoCard('anchor', 5)
    ];
    G.hands.opp = G.deck.splice(0, 6);
    G.selected = 0;
    G.lastPlayedId = G.lanes[1].opp[0].id;
    addLog('⚑ <b>Sable Vane</b>, Smuggler-Queen, takes the far side of the table.', 'big');
    addLog('— Round 3 dealt. Tides: North favours <b style="color:#3d7dc4">Anchors</b>, ' +
      'Widow’s favours <b style="color:#d94f4f">Coral</b>, South favours ' +
      '<b style="color:#2e9e6b">Kelp</b>. Sable Vane leads.', 'sys');
    addLog('<span class="who-you">You</span> play <b style="color:#2e9e6b">Eight of Kelp (8)</b> to the South Reach. <span style="color:#7fd4ff">(+3 tide)</span>');
    addLog('<span class="who-opp">Sable Vane</span> play <b style="color:#d99a1f">Warden of Compasses (12)</b> to the South Reach.');
    addLog('<span class="who-you">You</span> play <b style="color:#3d7dc4">Ballast Stone (6)</b> to the South Reach.');
    addLog('Ballast Stone counts +4 extra power in its channel.');
    addLog('<span class="who-opp">Sable Vane</span> play <b style="color:#d94f4f">Commodore of Coral (13)</b> to Widow’s Cut. <span style="color:#7fd4ff">(+3 tide)</span>');
    addLog('<span class="who-you">You</span> play <b style="color:#d94f4f">Herald of Coral (11)</b> to Widow’s Cut — a pair with the Herald of Kelp (+4).');
    addLog('Win 2 channels this round to take your second seal.', 'sys');
  } else {
    G.round = 5; G.seals = { you: 2, opp: 2 }; G.points = { you: 27, opp: 25 };
    G.ink = { you: 7, opp: 6 }; G.streak = 4;
    G.turnsTaken = { you: 6, opp: 6 };
    G.stats = { lanesWon: 9, lanesLost: 6, combos: 8, charters: 4, bestStreak: 4, roundsWon: 2 };
    G.lanes = [
      { tide: 'compass', mod: { you: 0, opp: -5 },
        opp: [demoCard('compass', 14), demoCard('anchor', 9), demoCard('kelp', 4)],
        you: [demoCharter('undertow'), demoCard('compass', 11), demoCard('compass', 8)] },
      { tide: 'anchor', mod: { you: 0, opp: 0 },
        opp: [demoCard('anchor', 13), demoCard('anchor', 10), demoCard('coral', 6)],
        you: [demoCard('anchor', 12), demoCard('kelp', 12), demoCard('coral', 12)] },
      { tide: 'coral', mod: { you: 0, opp: 0 },
        opp: [demoCard('coral', 9), demoCard('coral', 10), demoCharter('fogbank')],
        you: [demoCard('coral', 13), demoCard('compass', 7), demoCard('kelp', 7), demoCard('anchor', 2)] }
    ];
    G.hands.you = [
      demoCharter('writ'), demoCharter('kraken'), demoCard('kelp', 14),
      demoCard('compass', 6), demoCard('anchor', 8), demoCard('coral', 5)
    ];
    G.hands.opp = G.deck.splice(0, 5);
    G.selected = 0;
    G.lastPlayedId = G.lanes[2].opp[2].id;
    addLog('⚑ Final round. Seals level at two apiece — winner takes the harbor.', 'big');
    addLog('<span class="who-you">You</span> play <b style="color:#2e9e6b">Undertow (7)</b> to the North Channel.');
    addLog('An undertow drags at the enemy in the North Channel (−5 power).');
    addLog('<span class="who-opp">Ysolde Renn</span> play <b style="color:#d99a1f">Sovereign of Compasses (14)</b> to the North Channel. <span style="color:#7fd4ff">(+3 tide)</span>');
    addLog('<span class="who-you">You</span> complete <b>three Wardens</b> in Widow’s Cut (+9).');
    addLog('<span class="who-opp">Ysolde Renn</span> play <b style="color:#3d7dc4">Fogbank (4)</b> to the South Reach.');
    addLog('Fog rolls over the South Reach: your cards there count −2 each.');
    addLog('Fair wind! Your streak of 4 pays +1 bonus point per channel won.', 'sys');
  }
  showOverlay(null);
  renderAll(G);
}

function stageEnd(won) {
  stageTable(1);
  G.round = 4;
  G.seals = won ? { you: 3, opp: 1 } : { you: 1, opp: 3 };
  G.points = won ? { you: 23, opp: 15 } : { you: 14, opp: 24 };
  G.stats = { lanesWon: won ? 8 : 4, lanesLost: won ? 3 : 8, combos: 6, charters: 3, bestStreak: 4, roundsWon: won ? 3 : 1 };
  G.phase = 'matchEnd';
  G.matchWon = won;
  renderAll(G);
  /* Fill the end panel without touching saved records. */
  document.getElementById('endKicker').textContent = won ? 'VICTORY' : 'DEFEAT';
  document.getElementById('endMark').innerHTML = BRAND_MARK;
  document.getElementById('endTitle').textContent = won ? 'Harbor secured' : 'The tide takes the harbor';
  document.getElementById('endText').textContent = won
    ? 'Three seals to one — Sable Vane strikes her banner and yields the channels to you. ' +
      'The guild bells ring from the North Channel to the South Reach.'
    : 'Sable Vane takes the third seal, three to one. The channels close, the fog comes in, ' +
      'and the harbor keeps its secrets another night.';
  document.getElementById('endStars').innerHTML = won
    ? '★★<span class="star-off">★</span>' : '<span class="star-off">★★★</span>';
  document.getElementById('endBreakdown').innerHTML =
    breakRow('Final seals', G.seals.you + ' — ' + G.seals.opp) +
    breakRow('Match points', G.points.you + ' — ' + G.points.opp) +
    breakRow('Rounds played', G.round) +
    breakRow('Channels won', G.stats.lanesWon + ' won · ' + G.stats.lanesLost + ' lost') +
    breakRow('Combos landed', G.stats.combos) +
    breakRow('Charters played', G.stats.charters) +
    breakRow('Best fair-wind streak', G.stats.bestStreak);
  document.getElementById('btnRematch').textContent = 'Sail again';
  showOverlay('endScreen');
}

/* ---------------- boot ---------------- */

function fitStage() {
  var scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  document.getElementById('stage').style.transform = 'scale(' + scale + ')';
}

function boot() {
  wireInput();
  fitStage();
  window.addEventListener('resize', fitStage);
  var scene = new URLSearchParams(window.location.search).get('scene');
  if (scene === 'table1') { stageTable(1); return; }
  if (scene === 'table2') { stageTable(2); return; }
  if (scene === 'victory') { stageEnd(true); return; }
  if (scene === 'defeat') { stageEnd(false); return; }
  /* Title screen over a quiet, freshly dealt table. */
  G = freshState('quick', selectedCaptain, 20261218);
  G.phase = 'title';
  G.deck = shuffle(buildDeck(), G.rng);
  G.hands.you = G.deck.splice(0, 7);
  G.hands.opp = G.deck.splice(0, 7);
  G.lanes[0].tide = 'anchor'; G.lanes[1].tide = 'coral'; G.lanes[2].tide = 'kelp';
  renderAll(G);
  renderTitle(records, selectedCaptain, ladderProgress);
  showOverlay('titleScreen');
}

document.addEventListener('DOMContentLoaded', boot);
