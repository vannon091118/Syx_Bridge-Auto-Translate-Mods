/**
 * ui-utils.js — Shared Canvas + DOM utility helpers for the SyxBridge GUI.
 *
 * Loaded BEFORE pipeline.js and minigame.js in index.html.
 * All functions are exposed on window (browser global scope).
 */

'use strict';

// ─── Canvas Helpers (shared by pipeline.js + minigame.js) ─────────────

/** Rounded rectangle path on a Canvas 2D context. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Convert hex colour (#rrggbb) to rgba() string. Falls back to white at given alpha. */
function hexToRgba(hex, alpha) {
  if (!hex || hex.charAt(0) !== '#') return 'rgba(255,255,255,' + alpha + ')';
  var r = parseInt(hex.slice(1, 3), 16);
  var g = parseInt(hex.slice(3, 5), 16);
  var b = parseInt(hex.slice(5, 7), 16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

// ─── Expose on window ─────────────────────────────────────────────────

if (typeof window !== 'undefined') {
  window.roundRect = roundRect;
  window.hexToRgba = hexToRgba;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { roundRect, hexToRgba };
}
