// logs/grab_firstprompts.mjs
import fs from 'fs';
import path from 'path';

const base = path.join(process.env.USERPROFILE, '.config', 'manicode', 'projects', 'SyxBridge_Live', 'chats');
const sessions = [
  '2026-07-05T15-16-59.312Z',
  '2026-07-05T18-10-10.431Z',
  '2026-07-05T21-45-10.153Z'
];

for (const s of sessions) {
  console.log('=== ' + s + ' ===');
  try {
    const metaPath = path.join(base, s, 'chat-meta.json');
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    console.log('messageCount=' + meta.messageCount);
    console.log('firstPrompt=' + meta.firstPrompt);
    console.log('messagesSize=' + meta.messagesSize);
  } catch (e) {
    console.log('meta-err ' + e.message);
  }
  try {
    const msgPath = path.join(base, s, 'chat-messages.json');
    const m = JSON.parse(fs.readFileSync(msgPath, 'utf8'));
    const arr = Array.isArray(m) ? m : (m.messages || []);
    console.log('total-msg=' + arr.length);
    const userMsgs = arr.filter(x => x && (x.role === 'user' || x.type === 'user' || x.role === 'human')).slice(0, 6);
    userMsgs.forEach((u, i) => {
      const txt = typeof u.content === 'string'
        ? u.content
        : (Array.isArray(u.content) ? u.content.map(c => c.text || '').join(' ') : JSON.stringify(u.content || ''));
      console.log('U' + (i + 1) + ': ' + String(txt).slice(0, 200));
    });
    console.log('--- last 2 messages ---');
    arr.slice(-2).forEach((x, i) => {
      const t = typeof x.content === 'string'
        ? x.content.slice(0, 160)
        : (Array.isArray(x.content) ? x.content.map(c => c.text || '').join(' ').slice(0, 160)
          : (typeof x.type === 'string' ? 'type=' + x.type : '?'));
      console.log('T' + (i + 1) + ': ' + t);
    });
  } catch (e) {
    console.log('msg-err ' + e.message);
  }
}
