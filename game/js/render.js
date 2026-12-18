/* Brine & Banner — rendering. Builds every visible surface from game state:
   card faces (parchment, guild colours, readable values and ink costs),
   the three channels, player bars, harbor ledger, streak meter, captain's
   log, piles, title screen and the round/match panels. Input is wired by
   delegation in game.js; this file only draws. */
'use strict';

var BRAND_MARK =
  '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="none" stroke="#e3b34c" stroke-width="2.4"/>' +
  '<g fill="none" stroke="#e3b34c" stroke-width="3" stroke-linecap="round">' +
  '<circle cx="24" cy="13" r="3.4"/><path d="M24 16.5 V37"/><path d="M15 21.5 H33"/>' +
  '<path d="M12.5 29 C12.5 35.5 17.5 38.5 24 38.5 C30.5 38.5 35.5 35.5 35.5 29"/></g></svg>';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function crownSvg(color) {
  return '<svg viewBox="0 0 48 20" style="width:62%;margin:0 auto -6px;display:block">' +
    '<path d="M4 17 L7 5 L16 12 L24 3 L32 12 L41 5 L44 17 Z" fill="' + color + '"/>' +
    '<rect x="4" y="17" width="40" height="2.6" fill="' + color + '"/></svg>';
}

/* One card face. opts: {keyHint, tideMatch, selected, unaffordable, cls, style} */
function cardHtml(card, opts) {
  opts = opts || {};
  var suit = SUITS[card.suit];
  var classes = 'card suit-' + card.suit + (card.charter ? ' charter' : '');
  if (opts.selected) classes += ' selected';
  if (opts.unaffordable) classes += ' unaffordable';
  if (opts.tideMatch) classes += ' tide-match';
  if (opts.cls) classes += ' ' + opts.cls;
  var art = (card.value >= 11 && !card.charter ? crownSvg(suit.color) : '') + suit.icon;
  var sub = card.charter ? 'Charter · ' + suit.guild : suit.guild;
  var html = '<div class="' + classes + '" data-card-id="' + card.id + '"' +
    (opts.style ? ' style="' + opts.style + '"' : '') +
    ' title="' + esc(card.name + (card.charter ? ' — ' + card.text : ' · ' + suit.motto)) + '">';
  html += '<div class="corner"><span class="val">' + card.value + '</span>' +
    '<span class="suit-ico">' + suit.icon + '</span></div>';
  html += '<div class="cost' + (card.cost === 0 ? ' free' : '') + '" title="Ink cost">' + card.cost + '</div>';
  html += '<div class="art">' + art + '</div>';
  if (card.charter) html += '<div class="power-text">' + esc(card.text) + '</div>';
  html += '<div class="cname">' + esc(card.name) + '</div>';
  html += '<div class="csub">' + esc(sub) + '</div>';
  html += '<div class="corner br"><span class="val">' + card.value + '</span>' +
    '<span class="suit-ico">' + suit.icon + '</span></div>';
  if (opts.tideMatch) html += '<div class="tide-tag">+3 TIDE</div>';
  if (opts.keyHint) html += '<div class="key-hint">' + opts.keyHint + '</div>';
  html += '</div>';
  return html;
}

function cardBackHtml(style, cls) {
  return '<div class="card back' + (cls ? ' ' + cls : '') + '"' +
    (style ? ' style="' + style + '"' : '') + '>' +
    '<div class="back-mark">' + BRAND_MARK + '</div></div>';
}

function sealsHtml(n, total) {
  var out = '';
  for (var i = 0; i < total; i += 1) {
    out += '<span class="' + (i < n ? 'seal' : 'seal-off') + '">⬢</span>';
  }
  return out;
}

function inkPipsHtml(ink) {
  var out = '<span class="ink-pips" title="Ink — pays for face cards and Charters">INK ';
  for (var i = 0; i < 8; i += 1) out += '<span class="pip' + (i < ink ? ' full' : '') + '"></span>';
  out += ' <b style="color:var(--parchment)">' + ink + '</b></span>';
  return out;
}

function portraitHtml(captain) {
  return '<div class="portrait" style="background:linear-gradient(145deg,' + captain.color +
    ',#7d94a8)">' + captain.initials + '</div>';
}

/* ---------------- table surfaces ---------------- */

function renderMatchHud(G) {
  var modeName = G.mode === 'quick' ? 'Quick Duel' :
    G.mode === 'ladder' ? 'Harbor Ladder · Rung ' + (G.ladderRung + 1) + ' of 5' : 'Endless Tide';
  var right = G.mode === 'endless'
    ? '<div class="hud-item"><div class="hud-label">Hull</div><div class="hud-value">' + G.hull + ' / 24</div></div>'
    : '<div class="hud-item"><div class="hud-label">Seals — first to 3</div><div class="hud-value">' +
      sealsHtml(G.seals.you, 3) + ' <span style="color:var(--foam-dim);font-size:14px">vs</span> ' +
      sealsHtml(G.seals.opp, 3) + '</div></div>';
  document.getElementById('matchHud').innerHTML =
    '<div class="hud-item"><div class="hud-label">' + modeName + '</div>' +
    '<div class="hud-value">Round ' + G.round + '</div></div>' +
    '<div class="hud-item"><div class="hud-label">Turn</div><div class="hud-value">' +
    (Math.min(G.turnsTaken.you, G.turnsTaken.opp) + 1) + ' of 8</div></div>' + right +
    '<div class="hud-item"><div class="hud-label">Match points</div><div class="hud-value">' +
    '<span style="color:var(--gold)">' + G.points.you + '</span>' +
    '<span style="color:var(--foam-dim)"> — </span>' +
    '<span style="color:#f0a08e">' + G.points.opp + '</span></div></div>';
}

function renderPlayerBars(G) {
  var cap = G.captain;
  document.getElementById('oppBar').innerHTML =
    '<div class="turn-dot' + (G.turn === 'opp' && G.phase === 'play' ? ' active' : '') + '"></div>' +
    portraitHtml(cap) +
    '<div><div class="player-name">' + esc(cap.name) + '</div>' +
    '<div class="player-title">' + esc(cap.title) + ' · ' + '★'.repeat(cap.diff) + '☆'.repeat(5 - cap.diff) + '</div></div>' +
    '<div class="bar-spacer"></div>' +
    '<span class="bar-stat">Seals <b>' + G.seals.opp + '</b></span>' +
    '<span class="bar-stat">Points <b>' + G.points.opp + '</b></span>' +
    inkPipsHtml(G.ink.opp);
  document.getElementById('yourBar').innerHTML =
    '<div class="turn-dot' + (G.turn === 'you' && G.phase === 'play' ? ' active' : '') + '"></div>' +
    '<div class="portrait" style="background:linear-gradient(145deg,#f2cd72,#c98f2e)">YOU</div>' +
    '<div><div class="player-name">You</div>' +
    '<div class="player-title">Challenger of the Harbor</div></div>' +
    '<div class="bar-spacer"></div>' +
    '<span class="bar-stat">Seals <b>' + G.seals.you + '</b></span>' +
    '<span class="bar-stat">Points <b>' + G.points.you + '</b></span>' +
    inkPipsHtml(G.ink.you);
}

function fanStyle(i, n, spread, lift, flip) {
  var mid = (n - 1) / 2;
  var rot = (i - mid) * spread * (flip ? -1 : 1);
  var dy = Math.abs(i - mid) * lift;
  return 'transform:rotate(' + rot.toFixed(1) + 'deg) translateY(' + dy.toFixed(0) + 'px);z-index:' + (10 + i);
}

function renderHands(G) {
  var opp = G.hands.opp;
  document.getElementById('oppHand').innerHTML = opp.length
    ? opp.map(function (c, i) {
        return cardBackHtml(fanStyle(i, opp.length, 3.2, 2.4, true),
          G.justDealt ? 'dealt' : '');
      }).join('')
    : '<div class="hand-empty">' + esc(G.captain.name) + ' holds no cards</div>';

  var hand = G.hands.you;
  document.getElementById('yourHand').innerHTML = hand.length
    ? hand.map(function (c, i) {
        return cardHtml(c, {
          keyHint: i < 9 ? String(i + 1) : '',
          selected: G.selected === i,
          unaffordable: c.cost > G.ink.you,
          cls: G.justDealt ? 'dealt' : '',
          style: fanStyle(i, hand.length, 3.4, 3.2, false)
        });
      }).join('')
    : '<div class="hand-empty">Your hand is empty — the round is nearly scored</div>';
}

function comboTagsHtml(power, side) {
  if (!power.combos.length) return '<span class="combo-tag none">no combo yet</span>';
  return power.combos.map(function (c) {
    return '<span class="combo-tag' + (side === 'opp' ? ' opp-tag' : '') + '">' +
      esc(c.label) + ' +' + c.pts + '</span>';
  }).join('');
}

function powerDetail(power) {
  var bits = [];
  if (power.tideBonus) bits.push('+' + power.tideBonus + ' tide');
  if (power.comboPts) bits.push('+' + power.comboPts + ' combo');
  if (power.fogPenalty) bits.push('−' + power.fogPenalty + ' fog');
  if (power.mod) bits.push((power.mod > 0 ? '+' : '−') + Math.abs(power.mod) + ' charter');
  return bits.join(' · ') || '&nbsp;';
}

function renderLanes(G) {
  var html = G.lanes.map(function (lane, idx) {
    var def = LANES[idx];
    var tide = SUITS[lane.tide];
    var youP = laneSidePower(G, idx, 'you');
    var oppP = laneSidePower(G, idx, 'opp');
    var playable = G.phase === 'play' && G.turn === 'you' && G.selected >= 0 &&
      G.hands.you[G.selected] && G.hands.you[G.selected].cost <= G.ink.you &&
      lane.you.length < 4;
    var stateCls = '';
    if (lane.you.length || lane.opp.length) {
      if (youP.total > oppP.total) stateCls = ' won-you';
      else if (oppP.total > youP.total) stateCls = ' won-opp';
    }
    function row(cards, side) {
      if (!cards.length) {
        return '<div class="lane-empty">' +
          (side === 'you' ? 'your cards land here' : esc(G.captain.name.split(' ')[0]) + ' has played nothing here') +
          '</div>';
      }
      return cards.map(function (c) {
        return cardHtml(c, {
          tideMatch: c.suit === lane.tide,
          cls: (G.lastPlayedId === c.id ? 'flipped' : '') +
               (G.justStolenId === c.id ? ' just-stolen' : '')
        });
      }).join('');
    }
    var margin = Math.abs(youP.total - oppP.total);
    var marginText = margin === 0 ? 'level' :
      (youP.total > oppP.total ? 'you +' + margin : 'foe +' + margin);
    return '<div class="lane' + stateCls + (playable ? ' playable' : '') + '" data-lane="' + idx + '">' +
      '<div class="lane-head"><span class="lane-name">' + def.name + '</span>' +
      '<span class="lane-key">' + def.keyHint + '</span>' +
      '<span class="tide-chip" style="color:' + tide.color + ';border-color:' + tide.color + '">' +
      tide.icon + '<span class="tide-word">Tide</span> ' + tide.name + ' +3</span></div>' +
      '<div class="lane-cards">' + row(lane.opp, 'opp') + '</div>' +
      '<div class="lane-mid">' +
        '<div class="power' + (oppP.total > youP.total ? ' leading' : '') + '">' +
          '<div class="p-label">' + esc(G.captain.name.split(' ')[0]) + '</div>' +
          '<div class="p-num">' + oppP.total + '</div><div class="p-mod">' + powerDetail(oppP) + '</div></div>' +
        '<div class="vs-badge">vs<span class="margin">' + marginText + '</span></div>' +
        '<div class="power' + (youP.total > oppP.total ? ' leading' : '') + '">' +
          '<div class="p-label">You</div>' +
          '<div class="p-num">' + youP.total + '</div><div class="p-mod">' + powerDetail(youP) + '</div></div>' +
      '</div>' +
      '<div class="lane-cards">' + row(lane.you, 'you') + '</div>' +
      '<div class="combo-tags">' + comboTagsHtml(youP, 'you') + comboTagsHtml(oppP, 'opp') + '</div>' +
      '</div>';
  }).join('');
  document.getElementById('lanes').innerHTML = html;
}

function renderBanner(G) {
  var el = document.getElementById('turnBanner');
  if (G.phase !== 'play') { el.innerHTML = ''; return; }
  if (G.turn === 'opp') {
    el.innerHTML = '<span>' + esc(G.captain.name) + ' studies the channels…</span>' +
      '<span class="banner-sub">' + esc(G.captain.taunt) + '</span>';
    return;
  }
  var sel = G.selected >= 0 ? G.hands.you[G.selected] : null;
  var prompt = sel
    ? 'Play <span class="banner-strong">' + esc(sel.name) + '</span> — click a channel or press Q / W / E'
    : '<span class="banner-strong">Your move</span> — pick a card (click or 1–9), then a channel';
  el.innerHTML = '<span>' + prompt + '</span>' +
    '<button class="pass-btn" id="btnDiscard">Discard &amp; draw (D)</button>' +
    '<button class="pass-btn" id="btnPass">Pass · +2 ink (Space)</button>';
}

function renderSide(G) {
  var projYou = 0, projOpp = 0;
  for (var i = 0; i < 3; i += 1) {
    var y = laneSidePower(G, i, 'you').total;
    var o = laneSidePower(G, i, 'opp').total;
    if (y > o) projYou += 1; else if (o > y) projOpp += 1;
  }
  document.getElementById('ledger').innerHTML =
    '<div class="ledger-row"><span>Channels held now</span><span>' +
      '<b class="you-num">' + projYou + '</b> — <b class="opp-num">' + projOpp + '</b></span></div>' +
    '<div class="ledger-row"><span>Match points</span><span>' +
      '<b class="you-num">' + G.points.you + '</b> — <b class="opp-num">' + G.points.opp + '</b></span></div>' +
    '<div class="ledger-row"><span>Harbor seals</span><span>' +
      '<b class="you-num">' + G.seals.you + '</b> — <b class="opp-num">' + G.seals.opp + '</b></span></div>' +
    '<div class="ledger-sep"></div>' +
    '<div class="ledger-row"><span>Channels won (match)</span><b>' + G.stats.lanesWon + '</b></div>' +
    '<div class="ledger-row"><span>Combos landed</span><b>' + G.stats.combos + '</b></div>' +
    '<div class="ledger-row"><span>Charters played</span><b>' + G.stats.charters + '</b></div>' +
    '<div class="ledger-row"><span>Best streak</span><b>' + G.stats.bestStreak + '</b></div>' +
    (G.mode === 'endless'
      ? '<div class="ledger-row"><span>Hull integrity</span><b>' + G.hull + ' / 24</b></div>' : '') +
    (G.mode === 'ladder'
      ? '<div class="ledger-row"><span>Ladder rung</span><b>' + (G.ladderRung + 1) + ' / 5</b></div>' : '');

  var flames = '';
  for (var f = 0; f < 5; f += 1) {
    flames += '<span class="streak-flame' + (f < Math.min(G.streak, 5) ? ' lit' : '') + '">✦</span>';
  }
  document.getElementById('streakMeter').innerHTML = flames +
    '<span class="streak-note">' + (G.streak >= 3
      ? '<b>Fair wind!</b> Channel wins pay +1 bonus point.'
      : 'Win <b>' + Math.max(0, 3 - G.streak) + '</b> more channel' +
        (3 - G.streak === 1 ? '' : 's') + ' in a row for +1 bonus point each.') + '</span>';

  var top = G.discard[G.discard.length - 1];
  document.getElementById('piles').innerHTML =
    '<div class="pile"><div class="pile-card">' + cardBackHtml() + '</div>' +
      '<div class="pile-count">' + G.deck.length + '</div><div class="pile-label">Deck</div></div>' +
    '<div class="pile"><div class="pile-top">' +
      (top ? cardHtml(top) : cardBackHtml('opacity:.35')) + '</div>' +
      '<div class="pile-count">' + G.discard.length + '</div><div class="pile-label">Discard</div></div>' +
    '<div class="pile"><div class="pile-card" style="display:flex;align-items:center;justify-content:center;' +
      'font-family:var(--serif);font-size:24px;color:var(--gold)">' + (8 - Math.max(G.turnsTaken.you, G.turnsTaken.opp)) + '</div>' +
      '<div class="pile-label">Turns left</div></div>';

  var logEl = document.getElementById('log');
  logEl.innerHTML = G.log.slice(-42).map(function (entry) {
    return '<div class="log-entry ' + (entry.cls || '') + '">' + entry.html + '</div>';
  }).join('');
  logEl.scrollTop = logEl.scrollHeight;

  document.getElementById('hintRight').textContent =
    G.mode === 'ladder' ? 'Ladder: beat ' + G.captain.name + ' to climb' :
    G.mode === 'endless' ? 'Endless Tide · round ' + G.round : 'First to 3 seals takes the harbor';
}

function renderAll(G) {
  renderMatchHud(G);
  renderPlayerBars(G);
  renderHands(G);
  renderLanes(G);
  renderBanner(G);
  renderSide(G);
  var soundBtn = document.getElementById('btnSound');
  soundBtn.textContent = Sound.isMuted() ? '♪ Muted' : '♪ Sound';
  soundBtn.classList.toggle('off', Sound.isMuted());
}

/* ---------------- title screen ---------------- */

function renderTitle(records, selectedCaptain, ladderProgress) {
  document.getElementById('brandMark').innerHTML = BRAND_MARK;
  document.getElementById('titleMark').innerHTML = BRAND_MARK;

  var showcase = [
    makeCard('anchor', 11), makeCharter(CHARTERS[4]), makeCard('compass', 13),
    makeCard('coral', 14), makeCharter(CHARTERS[5]), makeCard('kelp', 12),
    makeCharter(CHARTERS[7])
  ];
  document.getElementById('titleFan').innerHTML = showcase.map(function (c, i) {
    return cardHtml(c, { style: fanStyle(i, showcase.length, 5, 4, false) });
  }).join('');

  document.getElementById('modeRow').innerHTML = MODES.map(function (m) {
    return '<button class="mode-card" data-mode="' + m.key + '">' +
      '<div class="mode-tag">' + m.tag + '</div>' +
      '<div class="mode-name">' + m.name + '</div>' +
      '<div class="mode-desc">' + m.desc + '</div></button>';
  }).join('');

  document.getElementById('captainRow').innerHTML = CAPTAINS.map(function (cap, i) {
    var beaten = ladderProgress > i;
    return '<button class="captain-card' + (i === selectedCaptain ? ' selected' : '') +
      '" data-captain="' + i + '">' + portraitHtml(cap) +
      '<div class="cap-name">' + esc(cap.name) + (beaten ? ' ✓' : '') + '</div>' +
      '<div class="cap-title">' + esc(cap.title) + '</div>' +
      '<div class="cap-diff">' + '★'.repeat(cap.diff) + '☆'.repeat(5 - cap.diff) + '</div>' +
      '<div class="cap-style">' + esc(cap.style) + '</div></button>';
  }).join('');

  document.getElementById('titleRecords').innerHTML =
    'Matches won <b>' + records.wins + '</b> · Ladder best <b>' +
    (records.ladderBest >= 5 ? 'Harbor Master' : 'rung ' + records.ladderBest + ' / 5') +
    '</b> · Endless best <b>' + records.endlessBest + ' rounds</b> · Best streak <b>' +
    records.bestStreak + '</b>';

  document.getElementById('helpCharters').innerHTML = CHARTERS.map(function (c) {
    return '<div class="charter-line"><b>' + esc(c.name) + '</b> ' +
      '<span class="ch-cost">◆' + c.cost + ' ink · power ' + c.value + '</span> — ' +
      esc(c.text) + '</div>';
  }).join('');
}

/* ---------------- panels, toast, floats ---------------- */

function showOverlay(id) {
  ['titleScreen', 'helpScreen', 'pauseScreen', 'roundScreen', 'endScreen'].forEach(function (o) {
    document.getElementById(o).classList.toggle('hidden', o !== id);
  });
  if (!id) {
    ['titleScreen', 'helpScreen', 'pauseScreen', 'roundScreen', 'endScreen'].forEach(function (o) {
      document.getElementById(o).classList.add('hidden');
    });
  }
}

var toastTimer = null;
function showToast(text, ms) {
  var el = document.getElementById('toast');
  el.textContent = text;
  el.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.classList.add('hidden'); }, ms || 2200);
}

function floatText(text, laneIdx, bad) {
  var layer = document.getElementById('floatLayer');
  var laneEl = document.querySelectorAll('.lane')[laneIdx];
  var x = 420 + laneIdx * 330, y = 300;
  if (laneEl) {
    var stage = document.getElementById('stage').getBoundingClientRect();
    var r = laneEl.getBoundingClientRect();
    var scale = stage.width / 1280;
    x = (r.left - stage.left) / scale + r.width / scale / 2 - 30;
    y = (r.top - stage.top) / scale + 120;
  }
  var el = document.createElement('div');
  el.className = 'float-pts' + (bad ? ' bad' : '');
  el.textContent = text;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  layer.appendChild(el);
  setTimeout(function () { el.remove(); }, 1600);
}
