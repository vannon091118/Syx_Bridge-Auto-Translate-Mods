// logs/_gen_plotchain_delta.mjs
// Reads both plotchain files + CHANGELOG.md, builds a Markdown delta-table
// for c242..c272 with Frozen-vs-Live status AND per-composite C4-CHANGELOG check.
// Writes to logs/plotchain-delta-2026-07-05.md (overwrites).

import fs from 'fs';

const LIVE      = 'core/commit-layer/commit_lore/plotchain.json';
const FROZEN    = 'core/commit-layer/commit_lore/arcs/a5/frozen_plotchain.json';
const CHANGELOG = 'CHANGELOG.md';

// === CLI Args ===
// Usage:
//   node logs/_gen_plotchain_delta.mjs                                          # default: c242..c272
//   node logs/_gen_plotchain_delta.mjs --min=1 --max=272 --out=logs/...md       # custom scope
const _args = process.argv.slice(2);
const _arg  = (name, fallback) => {
  const a = _args.find(x => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : fallback;
};
const OUT = _arg('out', 'logs/plotchain-delta-2026-07-05.md');

const live            = JSON.parse(fs.readFileSync(LIVE,      'utf8'));
const frozen          = JSON.parse(fs.readFileSync(FROZEN,    'utf8'));
const changelogContent = fs.readFileSync(CHANGELOG, 'utf8');

function cNum(c) {
  const m = /^c(\d+)/.exec(c || '');
  return m ? parseInt(m[1], 10) : -1;
}

const MIN = parseInt(_arg('min', '242'), 10);
const MAX = parseInt(_arg('max', '272'), 10);

const liveByC   = new Map();   // cNum → live-entry
const frozenByC = new Map();   // cNum → frozen-entry

for (const e of live)   if (cNum(e.composite) >= MIN && cNum(e.composite) <= MAX) liveByC.set(cNum(e.composite), e);
for (const e of frozen) if (cNum(e.composite) >= MIN && cNum(e.composite) <= MAX) frozenByC.set(cNum(e.composite), e);

const allCs = new Set([...liveByC.keys(), ...frozenByC.keys()]);
const sortedCs = [...allCs].sort((a, b) => a - b);

// Per-row metrics
let inChangelogCount = 0;
let c4Violations     = 0;

// Build the table rows
const rows = [];
for (const c of sortedCs) {
  const L = liveByC.get(c);
  const F = frozenByC.get(c);

  let status;
  if (L && F)      status = '🟢 BOTH';
  else if (F)      status = '🟡 FROZEN-ONLY';
  else if (L)      status = '🔵 LIVE-ONLY';
  else             status = '❓ N/A';

  // Schema-Delta-Check: frozen has only core-fields, live has extras
  let deltaNote = '';
  if (L && F) {
    const FROZEN_CORE = ['p_id','id','timestamp','summary','narrator','model_id','composite','ref_to','prev_narrator'];
    const liveExtras = Object.keys(L).filter(k => !FROZEN_CORE.includes(k));
    const frozenExtras = Object.keys(F).filter(k => !FROZEN_CORE.includes(k));
    if (liveExtras.length > 0 || frozenExtras.length > 0) {
      deltaNote = 'Δ: L+[' + liveExtras.join(',') + '] / F+[' + frozenExtras.join(',') + ']';
    }
  }

  const entry = L || F;
  const summaryShort = (entry?.summary || '').slice(0, 90).replace(/\|/g, '\\|').replace(/\n/g, ' ');

  // C4-CHANGELOG-Check: ist das composite in CHANGELOG.md verankert?
  // Logik: changelogContent.includes(entry.composite) — gleicher Check wie
  // verify_commit_msg.js CHECK 5 (CHANGELOG-Anker). Wenn der composite-String
  // im CHANGELOG vorkommt (im backtick-formatierten Block), ist die Pruefung True.
  const inChangelog = !!(entry?.composite && changelogContent.includes(entry.composite));
  const changelogMark = inChangelog ? '✅ True' : '❌ False';
  if (inChangelog) inChangelogCount++;
  else c4Violations++;

  rows.push(
    `| \`${entry.composite}\` | ${entry.p_id} | ${entry.timestamp} | ${entry.narrator} | ${entry.model_id} | ${status} | ${changelogMark} | ${summaryShort}${deltaNote ? ' <br/>' + deltaNote : ''} |`
  );
}

// Header for the table — eine Spalte mehr als vorher
const HEAD = `| Composite | p_id | Timestamp | Narrator | Model | Status | CHANGELOG? (C4) | Summary-Kurz |
|---|---|---|---|---|---|---|---|`;

// Build summary metrics
const total   = rows.length;
const bothN   = sortedCs.filter(c => liveByC.has(c) && frozenByC.has(c)).length;
const fOnlyN  = sortedCs.filter(c => frozenByC.has(c) && !liveByC.has(c)).length;
const lOnlyN  = sortedCs.filter(c => liveByC.has(c) && !frozenByC.has(c)).length;

const bothRows    = sortedCs.filter(c => liveByC.has(c) && frozenByC.has(c));
const fOnlyRows   = sortedCs.filter(c => frozenByC.has(c) && !liveByC.has(c));
const lOnlyRows   = sortedCs.filter(c => liveByC.has(c) && !frozenByC.has(c));
const bothRange   = bothRows.length ? `c${Math.min(...bothRows)} → c${Math.max(...bothRows)}` : '—';
const fOnlyRange  = fOnlyRows.length ? `c${Math.min(...fOnlyRows)} → c${Math.max(...fOnlyRows)}` : '—';
const lOnlyRange  = lOnlyRows.length ? `c${Math.min(...lOnlyRows)} → c${Math.max(...lOnlyRows)}` : '—';

const c4ViolationList = sortedCs
  .filter(c => {
    const entry = liveByC.get(c) || frozenByC.get(c);
    return entry?.composite && !changelogContent.includes(entry.composite);
  })
  .map(c => `c${c}`);

const c4CoveragePct  = total > 0 ? (inChangelogCount / total * 100).toFixed(1) : '0.0';
const c4ViolationPct = total > 0 ? (c4Violations     / total * 100).toFixed(1) : '0.0';

const metricsBlock = `
## 📈 2. Bereichs-Metriken

| Status | Anzahl | Range |
|---|---|---|
| 🟢 BOTH         | ${bothN} | ${bothRange} |
| 🟡 FROZEN-ONLY  | ${fOnlyN} | ${fOnlyRange} |
| 🔵 LIVE-ONLY    | ${lOnlyN} | ${lOnlyRange} |
| **Total**       | **${total}** | c${MIN} → c${MAX} |

### 🔍 C4-CHANGELOG-Coverage (Composite ↔ CHANGELOG.md)

| Zustand | Anzahl | Anteil |
|---|---|---|
| ✅ Liegt im CHANGELOG | ${inChangelogCount} | ${c4CoveragePct}% |
| ❌ C4-Verletzung      | ${c4Violations}    | ${c4ViolationPct}% |
${c4Violations > 0 ? `\n**C4-Verstoesse (fehlen in CHANGELOG.md):** ${c4ViolationList.join(', ')}\n` : ''}
## 📋 3. Empfehlungen

- **BOTH-Count: ${bothN}** — Arc a5 nimmt Composites symmetrisch auf → gesund.
- **FROZEN-ONLY: ${fOnlyN}** — Composites die schon in den Arc-Snapshot gewandert sind (Archiv-Phasen).
- **LIVE-ONLY: ${lOnlyN}** — Composites die noch im Live-Fenster leben (noch nicht eingefroren).
- **CHANGELOG-Coverage: ${inChangelogCount}/${total}** — Composites mit CHANGELOG-Anker. ${c4Violations > 0 ? `**⚠ ${c4Violations} C4-Verletzung(en) erkannt** — Diese Composites würden einen \`git commit\` mit aktiviertem \`hooks/commit-msg\` blocken (verify_commit_msg.js CHECK 5). Nach CHANGELOG.md manuell ergänzen oder Composite korrigieren.` : 'Vollständige Abdeckung — kein C4-Block-Risiko.'}
- **DELTA-Hinweise (Δ)** — Wenn die Spalte „Δ\" einen Wert enthält, gibt es Schema-Unterschiede zwischen Frozen- und Live-Eintrag (z. B. Live hat zusätzlich \\\`data_changes\\\`, \\\`recent_commits\\\`, \\\`causal_chain_summary\\\`). Das ist **by-design**, kein Drift — siehe INDEX.md §„Plotchain Schema — live vs frozen".
`;

const footer = `
---

*Generiert: 2026-07-05 · SyxBridge Plotchain-Audit · Range c${MIN}–c${MAX} · Frozen=${
  frozen.filter(e => cNum(e.composite) >= MIN && cNum(e.composite) <= MAX).length
} entries · Live=${
  live.filter(e => cNum(e.composite) >= MIN && cNum(e.composite) <= MAX).length
} entries · CHANGELOG-Coverage=${inChangelogCount}/${total} (${c4CoveragePct}%)*
`;

const full = `# Plotchain Delta — Frozen-vs-Live · 2026-07-05

> **Range:** \`c${MIN}\` → \`c${MAX}\`
> **Quellen:**
> - Frozen: \`core/commit-layer/commit_lore/arcs/a5/frozen_plotchain.json\` (Arc-Snapshot Form, kein Schema-Drift laut INDEX.md §„Plotchain Schema — live vs frozen")
> - Live:   \`core/commit-layer/commit_lore/plotchain.json\` (Live-Form, vollständig)
> - CHANGELOG: \`CHANGELOG.md\` (für C4-Verstoß-Detection direkt sichtbar machen)
>
> **Methodik:** Sorted by \`composite\` ascending. Status-Spalte per Composite:
> - 🟢 **BOTH** = in Frozen und Live
> - 🟡 **FROZEN-ONLY** = nur im Arc-Snapshot (durch \`freeze_plotchain.js\` archiviert, nicht im Live-Fenster)
> - 🔵 **LIVE-ONLY** = nur in Live (noch nicht eingefroren, lebt im Hauptfenster)
> - **Δ** = unterschiedliche Felder/Schemata zwischen Frozen- und Live-Form (Warnung: laut INDEX.md erlaubt — Frozen hält nur Kernfelder)
> - **CHANGELOG-Spalte:** \`changelogContent.includes(composite)\` — gleicher Mechanismus wie \`verify_commit_msg.js\` CHECK 5. ✅ True = Composite ist in CHANGELOG.md verankert (würde Hook passieren); ❌ False = C4-Verletzung (würde Hook blocken + \`git commit --no-verify\` erzwingen).

---

## 📊 1. Composite-Delta-Tabelle

${HEAD}

${rows.join('\n')}

${metricsBlock}
${footer}`;

fs.writeFileSync(OUT, full, 'utf8');
console.log('OK wrote', OUT, '— rows=', rows.length, '· CHANGELOG-Coverage=', inChangelogCount + '/' + total, '(' + c4CoveragePct + '%)', '· C4-Violations=', c4Violations);
