#!/usr/bin/env node
/**
 * inventory-audio.js — Audio/*.mp3 → Audio/INDEX.md (Mood-Mapping)
 *
 * Replaces ffprobe (unavailable on this host) with a self-contained ID3v2.3/2.4
 * text-frame parser. Filename heuristics provide mood/recommendation when ID3
 * tags are absent.
 *
 * Usage:
 *   node core/tests/inventory-audio.js   # writes core/Audio/INDEX.md directly
 *
 * Output columns: # | File | Size | Title | Artist | Genre | Duration | BPM | Mood | Recommendation
 *
 * Limitations:
 *   - No waveform analysis; BPM is whatever the ID3 TBPM tag stored.
 *   - Mood/Recommendation are inferred — humans should verify by listening.
 */

'use strict';
const fs = require('fs');
const path = require('path');

// ───────── ID3v2 helpers ─────────
function syncSafeInt(buf, off) {
  return ((buf[off] & 0x7F) << 21) | ((buf[off+1] & 0x7F) << 14) |
         ((buf[off+2] & 0x7F) <<  7) |  (buf[off+3] & 0x7F);
}
function rawU32BE(buf, off) { return buf.readUInt32BE(off); }

// Genre code lookup (some common ones only; fallback to displayed text)
const GENRES = {
  0: 'Blues', 1: 'Classic Rock', 2: 'Country', 3: 'Dance', 4: 'Disco', 5: 'Funk',
  6: 'Grunge', 7: 'Hip-Hop', 8: 'Jazz', 9: 'Metal', 10: 'New Age', 11: 'Oldies',
  12: 'Other', 13: 'Pop', 14: 'R&B', 15: 'Rap', 16: 'Reggae', 17: 'Rock',
  18: 'Techno', 19: 'Industrial', 20: 'Alternative', 21: 'Ska', 22: 'Death Metal',
  23: 'Pranks', 24: 'Soundtrack', 25: 'Euro-Techno', 26: 'Ambient', 27: 'Trip-Hop',
  28: 'Vocal', 29: 'Jazz+Funk', 30: 'Fusion', 31: 'Trance', 32: 'Classical',
  33: 'Instrumental', 34: 'Acid', 35: 'House', 36: 'Game', 37: 'Sound Clip',
  38: 'Gospel', 39: 'Noise', 40: 'AlternRock', 41: 'Bass', 42: 'Soul', 43: 'Punk',
  44: 'Space', 45: 'Meditative', 46: 'Instrumental Pop', 47: 'Instrumental Rock',
  48: 'Ethnic', 49: 'Gothic', 50: 'Darkwave', 51: 'Techno-Industrial', 52: 'Electronic',
  53: 'Pop-Folk', 54: 'Eurodance', 55: 'Dream', 56: 'Southern Rock', 57: 'Comedy',
  58: 'Cult', 59: 'Gangsta', 60: 'Top 40', 61: 'Christian Rap', 62: 'Pop/Funk',
  63: 'Jungle', 64: 'Native American', 65: 'Cabaret', 66: 'New Wave', 67: 'Psychedelic',
  68: 'Rave', 69: 'Showtunes', 70: 'Trailer', 71: 'Lo-Fi', 72: 'Tribal', 73: 'Acid Punk',
  74: 'Acid Jazz', 75: 'Polka', 76: 'Retro', 77: 'Musical', 78: 'Rock & Roll',
  79: 'Hard Rock', 80: 'Folk', 81: 'Folk-Rock', 82: 'National Folk', 83: 'Swing',
  84: 'Fast Fusion', 85: 'Bebob', 86: 'Latin', 87: 'Revival', 88: 'Celtic',
  89: 'Bluegrass', 90: 'Avantgarde', 91: 'Gothic Rock', 92: 'Progressive Rock',
  93: 'Psychedelic Rock', 94: 'Symphonic Rock', 95: 'Slow Rock', 96: 'Big Band',
  97: 'Chorus', 98: 'Easy Listening', 99: 'Acoustic', 100: 'Humour', 101: 'Speech',
  102: 'Chanson', 103: 'Opera', 104: 'Chamber Music', 105: 'Sonata', 106: 'Symphony',
  107: 'Booty Bass', 108: 'Primus', 109: 'Porn Groove', 110: 'Satire', 111: 'Slow Jam',
  112: 'Club', 113: 'Tango', 114: 'Samba', 115: 'Folklore', 116: 'Ballad',
  117: 'Power Ballad', 118: 'Rhythmic Soul', 119: 'Freestyle', 120: 'Duet',
  121: 'Punk Rock', 122: 'Drum Solo', 123: 'A Cappella', 124: 'Euro-House',
  125: 'Dance Hall', 126: 'Goa', 127: 'Drum & Bass', 128: 'Club-House', 129: 'Hardcore',
  130: 'Terror', 131: 'Indie', 132: 'BritPop', 133: 'Negerpunk', 134: 'Polsk Punk',
  135: 'Beat', 136: 'Christian Gangsta Rap', 137: 'Heavy Metal', 138: 'Black Metal',
  139: 'Crossover', 140: 'Contemporary Christian', 141: 'Christian Rock',
  142: 'Merengue', 143: 'Salsa', 144: 'Thrash Metal', 145: 'Anime', 146: 'JPop',
  147: 'Synthpop'
};

const FRAMES = {
  TIT2: 'title', TPE1: 'artist', TALB: 'album', TCON: 'genre',
  TYER: 'year', TDRC: 'year', TDRL: 'year', TBPM: 'bpm',
  TPE2: 'albumArtist', TPUB: 'publisher', TCOM: 'composer', COMM: 'comment'
};

function decodeText(buf, start, size) {
  if (size < 1) return '';
  const enc = buf[start];
  let off = start + 1, end = start + size;
  if (enc === 0) {
    while (off < end && buf[off] !== 0) off++; end = off; off = start + 1;
    return buf.slice(off, end).toString('latin1');
  } else if (enc === 1 || enc === 2) {
    // enc=1 UTF-16LE (with optional BOM); enc=2 UTF-16BE (no BOM). Branch to avoid byte-swap on real BE files.
    const isBE = (enc === 2);
    if (!isBE && off + 1 < end && buf[off] === 0xFF && buf[off+1] === 0xFE) off += 2;
    while (off + 1 < end && !(buf[off] === 0 && buf[off+1] === 0)) off += 2;
    const encBuf = isBE ? 'utf16be' : 'utf16le';
    return buf.slice(start + 1 + (!isBE && buf[start+1] === 0xFF ? 2 : 0), off).toString(encBuf).replace(/^\uFEFF/, '');
  } else if (enc === 3) {
    while (off < end && buf[off] !== 0) off++; end = off;
    return buf.slice(start + 1, end).toString('utf8');
  }
  return '';
}

function normalizeGenre(raw) {
  if (!raw) return '';
  const m = raw.match(/^\((\d+)\)/);
  if (m) return GENRES[+m[1]] || raw;
  if (/^RX$|^CR$/.test(raw)) return raw; // Remix/Cover markers
  return raw;
}

function parseId3v2(file) {
  const fd = fs.openSync(file, 'r');
  const head = Buffer.alloc(10);
  fs.readSync(fd, head, 0, 10, 0);
  if (head.slice(0, 3).toString('ascii') !== 'ID3') { fs.closeSync(fd); return null; }
  const version = `${head[3]}.${head[4]}`;
  const isV24 = head[3] >= 4;
  const tagSize = syncSafeInt(head, 6);
  // Defense-in-depth: cap to 16 MB. Spec allows up to 256 MB; our MP3s are <5 MB so 16 MB is ample.
  if (tagSize > 16 * 1024 * 1024 || tagSize < 0) { fs.closeSync(fd); return null; }
  const body = Buffer.alloc(tagSize);
  fs.readSync(fd, body, 0, tagSize, 10);
  fs.closeSync(fd);

  const result = { id3v2: version };
  let off = 0;
  while (off + 10 <= tagSize) {
    const fId = body.slice(off, off + 4).toString('ascii');
    if (fId.charCodeAt(0) === 0) break;
    const fSize = isV24 ? syncSafeInt(body, off + 4) : rawU32BE(body, off + 4);
    // Per-frame size defense (reviewer bullet #2): even bounded tagSize can claim a huge single frame.
    if (fSize < 0 || fSize > 64 * 1024 || fSize > tagSize - off - 10) break;
    if (FRAMES[fId]) {
      const val = decodeText(body, off + 10, fSize);
      if (val) result[FRAMES[fId]] = fId === 'TCON' ? normalizeGenre(val) : val;
    }
    off += 10 + fSize;
  }
  return result;
}

// ───────── Filename heuristics ─────────
const MOOD = [
  { rx: /Turbine_Overdrive|Iron_Pulse_Requiem|The_Final_Boss_Sprint|Veni_Sanctus_Machina/, mood: 'EPIC/BOSS' },
  { rx: /Im_Takt_der_Turbine|Sturm.*Arkade|Gewitter_und_Stahl/, mood: 'TENSE/COMBAT' },
  { rx: /Quest_Complete|High_Score_Secured|Gloria_Victoria|Last_Gate_Opened|Dawn_of_the_First_Gate/, mood: 'TRIUMPH' },
  { rx: /One_Coin_Left/, mood: 'TENSION LAST-LIFE' },
  { rx: /Broken_Minute/, mood: 'BROKEN/RUPTURE' },
  { rx: /Schrei_nach_reiner/, mood: 'ANGUISH' },
  { rx: /Zwischen_Null_und_Eins|Ewigkeit_brennt|Der_Gipfel_ruft|When_the_Logic_Ends|Beneath_the_Iron_Crown/, mood: 'REFLECTIVE' }
];

const RECS = {
  'EPIC/BOSS':        'TRANSLATE phase',
  'TENSE/COMBAT':     'TRANSLATE or QA (combat)',
  'TRIUMPH':          'SAVE phase',
  'TENSION LAST-LIFE':'MiniGame One-Coin-Left',
  'BROKEN/RUPTURE':   'Broken_Minute interrupt (>5% errorRate or 3+ MiniGame misses)',
  'ANGUISH':          'QA phase (high-pressure reflective)',
  'REFLECTIVE':       'IDLE phase'
};

function moodOf(f) { for (const m of MOOD) if (m.rx.test(f)) return m.mood; return '?'; }
function recOf(f, mood) {
  if (/Quest_Complete/.test(f)) return 'Boot-Screen / Intro + MiniGame Run/Practice End + SAVE';
  if (/High_Score_Secured/.test(f)) return 'MiniGame Run/Practice End + SAVE';
  if (/One_Coin_Left/.test(f)) return 'MiniGame One-Coin-Left + SAVE';
  if (/Broken_Minute/.test(f)) return 'MiniGame 3-miss/6s + Pipeline errorRate>5%';
  return RECS[mood] || '?';
}

// ───────── Inventory + render ─────────
// Anchor to script location so invocation works from any cwd (e.g. cd scripts && node inventory-audio.js).
const audioDir = path.resolve(__dirname, '..', 'Audio');
const files = fs.readdirSync(audioDir).filter(f => f.endsWith('.mp3')).sort();

const rows = files.map(f => {
  const full = path.join(audioDir, f);
  const stat = fs.statSync(full);
  const id3 = parseId3v2(full) || {};
  const mood = moodOf(f);
  return {
    file: f, kb: Math.round(stat.size / 1024),
    title: id3.title || '—',
    artist: id3.artist || '—',
    genre: id3.genre || '—',
    bpm: id3.bpm || '—',
    mood,
    rec: recOf(f, mood)
  };
});

const NOW = new Date().toISOString().slice(0, 10);

let m = '';
m += `# Audio/INDEX.md — Soundtrack Mood-Mapping\n\n`;
m += `> Inventory of \`./Audio/*.mp3\` generated by \`node scripts/inventory-audio.js\` on **${NOW}**.\n`;
m += `> ffprobe/ffmpeg were not available on this host, so this toolchain uses a self-contained Node ID3v2 parser\n`;
m += `> plus filename-keyword heuristics. **BPM values come from the ID3 \`TBPM\` tag if tagged, otherwise \`—\`.**\n`;
m += `> Mood / Recommendation are *inferred*, not waveform-measured — humans should verify by listening.\n\n`;

m += `## Overview table\n\n`;
m += `| # | File | Size (KB) | Title (ID3) | Artist (ID3) | Genre (ID3) | BPM | Mood | Recommendation |\n`;
m += `|---|------|----------:|---|---|---|---:|------|----------------|\n`;
rows.forEach((r, i) => {
  m += `| ${i+1} | \`${r.file}\` | ${r.kb} | ${r.title} | ${r.artist} | ${r.genre} | ${r.bpm} | ${r.mood} | ${r.rec} |\n`;
});

m += `\n## Cluster summary\n\n`;
m += `### IDLE — Reflective\n`;
rows.filter(r => r.mood === 'REFLECTIVE').forEach(r => { m += `- \`${r.file}\` — *${r.title}* (Genre: ${r.genre})\n`; });

m += `\n### TRANSLATE — Boss / Combat\n`;
rows.filter(r => r.mood === 'EPIC/BOSS' || r.mood === 'TENSE/COMBAT').forEach(r => { m += `- \`${r.file}\` — *${r.title}*\n`; });

m += `\n### QA — Anguish / High-Pressure\n`;
rows.filter(r => r.mood === 'ANGUISH').forEach(r => { m += `- \`${r.file}\` — *${r.title}*\n`; });

m += `\n### SAVE — Triumph / Achievement\n`;
rows.filter(r => r.mood === 'TRIUMPH').forEach(r => { m += `- \`${r.file}\` — *${r.title}*\n`; });

m += `\n### MiniGame-Event specific (one-shot SFX, not BGM)\n`;
rows.filter(r => /MiniGame/.test(r.rec) && !/Broken_Minute/.test(r.file) || /One_Coin_Left/.test(r.file)).forEach(r => { m += `- \`${r.file}\` — *${r.title}* (${r.rec})\n`; });

m += `\n### Broken_Minute interrupt track\n`;
rows.filter(r => /Broken_Minute/.test(r.file)).forEach(r => { m += `- \`${r.file}\` — *${r.title}* (${r.rec})\n`; });

m += `\n## Cross-check vs \`audio-engine.js\` MODE_PLAYLISTS\n`;
m += `Compare this table with the playlists in \`core/GUI/public/modules/audio-engine.js\` (MODE_PLAYLISTS constant):\n\n`;
m += `- **IDLE** should match REFLECTIVE cluster.\n`;
m += `- **TRANSLATE** should match EPIC/BOSS + TENSE/COMBAT.\n`;
m += "- **QA** should match ANGUISH (currently small - only Schrei_nach_reiner_Kraft (1)).\n";
m += `- **SAVE** should match TRIUMPH.\n\n`;

m += `## Open follow-ups\n`;
const bpmMissing = rows.filter(r => r.bpm === '—');
m += `- [ ] BPM detection: ${bpmMissing.length} of ${rows.length} tracks lack an ID3 TBPM tag. Add \`aubio\` (CLI) for waveform-based tempo extraction, or \`music-metadata\` npm package for fuller metadata.\n`;
m += `- [ ] Listening verification: re-tag Mood/Recommendation columns after a manual listen pass.\n`;
m += `- [ ] Genre tag filling: ID3 \`TCON\` is currently empty for most tracks — encode genre at upload time.\n`;
m += `- [ ] Re-run \`node scripts/inventory-audio.js\` whenever \`Audio/\` gains new files.\n`;

const indexPath = path.join(audioDir, 'INDEX.md');
fs.writeFileSync(indexPath, m, 'utf-8');
console.log(`[inventory-audio] Wrote ${indexPath} (${rows.length} tracks, ${Math.round(m.length / 1024)}KB)`);
