// logs/extract_log_themes.mjs
// Robust extractor: streams all 3 log.jsonl, extracts event topics by msg / data shape.
import fs from 'fs';
import path from 'path';

const base = path.join(process.env.USERPROFILE, '.config', 'manicode', 'projects', 'SyxBridge_Live', 'chats');
const sessions = [
  { id: 'S1', dir: '2026-07-05T15-16-59.312Z', start: '15:16 UTC' },
  { id: 'S2', dir: '2026-07-05T18-10-10.431Z', start: '18:10 UTC' },
  { id: 'S3', dir: '2026-07-05T21-45-10.153Z', start: '21:45 UTC' }
];

const TOPIC_MAP = {
  'send-message': 'user→assistant prompt dispatch',
  'send-user-message': 'user message routed',
  'start-agent': 'sub-agent spawn (plan/think)',
  'spawn-agents': 'sub-agent spawn(s)',
  'tool-call': 'tool invocation',
  'tool-result': 'tool result received',
  'stream-chunk': 'llm streaming chunk',
  'stream-end': 'llm stream ended',
  'stream-start': 'llm stream started',
  'message-save': 'message persisted',
  'stream-error': 'llm stream errored',
  'kill-session': 'session ended',
  'session-end': 'session lifecycle',
  'session-start': 'session opened',
  'persist-message': 'chat-message persisted',
  'response-error': 'error response emitted'
};

for (const s of sessions) {
  const logPath = path.join(base, s.dir, 'log.jsonl');
  const raw = fs.readFileSync(logPath, 'utf8');
  const lines = raw.split(/\r?\n/).filter(Boolean);

  const buckets = {};          // msg-class → count
  const agents = {};           // data.runConfig.agent → count
  const promptLengths = [];    // numeric promptLength
  const fingerprintEvents = [];
  const sampleMsgs = [];       // first 6 distinct msg texts
  const seenMsgs = new Set();
  const errorsOrWarns = [];

  for (const line of lines) {
    let row;
    try { row = JSON.parse(line); } catch { continue; }
    const msg = (row.msg || '').toString();
    const level = row.level || '';
    const data = row.data || {};

    // event class: anything in brackets like [send-message]
    const m = msg.match(/^\[([^\]]+)\]/);
    const evt = m ? m[1] : (msg || '<no-msg>');
    buckets[evt] = (buckets[evt] || 0) + 1;

    if (data.runConfig && data.runConfig.agent) {
      const a = data.runConfig.agent;
      agents[a] = (agents[a] || 0) + 1;
      if (typeof data.runConfig.promptLength === 'number') {
        promptLengths.push(data.runConfig.promptLength);
      }
    }
    if (data.fingerprintType || data.fingerprintId || data.isInitialConnection !== undefined) {
      if (fingerprintEvents.length < 5) {
        fingerprintEvents.push({ msg, fpType: data.fingerprintType, fpId: data.fingerprintId, isInit: data.isInitialConnection });
      }
    }
    if (!seenMsgs.has(msg) && msg) {
      seenMsgs.add(msg);
      if (sampleMsgs.length < 8) {
        sampleMsgs.push(`${level} ${msg} → ${truncate(JSON.stringify(data), 140)}`);
      }
    }
    if (level === 40 || level === 50 || level === 'warn' || level === 'error') {
      if (errorsOrWarns.length < 10) errorsOrWarns.push(`${level} ${msg} ${truncate(JSON.stringify(data), 200)}`);
    }
  }

  console.log(`\n========== SESSION ${s.id}  (${s.dir}, started ${s.start}) ==========`);
  console.log(`Lines total: ${lines.length}`);

  console.log(`\nEvent-Klassen (Top 12):`);
  const sortedEvents = Object.entries(buckets).sort((a, b) => b[1] - a[1]).slice(0, 12);
  for (const [evt, cnt] of sortedEvents) {
    const cat = TOPIC_MAP[evt] ? `→ ${TOPIC_MAP[evt]}` : '';
    console.log(`  • [${evt}] × ${cnt}  ${cat}`);
  }

  console.log(`\nAgenten (runConfig.agent):`);
  for (const [a, cnt] of Object.entries(agents).sort((a, b) => b[1] - a[1])) {
    console.log(`  • ${a} × ${cnt}`);
  }

  console.log(`\nPrompt-Lengths (${promptLengths.length} prompts):`);
  if (promptLengths.length) {
    const sorted = [...promptLengths].sort((a, b) => a - b);
    const min = sorted[0], max = sorted[sorted.length - 1];
    const median = sorted[Math.floor(sorted.length / 2)];
    const avg = Math.round(sorted.reduce((s, x) => s + x, 0) / sorted.length);
    console.log(`  • min=${min}  median=${median}  avg=${avg}  max=${max}`);
    console.log(`  • bucket <50 chars: ${sorted.filter(x => x < 50).length}`);
    console.log(`  • bucket 50-200 chars: ${sorted.filter(x => x >= 50 && x < 200).length}`);
    console.log(`  • bucket 200-1000 chars: ${sorted.filter(x => x >= 200 && x < 1000).length}`);
    console.log(`  • bucket ≥1000 chars: ${sorted.filter(x => x >= 1000).length}`);
  } else {
    console.log(`  • (keine runConfig.promptLength Felder)`);
  }

  console.log(`\nFingerprint / Init events:`);
  fingerprintEvents.forEach((f, i) => {
    console.log(`  • ${i + 1}: fp=${f.fpType}/${f.fpId}  init=${f.isInit}  msg=${f.msg}`);
  });

  console.log(`\nSample distinct msgs (max 8):`);
  sampleMsgs.forEach((m, i) => console.log(`  • ${i + 1}: ${m}`));

  if (errorsOrWarns.length) {
    console.log(`\nWarn/Error events (max 10):`);
    errorsOrWarns.forEach((e, i) => console.log(`  • ${i + 1}: ${e}`));
  }
}

function truncate(s, n) {
  const str = String(s);
  return str.length > n ? str.slice(0, n) + '…' : str;
}
