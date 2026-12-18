/* Brine & Banner — harbor captain AI.
   Every captain reads the same three channels; what changes with skill is
   how much noise creeps into the choice, whether Charters are timed or
   squandered, and whether a narrow enemy lead gets answered (denial) or
   ignored. Uses the pure power helpers from game.js at call time. */
'use strict';

var CaptainAI = (function () {

  /* Rough ink-value of each Charter beyond its printed power, so captains
     do not throw a Mutiny into an empty channel. */
  var CHARTER_VALUE = {
    ballast: 4, fairwind: 5, secondbell: 5, fogbank: 4,
    mutiny: 7, kraken: 8, undertow: 5, writ: 6
  };

  function affordable(G, side) {
    return G.hands[side].filter(function (c) { return c.cost <= G.ink[side]; });
  }

  function openLanes(G, side) {
    var open = [];
    for (var i = 0; i < 3; i += 1) {
      if (G.lanes[i][side].length < 4) open.push(i);
    }
    return open;
  }

  /* Score one candidate play from `side`'s point of view. */
  function scorePlay(G, side, card, laneIdx, skill) {
    var foe = side === 'you' ? 'opp' : 'you';
    var lane = G.lanes[laneIdx];
    var myBefore = laneSidePower(G, laneIdx, side).total;
    var foeBefore = laneSidePower(G, laneIdx, foe).total;

    /* Simulate the card landing (Charter side-effects approximated). */
    var simCards = lane[side].concat([card]);
    var fogOnMe = lane[foe].filter(function (c) { return c.charter === 'fogbank'; }).length;
    var myAfter = powerOfCards(simCards, lane.tide, fogOnMe, lane.mod[side]).total;
    var foeAfter = foeBefore;
    if (card.charter === 'fogbank') foeAfter -= 2 * lane[foe].length;
    if (card.charter === 'undertow') foeAfter -= 5;
    if (card.charter === 'mutiny' && lane[foe].length) {
      var weakest = Math.min.apply(null, lane[foe].map(function (c) { return c.value; }));
      foeAfter -= weakest; myAfter += weakest;
    }
    if (card.charter === 'kraken' && lane[foe].length) {
      foeAfter -= Math.max.apply(null, lane[foe].map(function (c) { return c.value; }));
    }

    var score = (myAfter - myBefore) * 1.0 + (foeBefore - foeAfter) * 0.9;

    /* Flipping a channel is worth far more than padding a won one. */
    var wasWinning = myBefore > foeBefore;
    var nowWinning = myAfter > foeAfter;
    if (!wasWinning && nowWinning) score += 13;
    if (wasWinning && nowWinning) score -= Math.min(6, (myBefore - foeBefore) * 0.35);
    /* Denial: answering a narrow enemy lead before it hardens. */
    if (foeBefore > myBefore && foeBefore - myBefore <= 7 && nowWinning) score += 5 * skill;
    /* Do not waste a Charter where it does nothing. */
    if (card.charter) {
      score += (CHARTER_VALUE[card.charter] || 3) * (0.4 + skill * 0.6);
      if ((card.charter === 'mutiny' || card.charter === 'kraken') && !lane[foe].length) score -= 16;
      if (card.charter === 'fogbank' && lane[foe].length < 2) score -= 6;
      if (card.charter === 'writ' && lane[side].length < 2) score -= 7;
    }
    /* Skilled captains hold Sovereigns and Commodores for late turns. */
    var turnsLeft = 8 - G.turnsTaken[side];
    if (card.value >= 13 && turnsLeft > 3) score -= (card.value - 11) * 1.6 * skill;
    /* Tide synergy is already in the power delta; small nudge to seek it. */
    if (card.suit === lane.tide) score += 1.2;
    /* Ink thrift: spending the last ink early is rarely wise. */
    if (card.cost > 0 && G.ink[side] - card.cost === 0 && turnsLeft > 4) score -= 2.5 * skill;
    return score;
  }

  /* Choose a move for `side`: {type:'play', card, lane} |
     {type:'discard', card} | {type:'pass'}. */
  function chooseMove(G, side, rng) {
    var skill = G.captain.skill;
    var hand = G.hands[side];
    var canPlay = affordable(G, side);
    var lanes = openLanes(G, side);

    if (!hand.length) return { type: 'pass' };
    if (!canPlay.length || !lanes.length) {
      /* Nothing playable: cycle the weakest card, or bank ink if rich. */
      if (G.deck.length && hand.length > 2) {
        var weakest = hand.slice().sort(function (a, b) { return a.value - b.value; })[0];
        return { type: 'discard', card: weakest };
      }
      return { type: 'pass' };
    }

    /* Careless captains sometimes just throw a card at the harbor. */
    if (rng() < (1 - skill) * 0.5) {
      return {
        type: 'play',
        card: canPlay[Math.floor(rng() * canPlay.length)],
        lane: lanes[Math.floor(rng() * lanes.length)]
      };
    }

    var best = null;
    canPlay.forEach(function (card) {
      lanes.forEach(function (laneIdx) {
        var s = scorePlay(G, side, card, laneIdx, skill);
        s += (rng() - 0.5) * 2 * (1 - skill) * 9; /* judgement noise */
        if (!best || s > best.score) best = { score: s, card: card, lane: laneIdx };
      });
    });

    /* Passing to bank ink beats a feeble play when holding expensive cards. */
    var holdingPricey = hand.some(function (c) { return c.cost > G.ink[side]; });
    if (best.score < 3.5 && holdingPricey && G.turnsTaken[side] < 6 && rng() < skill) {
      return { type: 'pass' };
    }
    return { type: 'play', card: best.card, lane: best.lane };
  }

  return { chooseMove: chooseMove, scorePlay: scorePlay };
})();
