// logs/extract_themes.mjs
// Reads each today's SyxBridge_Live session log.jsonl, parses JSONL,
// and groups actionable themes per session (prompt-like entries).
import fs from 'fs';
import path from 'path';

const base = path.join(process.env.USERPROFILE, '.config', 'manicode', 'projects', 'SyxBridge_Live', 'chats');
const sessions = [
  { id: '1', dir: '2026-07-05T15-16-59.312Z', start: '15:16 UTC' },
  { id: '2', dir: '2026-07-05T18-10-10.431Z', start: '18:10 UTC' },
  { id: '3', dir: '2026-07-05T21-45-10.153Z', start: '21:45 UTC' }
];

const result = {};

for (const s of sessions) {
  const logPath = path.join(base, s.dir, 'log.jsonl');
  const lines = fs.readFileSync(logPath, 'utf8').split(/\r?\n/).filter(Boolean);
  const themesByStep = {};
  const userPrompts = [];
  const assistantSummaries = [];
  const toolSpawns = [];

  for (const line of lines) {
    let row;
    try { row = JSON.parse(line); }
    catch { continue; }

    const step = row.step ?? row.idx ?? row.seq ?? '?';
    const type = row.type ?? row.kind ?? row.event ?? '';
    const msg = row.message ?? row.content ?? row.summary ?? '';
    const role = row.role ?? row.actor ?? '';
    const agent = row.agent ?? row.subagent ?? row.model ?? '';
    const tool = row.tool ?? '';
    const text = (typeof msg === 'string' ? msg : JSON.stringify(msg));
    const snippet = text.length > 220 ? text.slice(0, 220) + '…' : text;
    const item = { step, type, role, agent, tool, snippet };

    if (type === 'prompt' || type === 'user_prompt' || role === 'user' || type === 'message') {
      userPrompts.push(item);
    } else if (type === 'summary' || type === 'assistant_summary' || type === 'final') {
      assistantSummaries.push(item);
    } else if (type === 'spawn' || type === 'tool' || (tool && tool.length > 0)) {
      toolSpawns.push(item);
    } else {
      if (!themesByStep[step]) themesByStep[step] = [];
      themesByStep[step].push(item);
    }
  }

  result[s.id] = {
    sessionDir: s.dir,
    startUTC: s.start,
    totalLines: lines.length,
    userPrompts,
    assistantSummaries,
    toolSpawns,
    otherByStep: themesByStep
  };
}

for (const [sid, data] of Object.entries(result)) {
  console.log(`\n========== SESSION ${sid} (${data.sessionDir}, ${data.startUTC}) ==========`);
  console.log(`Lines in log: ${data.totalLines}`);
  console.log(`User prompts (${data.userPrompts.length}):`);
  data.userPrompts.forEach((p, i) => {
    console.log(`  • [step ${p.step}] role=${p.role} agent=${p.agent}: ${p.snippet}`);
  });
  console.log(`Assistant summaries (${data.assistantSummaries.length}):`);
  data.assistantSummaries.forEach((p, i) => {
    console.log(`  • [step ${p.step}] type=${p.type}: ${p.snippet}`);
  });
  console.log(`Tool spawns (${data.toolSpawns.length}):`);
  data.toolSpawns.slice(0, 30).forEach((p, i) => {
    console.log(`  • [step ${p.step}] tool=${p.tool} agent=${p.agent}: ${p.snippet}`);
  });
  if (data.toolSpawns.length > 30) console.log(`  …(+${data.toolSpawns.length - 30} more tool spawns)`);
  console.log(`Other steps (${Object.keys(data.otherByStep).length}):`);
  for (const [step, items] of Object.entries(data.otherByStep).slice(0, 8)) {
    console.log(`  step ${step} → ${items.length} event(s); first: ${items[0]?.snippet || '?'}`);
  }
}
