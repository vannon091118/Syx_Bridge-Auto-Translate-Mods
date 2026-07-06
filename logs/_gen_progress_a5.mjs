// logs/_gen_progress_a5.mjs
// Generator für Arc-a5-PROGRESS.md
//
// Liest plotchain.json (Live-Gesamt) + arcs/a5/frozen_plotchain.json
// (kompakter Arc-Snapshot), baut eine p_id-keyed Tabelle mit is_frozen-Markierungen.
// Output: core/commit-layer/commit_lore/arcs/a5/PROGRESS.md
//
// Zweck: author_system kann bei künftigen Commits diese Datei lesen,
// um zu wissen welche p_ids noch nicht im Snapshot sind (= LIVE-ONLY).

import fs from 'fs';

const LIVE       = 'core/commit-layer/commit_lore/plotchain.json';
const FROZEN_A5  = 'core/commit-layer/commit_lore/arcs/a5/frozen_plotchain.json';
const OUT        = 'core/commit-layer/commit_lore/arcs/a5/PROGRESS.md';

const live   = JSON.parse(fs.readFileSync(LIVE,      'utf8'));
const frozen = JSON.parse(fs.readFileSync(FROZEN_A5, 'utf8'));

// Build p_id → composite maps
const liveByP   = new Map();   // p_id → live entry
const frozenByP = new Map();   // p_id → frozen entry

for (const e of live)   if (e.p_id) liveByP.set(e.p_id, e);
for (const e of frozen) if (e.p_id) frozenByP.set(e.p_id, e);

// All p_ids (union)
const allPIds = new Set([...liveByP.keys(), ...frozenByP.keys()]);
const sortedPIds = [...allPIds].sort((a, b) => {
  // numerically compare: p174 < p200 < p1000
  const an = parseInt(String(a).replace(/^p/, ''), 10);
  const bn = parseInt(String(b).replace(/^p/, ''), 10);
  return an - bn;
});

function esc(s) {
  return String(s || '').replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 100);
}

// Frozen entries (sorted by p_id)
const frozenRows = sortedPIds
  .filter(pid => frozenByP.has(pid))
  .map(pid => {
    const F = frozenByP.get(pid);
    return `| ${pid} | \`${F.composite}\` | ${F.timestamp} | ${F.narrator} | ${F.model_id} | ${esc(F.summary)} |`;
  });

// Live-Only entries (sorted by p_id)
const liveOnlyRows = sortedPIds
  .filter(pid => !frozenByP.has(pid) && liveByP.has(pid))
  .map(pid => {
    const L = liveByP.get(pid);
    return `| ${pid} | \`${L.composite}\` | ${L.timestamp} | ${L.narrator} | ${L.model_id} | ${esc(L.summary)} |`;
  });

const frozenCount  = frozenRows.length;
const liveOnlyCount = liveOnlyRows.length;
const totalCount    = sortedPIds.length;

const frozenPIds   = sortedPIds.filter(pid => frozenByP.has(pid));
const liveOnlyPIds = sortedPIds.filter(pid => !frozenByP.has(pid));

const firstP  = sortedPIds.length ? sortedPIds[0] : '—';
const lastP   = sortedPIds.length ? sortedPIds[sortedPIds.length - 1] : '—';
const firstFP = frozenPIds.length ? frozenPIds[0] : '—';
const lastFP  = frozenPIds.length ? frozenPIds[frozenPIds.length - 1] : '—';
const firstLP = liveOnlyPIds.length ? liveOnlyPIds[0] : '—';
const lastLP  = liveOnlyPIds.length ? liveOnlyPIds[liveOnlyPIds.length - 1] : '—';

const firstFComp  = frozenPIds.length ? frozenByP.get(frozenPIds[0])?.composite || '—' : '—';
const lastFComp   = frozenPIds.length ? frozenByP.get(frozenPIds[frozenPIds.length - 1])?.composite || '—' : '—';
const firstLComp  = liveOnlyPIds.length ? liveByP.get(liveOnlyPIds[0])?.composite || '—' : '—';
const lastLComp   = liveOnlyPIds.length ? liveByP.get(liveOnlyPIds[liveOnlyPIds.length - 1])?.composite || '—' : '—';

// Machine-readable is_frozen map
const isFrozenMap = {};
for (const pid of sortedPIds) {
  isFrozenMap[pid] = frozenByP.has(pid);
}

const isFrozenJson = JSON.stringify(isFrozenMap, null, 2);

// Summary stats note
const needsFrozenNote = sortedPIds.filter(pid => liveByP.has(pid) && !frozenByP.has(pid) /* LIVE-ONLY */).filter(pid => {
  // Skip stuff that's in OTHER frozen arcs (a1..a4)
  return true;  // simplified for now
});

// Build Markdown
const md = `# Arc a5 PROGRESS — p_id Frozen-Status · 2026-07-05

> **Source:** \`${LIVE}\` + \`${FROZEN_A5}\`
> **Auto-Generated:** Re-runnable via \`node logs/_gen_progress_a5.mjs\`
> **Zweck:** author_system + Maintainer können auf einen Blick sehen, welche \`p_id\`s schon im a5-Snapshot eingefroren sind und welche noch im Live-Fenster leben.
>
> **Konvention:**
> - 🟢 **FROZEN** — entry ist in \`arcs/a5/frozen_plotchain.json\` enthalten
> - 🔵 **LIVE-ONLY** — entry ist in \`plotchain.json\` aber NICHT in a5-Snapshot (gehört logisch zu a5, wartet auf nächsten \`freeze_plotchain.js\` Lauf)

---

## 📊 1. Summary

| Status | Count | p-Range | Composite-Range |
|---|---|---|---|
| 🟢 FROZEN    | ${frozenCount} | ${firstFP} → ${lastFP} | ${firstFComp} → ${lastFComp} |
| 🔵 LIVE-ONLY | ${liveOnlyCount} | ${firstLP} → ${lastLP} | ${firstLComp} → ${lastLComp} |
| **Total**    | **${totalCount}** | **${firstP} → ${lastP}** | — |

**Definition:**
- **FROZEN:** \`p_id\` ist im a5-Frozen enthalten (= vom letzten \`freeze_plotchain.js\`-Lauf eingefroren)
- **LIVE-ONLY:** \`p_id\` ist im Live-plotchain.json aber noch nicht eingefroren (= nach dem letzten Freeze-Lauf entstanden)

---

## 🟢 2. Frozen Entries (im a5-Snapshot, ${frozenCount} Einträge)

| p_id | composite | timestamp | narrator | model_id | summary-short |
|---|---|---|---|---|---|
${frozenRows.join('\n')}

---

## 🔵 3. Live-Only Entries (noch nicht im a5-Snapshot, ${liveOnlyCount} Einträge)

| p_id | composite | timestamp | narrator | model_id | summary-short |
|---|---|---|---|---|---|
${liveOnlyRows.join('\n')}

---

## 🤖 4. Machine-Readable Lookup (für author_system + Tools)

Format: JSON Dictionary \`{ p_id → is_frozen: bool }\` — direkt parseable.

\`\`\`json
${isFrozenJson}
\`\`\`

### Beispiel-Lookup

\`\`\`js
// In author_system.js / Hooks / CI-Pipelines:
const isFrozen = JSON.parse(
  require('fs').readFileSync('core/commit-layer/commit_lore/arcs/a5/PROGRESS.md', 'utf8')
    .match(/\`\`\`json\\s*([\\s\\S]*?)\\s*\`\`\`/)[1]
);
const nextPIdWillBeFrozen = isFrozen[\`p\${lastFrozenPNumber + 1}\`] === true;
const isCurrentCommitAlreadyInFrozen = isFrozen[currentPId] === true;
\`\`\`

### Was author_system hiermit tun kann

1. **PRE-COMMIT warnen** — wenn Commit-nummer eine bereits-frozen \`p_id\` anspricht (möglich bei Amend/Rebase)
2. **POST-COMMIT vorschlagen** — bei einer LIVE-ONLY \`p_id\`: "diese wird beim nächsten \`freeze_plotchain.js\` Lauf eingefroren"
3. **CI-CHECK** — wenn LIVE-ONLY-Count > --keep-Threshold (z.B. 20): Warnung "freeze-lohfahrt fällig"
4. **Audit-Drill** — bei Repository-Diff gegen expected-frozen: Welche Einträge sind verschwunden?

---

*Generiert: 2026-07-05 · SyxBridge Plotchain-Audit · Arc a5 · Source=${LIVE} ∪ ${FROZEN_A5} · Frozen=${frozenCount} · LIVE-ONLY=${liveOnlyCount}*
`;

fs.writeFileSync(OUT, md, 'utf8');
console.log('OK wrote', OUT, '— p_id total=', totalCount, '· frozen=', frozenCount, '· live-only=', liveOnlyCount);
