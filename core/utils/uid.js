'use strict';

/**
 * uid.js — Deterministic Unique ID Generator
 *
 * VERBOTEN: Date.now(), Math.random(), crypto.randomUUID()
 * Erlaubt: Monotoner Counter + process.pid + optionales Prefix.
 *
 * IDs sind innerhalb eines Prozesses garantiert eindeutig (Counter).
 * Cross-Prozess-Eindeutigkeit via process.pid (auf jedem OS eindeutig
 * solange der Prozess läuft).
 *
 * Keine Dependencies. Kein crypto. Rein deterministisch.
 */

let _counter = 0;
const _pid = typeof process !== 'undefined' && process.pid ? process.pid : 0;

/**
 * Generiert eine deterministische eindeutige ID.
 * Format: {prefix}-{pid}-{counter}  (z.B. "bg-12345-7")
 *
 * @param {string} [prefix='uid'] - Präfix für die ID
 * @returns {string} Eindeutige, deterministische ID
 */
function uid(prefix) {
  _counter++;
  return (prefix || 'uid') + '-' + _pid + '-' + _counter;
}

/**
 * Generiert eine deterministische eindeutige ID mit Base-36 Counter.
 * Format: {prefix}-{pid_base36}{counter_base36}
 * Kompakter als uid(), gleiche Eindeutigkeitsgarantie.
 *
 * @param {string} [prefix='uid'] - Präfix für die ID
 * @returns {string} Eindeutige, deterministische ID (kompakt)
 */
function uidCompact(prefix) {
  _counter++;
  return (prefix || 'uid') + '-' + _pid.toString(36) + '-' + _counter.toString(36);
}

/**
 * Gibt den aktuellen Counter zurück (für Tests / Debugging).
 * @returns {number}
 */
function currentCounter() {
  return _counter;
}

/**
 * Setzt den Counter zurück (NUR für Tests).
 * @param {number} [value=0]
 */
function resetCounter(value) {
  _counter = value || 0;
}

module.exports = { uid, uidCompact, currentCounter, resetCounter };
