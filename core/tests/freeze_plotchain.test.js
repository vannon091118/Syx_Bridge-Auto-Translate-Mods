// core/tests/freeze_plotchain.test.js
// Migration test: nach Erweiterung von ARCHIVE_FIELDS um 'data_changes_legacy'
// bleibt die Frozen-Form schema-konform. Validiert:
//   1. compressNode strippt alle 4 ARCHIVE_FIELDS (inkl. legacy data_changes_legacy).
//   2. compressNode erhaelt die Kern-Felder (p_id, id, timestamp, summary, narrator, model_id, composite, ref_to, prev_narrator).
//   3. Real a5/frozen_plotchain.json enthaelt in KEINEM node ein ARCHIVE_FIELDS-Feld (Integrationscheck).
//   4. Round-Trip: Synthetic node mit allen 4 ARCHIVE_FIELDS → compressNode → keine im Output.

'use strict';

const fs = require('fs');
const path = require('path');

const {
  compressNode,
  ARCHIVE_FIELDS,
  CORE_FIELDS,
  KEEP_THRESHOLD
} = require('../commit-layer/commit_lore/freeze_plotchain');

const FROZEN_PATH = path.join(
  __dirname,
  '..',
  'commit-layer',
  'commit_lore',
  'arcs',
  'a5',
  'frozen_plotchain.json'
);

// ── Test 1: ARCHIVE_FIELDS-Liste enthaelt jetzt data_changes_legacy ──────────
describe('freeze_plotchain — ARCHIVE_FIELDS schema', () => {
  test('ARCHIVE_FIELDS enthaelt alle 4 Felder inkl. data_changes_legacy', () => {
    expect(ARCHIVE_FIELDS).toEqual(
      expect.arrayContaining([
        'recent_commits',
        'data_changes',
        'causal_chain_summary',
        'data_changes_legacy'
      ])
    );
    expect(ARCHIVE_FIELDS.length).toBe(4);
  });

  test('KEEP_THRESHOLD bleibt 20 (Auto-Trigger-Logik unveraendert)', () => {
    expect(KEEP_THRESHOLD).toBe(20);
  });
});

// ── Test 2: compressNode strippt ARCHIVE_FIELDS deterministisch ─────────────
describe('freeze_plotchain — compressNode unit', () => {
  test('strippt alle 4 ARCHIVE_FIELDS', () => {
    const input = {
      p_id: 'p999',
      id: 'plot-test',
      timestamp: '2026-07-05 00:00:00',
      summary: 'test summary',
      narrator: 'Test',
      model_id: 'test-model',
      composite: 'c999j0n0a5p99',
      ref_to: 'plot-prev',
      prev_narrator: 'Prev',
      recent_commits: [{ hash: 'abc123' }],
      data_changes: [{ file: 'X.js', insertions: 1, deletions: 0 }],
      causal_chain_summary: ['chain1'],
      data_changes_legacy: [{ file: 'Y.js', insertions: 5, deletions: 2 }]  // legacy v0.21 field
    };
    const out = compressNode(input);
    expect(out).not.toHaveProperty('recent_commits');
    expect(out).not.toHaveProperty('data_changes');
    expect(out).not.toHaveProperty('causal_chain_summary');
    expect(out).not.toHaveProperty('data_changes_legacy');
  });

  test('Non-ARCHIVE_FIELDS pass through unchanged (Vertrag: alles nicht-Strip-Felder bleibt)', () => {
    // Echte Contract-Pruefung: ein zusaetzliches custom_field MUSS erhalten bleiben,
    // ARCHIVE_FIELDS-Felder MUSSEN weg sein. Testet Verhalten, nicht Implementation.
    const input = {
      p_id: 'p999',
      id: 'plot-test',
      timestamp: '2026-07-05 00:00:00',
      summary: 'test summary',
      narrator: 'Test',
      model_id: 'test-model',
      composite: 'c999j0n0a5p99',
      ref_to: 'plot-prev',
      prev_narrator: 'Prev',
      custom_field: 'should_pass_through',
      tags: ['a', 'b'],
      recent_commits: [{ hash: 'abc123' }],
      data_changes: [{ file: 'X.js', insertions: 1, deletions: 0 }],
      causal_chain_summary: ['chain1'],
      data_changes_legacy: [{ file: 'legacy.js', insertions: 5, deletions: 2 }]
    };
    const out = compressNode(input);
    // Nicht-ARCHIVE_FIELDS muessen erhalten bleiben (in Identitaet)
    expect(out.custom_field).toBe('should_pass_through');
    expect(out.tags).toEqual(['a', 'b']);
    // ARCHIVE_FIELDS muessen weg sein
    expect(out).not.toHaveProperty('recent_commits');
    expect(out).not.toHaveProperty('data_changes');
    expect(out).not.toHaveProperty('causal_chain_summary');
    expect(out).not.toHaveProperty('data_changes_legacy');
  });

  test('Round-Trip: synthetic legacy-node wird vollstaendig gestrippt', () => {
    // Simuliert einen v0.21-Node mit data_changes_legacy (vor dem damaligen Schema-Refactor)
    const legacyNode = {
      p_id: 'pLegacy1',
      id: 'plot-legacy',
      timestamp: '2026-06-21 12:00:00',
      summary: 'Legacy-Node aus v0.21 Audit-Phase',
      narrator: 'Ghost',
      model_id: 'minimax-m3',
      composite: 'c1j0n0a2p1',
      ref_to: null,
      prev_narrator: null,
      data_changes_legacy: [
        { file: 'old.js', insertions: 100, deletions: 50 },
        { file: 'older.js', insertions: 200, deletions: 0 }
      ]
    };
    const out = compressNode(legacyNode);
    expect(out).not.toHaveProperty('data_changes_legacy');
    expect(out.p_id).toBe('pLegacy1');
    expect(out.summary).toBe('Legacy-Node aus v0.21 Audit-Phase');
  });

  test('Idempotent: zweimal compressNode aendert nichts', () => {
    const input = {
      p_id: 'pX', id: 'plot-x', timestamp: 't', summary: 's',
      narrator: 'N', model_id: 'm', composite: 'c', ref_to: 'r', prev_narrator: 'pn',
      data_changes: [{ file: 'f', insertions: 1, deletions: 0 }]
    };
    const a = compressNode(input);
    const b = compressNode(a);
    expect(b).toEqual(a);
  });
});

// ── Test 3: Real a5/frozen_plotchain.json ist schema-konform ───────────────
describe('freeze_plotchain — Integration: a5/frozen schema-conformance', () => {
  let frozen;
  let allNodes;

  beforeAll(() => {
    expect(fs.existsSync(FROZEN_PATH)).toBe(true);
    frozen = JSON.parse(fs.readFileSync(FROZEN_PATH, 'utf8'));
    expect(Array.isArray(frozen)).toBe(true);
    allNodes = frozen;
  });

  test('a5/frozen enthaelt keine ARCHIVE_FIELDS in irgendeinem Node', () => {
    const bloated = allNodes.filter((n) =>
      ARCHIVE_FIELDS.some((field) => field in n)
    );
    if (bloated.length > 0) {
      const sample = bloated.slice(0, 3).map((n) => ({
        p_id: n.p_id,
        bad_fields: ARCHIVE_FIELDS.filter((f) => f in n)
      }));
      throw new Error(
        `Found ${bloated.length} bloated frozen node(s). Sample: ${JSON.stringify(sample, null, 2)}`
      );
    }
    expect(bloated.length).toBe(0);
  });

  test('jeder frozen-node enthaelt alle Kern-Felder (CORE_FIELDS als required-Subset)', () => {
    // CORE_FIELDS ist der Single-Source-of-Truth: alle 9 Felder muessen vorhanden sein.
    // id, ref_to, prev_narrator sind NICHT optional — auch die fruehesten p174..p225-Nodes
    // haben diese Felder (das v0.22-Schema hat sie seit jeher als required definiert).
    const incomplete = allNodes.filter((n) => {
      return CORE_FIELDS.some((f) => !(f in n));
    });
    if (incomplete.length > 0) {
      const sample = incomplete.slice(0, 3).map((n) => ({
        p_id: n.p_id,
        missing: CORE_FIELDS.filter((f) => !(f in n))
      }));
      throw new Error(
        `Found ${incomplete.length} frozen node(s) mit fehlenden CORE_FIELDS. Sample: ${JSON.stringify(sample, null, 2)}`
      );
    }
    expect(incomplete.length).toBe(0);
  });

  test('frozen enthaelt p_id 256 und 257 (frisch archiviert aus letztem --keep=20 freeze)', () => {
    const pids = allNodes.map((n) => n.p_id);
    expect(pids).toContain('p256');
    expect(pids).toContain('p257');
  });

  test('frozen ist chronologisch geordnet (p_id aufsteigend)', () => {
    const pids = allNodes.map((n) => n.p_id);
    for (let i = 1; i < pids.length; i++) {
      const prev = parseInt(pids[i - 1].replace('p', ''), 10);
      const cur = parseInt(pids[i].replace('p', ''), 10);
      expect(cur).toBeGreaterThanOrEqual(prev);
    }
  });
});
