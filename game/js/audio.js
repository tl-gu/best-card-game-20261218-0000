/* Brine & Banner — generated sound. Every effect is synthesized with
   WebAudio oscillators and filtered noise; there are no audio files.
   A soft harbor bell, card snaps, coin-like ink chimes and win/loss
   flourishes. Mutable with M or the Sound button. */
'use strict';

var Sound = (function () {
  var ctx = null;
  var muted = false;
  try { muted = localStorage.getItem('brine-banner-muted') === '1'; } catch (e) { muted = false; }

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function tone(freq, start, dur, type, gain, slideTo) {
    var ac = ensure(); if (!ac || muted) return;
    var t = ac.currentTime + start;
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.12, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(ac.destination);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  function noiseBurst(start, dur, gain, filterFreq) {
    var ac = ensure(); if (!ac || muted) return;
    var t = ac.currentTime + start;
    var len = Math.max(1, Math.floor(ac.sampleRate * dur));
    var buffer = ac.createBuffer(1, len, ac.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ac.createBufferSource(); src.buffer = buffer;
    var filter = ac.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = filterFreq || 1800; filter.Q.value = 0.9;
    var g = ac.createGain(); g.gain.value = gain || 0.16;
    src.connect(filter); filter.connect(g); g.connect(ac.destination);
    src.start(t);
  }

  /* Harbor bell: a struck partial stack with a long decay. */
  function bell(base, start, gain) {
    tone(base, start, 1.4, 'sine', gain);
    tone(base * 2.02, start, 0.9, 'sine', gain * 0.55);
    tone(base * 2.94, start, 0.55, 'sine', gain * 0.3);
    tone(base * 4.2, start, 0.3, 'sine', gain * 0.16);
  }

  return {
    isMuted: function () { return muted; },
    toggle: function () {
      muted = !muted;
      try { localStorage.setItem('brine-banner-muted', muted ? '1' : '0'); } catch (e) { /* private mode */ }
      if (!muted) this.click();
      return muted;
    },
    unlock: function () { ensure(); },
    click: function () { tone(660, 0, 0.07, 'triangle', 0.06); },
    select: function () { noiseBurst(0, 0.05, 0.05, 2600); tone(520, 0, 0.06, 'triangle', 0.045); },
    deal: function () { noiseBurst(0, 0.09, 0.1, 1400); noiseBurst(0.07, 0.09, 0.08, 1700); },
    play: function () {
      noiseBurst(0, 0.1, 0.16, 1200);
      tone(196, 0.02, 0.16, 'triangle', 0.1, 147);
    },
    charter: function () {
      bell(587, 0, 0.1); tone(880, 0.09, 0.5, 'sine', 0.07);
      noiseBurst(0, 0.22, 0.05, 3200);
    },
    steal: function () { tone(740, 0, 0.22, 'sawtooth', 0.045, 370); noiseBurst(0.05, 0.12, 0.09, 900); },
    destroy: function () { noiseBurst(0, 0.3, 0.2, 420); tone(98, 0, 0.4, 'sine', 0.16, 49); },
    ink: function () { tone(1245, 0, 0.12, 'sine', 0.06); tone(1865, 0.05, 0.16, 'sine', 0.05); },
    error: function () { tone(160, 0, 0.16, 'square', 0.045); tone(128, 0.1, 0.2, 'square', 0.045); },
    laneWin: function () { bell(784, 0, 0.09); tone(1047, 0.12, 0.5, 'sine', 0.07); },
    laneLose: function () { bell(392, 0, 0.08); tone(330, 0.14, 0.5, 'sine', 0.06); },
    roundWin: function () {
      bell(523, 0, 0.1); bell(659, 0.16, 0.1); bell(784, 0.32, 0.11);
    },
    victory: function () {
      var notes = [523, 659, 784, 1047, 784, 1047, 1319];
      for (var i = 0; i < notes.length; i += 1) bell(notes[i], i * 0.17, 0.1);
      noiseBurst(0.2, 0.5, 0.04, 4200);
    },
    defeat: function () {
      var notes = [440, 392, 349, 294, 220];
      for (var i = 0; i < notes.length; i += 1) bell(notes[i], i * 0.24, 0.09);
    }
  };
})();
