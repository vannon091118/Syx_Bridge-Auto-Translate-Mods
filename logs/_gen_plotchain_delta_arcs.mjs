// logs/_gen_plotchain_delta_arcs.mjs
// Multi-Arc Plotchain-Delta Generator. Iterates over all arcs (a1..a5),
// produces a Multi-Arc-Rollup table + Per-Arc-Detail tables in the same format
// as the a5 delta (composite/p_id/timestamp/narrator/model/Status/CHANGELOG?/summary).
// Writes logs/plotchain-delta-arcs-2026-07-05.md.

import fs from 'fs';

const LIVE      = 'core/commit-layer/commit_lore/plotchain.json';
const LORE_ARCS = 'core/commit-layer/commit_lore/lore_arcs.json';
const CHANGELOG = 'CHANGELOG.md';
const ARCS_DIR  = 'core/commit-layer/commit_lore/arcs';
const OUT       = 'logs/plotchain-delta-arcs-2026-07-05.md';

const live             = JSON.parse(fs.readFileSync(LIVE,      'utf8'));
const loreArcs         = JSON.parse(fs.readFileSync(LORE_ARCS, 'utf8'));
const changelogContent = fs.readFileSync(CHANGELOG, 'utf8');

const allArcIds = Object.keys(loreArcs.arcs).sort();

function cNum(c) {
  const m = /^c(\d+)/.exec(c || '');
  return m ? parseInt(m[1], 10) : -1;
}

// Global composite range from live plotchain
const liveCNums = live.map(e => cNum(e.composite)).filter(n => n > 0);
const globalMin = Math.min(...liveCNums);
const globalMax = Math.max(...liveCNums);

// Rollup + Per-Arc aggregation
const rollupRows = [];
const perArcBlocks = [];
let frozenTotal          = 0;
let frozenInChangelog    = 0;
let frozenC4Violations   = 0;

for (const arcId of allArcIds) {
  const meta = loreArcs.arcs[arcId];
  const frozenPath = `${ARCS_DIR}/${arcId}/frozen_plotchain.json`;
  let frozen = [];
  try { frozen = JSON.parse(fs.readFileSync(frozenPath, 'utf8')); }
  catch (e) { console.warn(`Skip ${arcId}: ${e.message}`); continue; }

  const frozenByC = new Map();
  for (const e of frozen) {
    const n = cNum(e.composite);
    if (n > 0) frozenByC.set(n, e);
  }

  const cs = [...frozenByC.keys()].sort((a, b) => a - b);
  const cMin = cs.length ? cs[0] : 0;
  const cMax = cs.length ? cs[cs.length - 1] : 0;

  let arcInCh = 0, arcC4V = 0;
  const rows = [];
  for (const c of cs) {
    const F = frozenByC.get(c);
    const entry = F;
    const summaryShort = (entry?.summary || '').slice(0, 80).replace(/\|/g, '\\|').replace(/\n/g, ' ');
    const inCh = !!(entry?.composite && changelogContent.includes(entry.composite));
    const changelogMark = inCh ? '✅ True' : '❌ False';
    if (inCh) arcInCh++; else arcC4V++;
    rows.push(
      `| \`${entry.composite}\` | ${entry.p_id} | ${entry.timestamp} | ${entry.narrator} | ${entry.model_id} | 🟢 BOTH | ${changelogMark} | ${summaryShort} |`
    );
  }

  frozenTotal        += frozen.length;
  frozenInChangelog  += arcInCh;
  frozenC4Violations += arcC4V;
  const covPct = frozen.length ? (arcInCh / frozen.length * 100).toFixed(1) : '—';
  const statusIcon = meta.status === 'active' ? '🟢 active' : (meta.status === 'archived' ? '⭐ archived' : '⚪ other');

  rollupRows.push(
    `| ${arcId} | ${meta.name || '—'} | ${statusIcon} | ${meta.version || '—'} | ${frozen.length} | c${cMin} → c${cMax} | ${meta.first_p || '—'} | ${meta.last_p || '—'} | ${arcInCh}/${frozen.length} (${covPct}%) |`
  );

  perArcBlocks.push({
    arcId, meta, rows, arcInCh, arcC4V, frozenLen: frozen.length, cMin, cMax, covPct, statusIcon,
  });
}

// Compute LIVE-ONLY (in plotchain.json but not in any frozen arc)
const inAnyFrozen = new Set();
for (const arcId of allArcIds) {
  const frozenPath = `${ARCS_DIR}/${arcId}/frozen_plotchain.json`;
  try {
    const f = JSON.parse(fs.readFileSync(frozenPath, 'utf8'));
    for (const e of f) {
      const n = cNum(e.composite);
      if (n > 0) inAnyFrozen.add(n);
    }
  } catch (_) {}
}
const liveOnlyEntries = live.filter(e => !inAnyFrozen.has(cNum(e.composite)));
liveOnlyEntries.sort((a, b) => cNum(a.composite) - cNum(b.composite));
const liveOnlyInCh = liveOnlyEntries.filter(e => e.composite && changelogContent.includes(e.composite)).length;
const liveOnlyCNums = liveOnlyEntries.map(e => cNum(e.composite));
const liveOnlyCMin = liveOnlyCNums.length ? liveOnlyCNums[0] : 0;
const liveOnlyCMax = liveOnlyCNums.length ? liveOnlyCNums[liveOnlyCNums.length - 1] : 0;
const liveOnlyCovPct = liveOnlyEntries.length ? (liveOnlyInCh / liveOnlyEntries.length * 100).toFixed(1) : '—';

// === Build Markdown ===
let md = `# Plotchain Delta — Multi-Arc-Status · 2026-07-05

> **Range:** c${globalMin} → c${globalMax}
> **Quellen:**
> - Frozen arcs: \`${ARCS_DIR}/a*/frozen_plotchain.json\`
> - Live:   \`${LIVE}\`
> - CHANGELOG: \`${CHANGELOG}\` (für C4-Verstoß-Detection pro Arc)
> - Arc-Metadaten: \`${LORE_ARCS}\`
>
> **Methodik:** Pro Arc wird sein \`frozen_plotchain.json\` eingelesen und gegen CHANGELOG.md geprüft. Status-Spalte pro Arc (gleiche Legende wie \`logs/plotchain-delta-2026-07-05.md\`):
> - 🟢 **BOTH** = entry ist in diesem Arc eingefroren UND im plotchain.json vorhanden (Frozen ist ⊆ Live per Definition)
> - 🟡 **FROZEN-ONLY** = (triggert hier nie: Frozen ⊆ Live bedeutet jeder Frozen-Entry ist auch in Live)
> - 🔵 **LIVE-ONLY** = in plotchain.json aber NICHT in diesem Arc eingefroren — wird mit nächstem \`freeze_plotchain.js\` in a5 übernommen
> - **CHANGELOG (C4):** \`changelogContent.includes(composite)\` — gleiche Logik wie \`verify_commit_msg.js\` CHECK 5

---

## 🌐 1. Multi-Arc-Rollup

| Arc | Name | Status | Version | Frozen | C-Range | First-p | Last-p | CHANGELOG-Cov |
|---|---|---|---|---|---|---|---|---|
${rollupRows.join('\n')}

**Aggregate über alle Arcs:**
- Frozen total: **${frozenTotal}** Einträge (a1=${perArcBlocks.find(b => b.arcId === 'a1')?.frozenLen || 0}, a2=${perArcBlocks.find(b => b.arcId === 'a2')?.frozenLen || 0}, a3=${perArcBlocks.find(b => b.arcId === 'a3')?.frozenLen || 0}, a4=${perArcBlocks.find(b => b.arcId === 'a4')?.frozenLen || 0}, a5=${perArcBlocks.find(b => b.arcId === 'a5')?.frozenLen || 0})
- CHANGELOG-Coverage Frozen: **${frozenInChangelog}/${frozenTotal}** (${frozenTotal ? (frozenInChangelog / frozenTotal * 100).toFixed(1) : '—'}%)
- C4-Verstöße Frozen gesamt: **${frozenC4Violations}**
- LIVE-ONLY (noch nicht eingefroren): **${liveOnlyEntries.length}** Composites · c${liveOnlyCMin} → c${liveOnlyCMax} · CHANGELOG-Coverage: ${liveOnlyInCh}/${liveOnlyEntries.length} (${liveOnlyCovPct}%)

---

## 📦 2. Per-Arc-Details
`;

for (const blk of perArcBlocks) {
  md += `\n### ${blk.arcId} — ${blk.meta.name || '(unnamed)'}

> **Version:** ${blk.meta.version || '—'} · **Theme:** ${blk.meta.theme || '—'} · **Status:** ${blk.statusIcon}
> **Range:** c${blk.cMin} → c${blk.cMax} · ${blk.frozenLen} Frozen-Einträge · CHANGELOG-Coverage: ${blk.arcInCh}/${blk.frozenLen} (${blk.covPct}%)${blk.arcC4V > 0 ? ` · **⚠ ${blk.arcC4V} C4-Verstöße**` : ''}

| Composite | p_id | Timestamp | Narrator | Model | Status | CHANGELOG? (C4) | Summary-Kurz |
|---|---|---|---|---|---|---|---|
${blk.rows.join('\n')}

---

`;
}

md += `---

## 📡 3. LIVE-ONLY Composites (nicht in irgendeinem Arc)

> Composites die in KEINEM Arc eingefroren sind — sie leben ausschließlich im Live-Fenster (= chronologisch nach dem letzten \`freeze_plotchain.js\` Lauf).
> Bei nächstem Freeze werden sie in den aktiven Arc (a5) übernommen.

**Range:** c${liveOnlyCMin} → c${liveOnlyCMax} · **${liveOnlyEntries.length} Einträge** · CHANGELOG-Coverage: ${liveOnlyInCh}/${liveOnlyEntries.length} (${liveOnlyCovPct}%)

| Composite | p_id | Timestamp | Narrator | Model | Status | CHANGELOG? (C4) | Summary-Kurz |
|---|---|---|---|---|---|---|---|
`;

for (const entry of liveOnlyEntries) {
  const summaryShort = (entry?.summary || '').slice(0, 80).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const inCh = !!(entry?.composite && changelogContent.includes(entry.composite));
  const changelogMark = inCh ? '✅ True' : '❌ False';
  md += `| \`${entry.composite}\` | ${entry.p_id} | ${entry.timestamp} | ${entry.narrator} | ${entry.model_id} | 🔵 LIVE-ONLY | ${changelogMark} | ${summaryShort} |\n`;
}

md += `
---

## 📋 4. Empfehlungen

- **Per-Arc-CHANGELOG-Coverage:** Alle CHANGELOG-Coverage < 100% sind C4-Verstöße (würden mit aktiviertem \`hooks/commit-msg\` blockieren). Liste betroffener Composites pro Arc in den jeweiligen Sektionen oben.
- **Arc-Lifecycle:** a1..a4 sind \`⭐ archived\` (frozen, unverändert). a5 ist \`🟢 active\` und akkumuliert neue Commits. LIVE-ONLY Composites gehören logisch zu a5.
- **Erwartbare nächste Operation:** \`node core/commit-layer/commit_lore/freeze_plotchain.js --keep=20\` schiebt die ${liveOnlyEntries.length} LIVE-ONLY Composites in a5.
- **${frozenC4Violations} Frozen-C4-Verstöße gesamt:** Manuell in CHANGELOG.md ergänzen oder Composite-Token korrigieren — betrifft historische Commits.

---

*Generiert: 2026-07-05 · SyxBridge Plotchain-Audit · Multi-Arc · ${allArcIds.length} Arcs · Frozen=${frozenTotal} · Live=${live.length} · CHANGELOG-Coverage-Frozen=${frozenInChangelog}/${frozenTotal} · LIVE-ONLY=${liveOnlyEntries.length}*
`;

fs.writeFileSync(OUT, md, 'utf8');
console.log('OK wrote', OUT, '— arcs=', allArcIds.length, '· frozen-total=', frozenTotal, '· CHANGELOG-cov=', frozenInChangelog + '/' + frozenTotal, '· LIVE-ONLY=', liveOnlyEntries.length);
