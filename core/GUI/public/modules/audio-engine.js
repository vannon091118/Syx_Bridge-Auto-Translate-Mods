/**
 * audio-engine.js — SyxBridge Pipeline Sound System
 *
 * Web Audio API, MIDI Pentatonic scale.
 * Pitch/duration derived from DB data (string length → scale step).
 * Timbre varies per zone: Translate=Pluck, QA=LowPass, Save=Dry/Hard.
 * Garbage-reject = only sound outside the scale (descending dissonance).
 *
 * REQUIRES user opt-in (click) to satisfy browser autoplay policy.
 */

'use strict';

var AudioEngine = (function() {
  var _ctx = null;      // AudioContext
  var _enabled = false;
  var _masterGain = null;
  var _scanCounter = 0; // deterministic counter for scan blip frequency

  // C Minor Pentatonic: C3, Eb3, F3, G3, Bb3, C4, Eb4, F4, G4, Bb4, C5
  var PENTATONIC = [
    130.81, 155.56, 174.61, 196.00, 233.08,  // octave 3
    261.63, 311.13, 349.23, 392.00, 466.16,  // octave 4
    523.25, 622.25, 698.46, 783.99, 932.33   // octave 5
  ];

  // ─── Init (must be called from user gesture) ────────────────────────────
  function enable() {
    if (_enabled) return true;
    try {
      _ctx = new (window.AudioContext || window.webkitAudioContext)();
      _masterGain = _ctx.createGain();
      _masterGain.gain.value = 0.3;
      _masterGain.connect(_ctx.destination);
      _enabled = true;
      return true;
    } catch (e) {
      console.warn('[AUDIO] Web Audio API not available:', e.message);
      return false;
    }
  }

  function disable() {
    _enabled = false;
    if (_masterGain) _masterGain.gain.value = 0;
  }

  function isEnabled() { return _enabled; }

  // ─── Pitch Mapping (from real data) ─────────────────────────────────────
  // String length → pentatonic scale step
  function stringToPitch(str) {
    if (!str) return PENTATONIC[4]; // default Bb3
    var len = str.length;
    // Map: short strings = low notes, long strings = high notes
    var idx = Math.floor((len / 150) * (PENTATONIC.length - 1));
    idx = Math.max(0, Math.min(idx, PENTATONIC.length - 1));
    return PENTATONIC[idx];
  }

  // String length → duration (seconds)
  function stringToDuration(str) {
    if (!str) return 0.15;
    var len = str.length;
    // <20 chars = 0.1s, >100 chars = 0.6s
    return Math.max(0.1, Math.min(0.6, len / 200));
  }

  // ─── Oscillator Factories (zone-specific timbre) ────────────────────────

  // SCAN: Sine wave, short envelope
  function playScanBlip() {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    var osc = _ctx.createOscillator();
    var gain = _ctx.createGain();
    osc.type = 'sine';
    // Deterministic frequency from current time (no Math.random)
    osc.frequency.value = 880 + ((_scanCounter * 137 + 41) % 440);
    _scanCounter++;
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(_masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  // TRANSLATE: Pluck (Sawtooth with fast exponential decay)
  function playTranslateSpawn(color, itemCount) {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    // Play a short arpeggio for batches
    var count = Math.min(itemCount || 1, 4);
    for (var i = 0; i < count; i++) {
      _playPluck(now + i * 0.08, PENTATONIC[4 + i] || PENTATONIC[4]);
    }
  }

  function _playPluck(when, freq) {
    var osc = _ctx.createOscillator();
    var gain = _ctx.createGain();
    var filter = _ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    filter.type = 'lowpass';
    filter.frequency.value = 2000;
    filter.Q.value = 2;
    gain.gain.setValueAtTime(0.12, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.25);
    filter.frequency.exponentialRampToValueAtTime(200, when + 0.25);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(_masterGain);
    osc.start(when);
    osc.stop(when + 0.3);
  }

  // QA: Low-pass dampened tone
  function playQATone(color, strLen) {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    var freq = stringToPitch('x'.repeat(strLen || 10));
    var dur = 0.2;
    var osc = _ctx.createOscillator();
    var gain = _ctx.createGain();
    var filter = _ctx.createBiquadFilter();
    osc.type = 'square';
    osc.frequency.value = freq;
    filter.type = 'lowpass';
    filter.frequency.value = 400; // muffled
    filter.Q.value = 1;
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(_masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  // SAVE: Dry/hard triangle with punchy attack
  function playSaveLock(strLen) {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    var freq = stringToPitch('x'.repeat(strLen || 10));
    var dur = stringToDuration('x'.repeat(strLen || 10));
    var osc = _ctx.createOscillator();
    var gain = _ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.setValueAtTime(0.15, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(_masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  // GARBAGE REJECT: Descending dissonance (outside pentatonic)
  function playGarbageReject() {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    // Dissonant cluster: C + C# together, descending
    var freqs = [440, 466.16, 370, 349.23]; // A, Bb, F#, F — outside pentatonic
    for (var i = 0; i < freqs.length; i++) {
      var osc = _ctx.createOscillator();
      var gain = _ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freqs[i], now + i * 0.06);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.7, now + i * 0.06 + 0.2);
      gain.gain.setValueAtTime(0.05, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.25);
      osc.connect(gain);
      gain.connect(_masterGain);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.3);
    }
  }

  // ─── Public API ─────────────────────────────────────────────────────────
  return {
    enable: enable,
    disable: disable,
    isEnabled: isEnabled,
    playScanBlip: playScanBlip,
    playTranslateSpawn: playTranslateSpawn,
    playQATone: playQATone,
    playSaveLock: playSaveLock,
    playGarbageReject: playGarbageReject,
    stringToPitch: stringToPitch,
    stringToDuration: stringToDuration,
    PENTATONIC: PENTATONIC
  };
})();

if (typeof window !== 'undefined') {
  window.AudioEngine = AudioEngine;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AudioEngine;
}
