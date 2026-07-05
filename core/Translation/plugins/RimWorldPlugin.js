/**
 * RimWorldPlugin – GamePlugin for RimWorld mods.
 *
 * Format: .xml files with nested XML tags
 * Escaping: XML entity escaping (&amp;, &lt;, &gt;, &quot;, &apos;)
 * Validation: Tag balance, attribute preservation
 * Prompts: Sci-fi, survival tone
 * Headers: XML declaration
 *
 * Adapter-Hooks: RW-1..RW-13 implementiert (2026-07-03).
 * Basierend auf PLAN_RIMWORLD.md + RimWorld Wiki Forschung.
 *
 * CHANGELOG-Ref: [CL:RIMWORLD-ADAPTER]
 */

const GamePlugin = require('./GamePlugin');
const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');
const os = require('os');
const { escXml } = require('../../utils/string-utils');

class RimWorldPlugin extends GamePlugin {

  // ═══ GamePlugin overrides (format-specific hooks) ════════════════════

  /**
   * Serialize a translated string back into XML format.
   * RimWorld: XML-escaped text node value.
   */
  serializeTranslation(translated, entry) {
    const escaped = escXml(translated || '');
    if (entry && entry.key) {
      return `<${entry.key}>${escaped}</${entry.key}>`;
    }
    return escaped;
  }

  /**
   * Extract the plain text value from an XML fragment.
   * Strip XML entities back to characters.
   */
  extractTextValue(rawValue) {
    return String(rawValue || '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, '\'')
      .trim();
  }

  /**
   * RimWorld-specific file syntax validation.
   * v0.26 Phase 4: per-tag balance check + existing global tags + line count.
   * Per-tag balance catches structural breakage that global counts miss
   * (e.g. a missing </ThingDef> while another <ThingDef> opens).
   */
  validateFileSyntax(sourceContent, targetContent) {
    const issues = [];

    // ── Per-tag balance ─────────────────────────────────────────────────
    // For each unique tag name, source and target must have equal counts of
    // <Tag> openers and </Tag> closers. Self-closing tags are ignored.
    // Strip XML comments before counting — tags inside <!-- --> are not real structure.
    const stripComments = (t) => t.replace(/<!--[\s\S]*?-->/g, '');
    const tagBalance = (text) => {
      text = stripComments(text);
      const map = {};
      const re = /<(\/?)([A-Za-z0-9_.-]+)(?:\s[^>]*?)?(\/?)>/g;
      let m;
      while ((m = re.exec(text)) !== null) {
        const isClose = m[1] === '/';
        const tagName = m[2];
        if (m[3] === '/') continue; // skip self-closing
        const key = (isClose ? '/' : '') + tagName;
        map[key] = (map[key] || 0) + 1;
      }
      return map;
    };

    // Self-balance check: each tag must have equal openers and closers within the SAME file.
    // Catches missing </ThingDef> even when source === target (same imbalanced XML).
    const checkSelfBalance = (text, label) => {
      const bal = tagBalance(text);
      const tagNames = new Set();
      for (const k of Object.keys(bal)) {
        if (k.startsWith('/')) tagNames.add(k.substring(1));
        else tagNames.add(k);
      }
      for (const tag of tagNames) {
        const opens = bal[tag] || 0;
        const closes = bal['/' + tag] || 0;
        if (opens !== closes) {
          issues.push(`CLOSING_TAG_MISMATCH: <${tag}> ${label} opens=${opens} closes=${closes}`);
        }
      }
    };
    checkSelfBalance(sourceContent, 'source');
    checkSelfBalance(targetContent, 'target');

    // Cross-file balance: source and target must have equal counts per tag.
    const srcBal = tagBalance(sourceContent);
    const tgtBal = tagBalance(targetContent);
    const allKeys = new Set([...Object.keys(srcBal), ...Object.keys(tgtBal)]);
    for (const k of allKeys) {
      if ((srcBal[k] || 0) !== (tgtBal[k] || 0)) {
        issues.push(`TAG_BALANCE_MISMATCH: ${k} source=${srcBal[k] || 0} target=${tgtBal[k] || 0}`);
      }
    }

    // ── Global tag count (legacy fallback) ──────────────────────────────
    const sourceTags = (sourceContent.match(/<[A-Za-z]/g) || []).length;
    const targetTags = (targetContent.match(/<[A-Za-z]/g) || []).length;
    if (sourceTags !== targetTags) {
      issues.push(`TAG_COUNT_MISMATCH: source=${sourceTags} target=${targetTags}`);
    }

    // ── Closing-tag count ───────────────────────────────────────────────
    const sourceClosing = (sourceContent.match(/<\//g) || []).length;
    const targetClosing = (targetContent.match(/<\//g) || []).length;
    if (sourceClosing !== targetClosing) {
      issues.push(`CLOSING_TAG_MISMATCH: source=${sourceClosing} target=${targetClosing}`);
    }

    // ── Line count sanity ───────────────────────────────────────────────
    const sourceLines = sourceContent.split('\n').length;
    const targetLines = targetContent.split('\n').length;
    const lineDiff = Math.abs(sourceLines - targetLines);
    if (lineDiff > Math.max(5, sourceLines * 0.2)) {
      issues.push(`LINE_COUNT_DIFF: source=${sourceLines} target=${targetLines}`);
    }

    return {
      valid: issues.length === 0,
      issues,
      keyCount: { source: sourceTags, target: targetTags }
    };
  }

  /**
   * RimWorld placeholder regex.
   * RimWorld uses XML tags and {0}-style placeholders.
   * Note: XML tags like <ThingDefs>, <li> are structural and should NOT be
   * shielded (they are part of the file format, not translatable content).
   * Only inline placeholders within text values need shielding.
   */
  getPlaceholderRegex() {
    return /\{[^}]+}|\$[A-Za-z0-9_]+|%(?:\w+\$)?[dsf]/g;
  }

  /**
   * RimWorld-specific: validate tag balancing.
   */
  validateTranslation(source, target) {
    const srcOpen = (String(source || '').match(/<[A-Za-z]/g) || []).length;
    const tgtOpen = (String(target || '').match(/<[A-Za-z]/g) || []).length;
    if (srcOpen !== tgtOpen) {
      return { ok: false, reason: 'unbalanced_tags' };
    }
    return { ok: true, reason: '' };
  }

  /**
   * RimWorld-specific LLM prompt context.
   */
  getPromptContext() {
    return {
      gameName: 'RimWorld',
      styleGuide: 'Use a clinical, survival-focused tone. Technical descriptions should be precise. Faction lore should feel gritty and post-apocalyptic.',
      rules: [
        'PRESERVE XML TAGS: Keep all XML tags like <ThingDefs>, <li>, <label> EXACTLY unchanged.',
        'PRESERVE PLACEHOLDERS: Keep {0}, $VAR EXACTLY unchanged.',
        'FORMAT: Respond ONLY with translated text values. No XML tags, no explanations.'
      ]
    };
  }

  /**
   * RimWorld-specific path rules.
   */
  getPathRules() {
    return {
      'Defs/':       'translate',
      'Languages/':  'translate',
      'Patches/':    'translate',
    };
  }

  /**
   * RimWorld V71+: XML declaration header.
   */
  getFileHeader(_filePath, _version) {
    return '<?xml version="1.0" encoding="utf-8"?>\n';
  }

  // ═══ RW-2: parseMetadata — About.xml parsen ════════════════════════

  getMetadataFileName() {
    return 'About.xml';
  }

  parseMetadata(content) {
    if (!content) return { name: 'Unknown', author: 'Unknown', packageId: '', supportedVersions: [], description: '' };
    const getTag = (tag) => {
      const m = content.match(new RegExp('<' + tag + '>([\\s\\S]*?)<\\/' + tag + '>'));
      return m ? m[1].trim() : '';
    };
    const versions = [];
    const versionRegex = /<li>([^<]+)<\/li>/g;
    const versionBlock = content.match(/<supportedVersions>([\s\S]*?)<\/supportedVersions>/);
    if (versionBlock) {
      let vm;
      while ((vm = versionRegex.exec(versionBlock[1])) !== null) {
        const v = vm[1].trim();
        if (v) versions.push(v);
      }
    }
    const creditMatch = content.match(/<!--\\s*SyxBridge/);
    return {
      name: getTag('name') || 'Unknown',
      author: getTag('author') || 'Unknown',
      packageId: getTag('packageId') || '',
      supportedVersions: versions,
      description: getTag('description') || '',
      hasSyxBridgeCredit: !!creditMatch
    };
  }

  // ═══ RW-3: formatMetadata — Objekt → About.xml ══════════════════════

  formatMetadata(infoObj) {
    const v = { name: '', author: '', packageId: '', supportedVersions: [], description: '', ...infoObj };
    const versionsXml = (v.supportedVersions || []).map(ver => '      <li>' + escXml(ver) + '</li>').join('\n');
    let xml = '<?xml version="1.0" encoding="utf-8"?>\n<ModMetaData>\n' +
      '  <name>' + escXml(v.name) + '</name>\n' +
      '  <author>' + escXml(v.author) + '</author>\n' +
      '  <packageId>' + escXml(v.packageId) + '</packageId>\n' +
      '  <supportedVersions>\n' + versionsXml + '\n  </supportedVersions>\n' +
      '  <description>' + escXml(v.description) + '</description>\n';
    if (v._syxBridgeCredit) {
      // XML-Kommentare brauchen kein Entity-Escaping — raw einfügen
      xml += '  <!-- ' + v._syxBridgeCredit + ' -->\n';
    }
    xml += '</ModMetaData>\n';
    return xml;
  }

  // ═══ RW-4: getCoreModFolderName ══════════════════════════════════════

  getCoreModFolderName() {
    return 'SyxBridgeCore';
  }

  // ═══ RW-5: getCoreModMetadata ════════════════════════════════════════

  getCoreModMetadata(bridgeVersion) {
    const bv = bridgeVersion || this._getBridgeVersion();
    return this.formatMetadata({
      name: `SyxBridge Core v${bv}`,
      author: 'Vannon / SyxBridge',
      packageId: 'vannon.syxbridgecore',
      supportedVersions: ['1.5'],
      description: `SyxBridge v${bv} AI-uebersetzte Texte fuer RimWorld Mods. MUSS aktiviert sein.`
    });
  }

  _getBridgeVersion() {
    try { return require('../../package.json').releaseVersion || require('../../package.json').version; } catch (_) { return '0.0.0'; }
  }

  // ═══ RW-6: applyPatchModifications ═══════════════════════════════════

  applyPatchModifications(infoObj, targetLanguage) {
    const langTag = (targetLanguage || '').toUpperCase();
    const currentName = infoObj.name || '';
    if (currentName && langTag && !currentName.endsWith('[' + langTag + ']')) {
      infoObj.name = currentName + ' [' + langTag + ']';
    }
    // Credit NICHT in description — RimWorld rendert XML-Kommentare als sichtbaren Text.
    // Stattdessen separate Annotation, die formatMetadata() als eigenes XML-Element ausgibt.
    if (!infoObj._syxBridgeCredit) {
      infoObj._syxBridgeCredit = this.formatPatchNotice(targetLanguage);
    }
    return infoObj;
  }

  // ═══ RW-7–9: Backup/Version ═════════════════════════════════════════

  getBackupDirectoryName(originalName) {
    return `${originalName}_EN_BACKUP`;
  }

  isBackupDirectory(dirName) {
    return /_EN_BACKUP$/i.test(dirName);
  }

  isVersionDirectory(_dirName) {
    return false;
  }

  // ═══ RW-10–11: Override/Patch ════════════════════════════════════════

  getOverrideHeader(_versionDir) {
    return '';
  }

  formatPatchNotice(targetLanguage) {
    return `<!-- SyxBridge v${this._getBridgeVersion()} — ${targetLanguage} Translation — ${new Date().toISOString().substring(0, 10)} -->`;
  }

  // ═══ RW-12: getLauncherSettingsPath ══════════════════════════════════

  getLauncherSettingsPath() {
    const home = os.homedir();
    if (process.platform === 'win32') {
      const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
      return path.join(localAppData, 'Ludeon Studios', 'RimWorld by Ludeon Studios', 'Config', 'ModsConfig.xml');
    }
    if (process.platform === 'darwin') {
      return path.join(home, 'Library', 'Application Support', 'RimWorld', 'Config', 'ModsConfig.xml');
    }
    return path.join(home, '.config', 'unity3d', 'Ludeon Studios', 'RimWorld by Ludeon Studios', 'Config', 'ModsConfig.xml');
  }

  // ═══ RW-1: scanMod ══════════════════════════════════════════════════

  async scanMod(modDir) {
    const aboutXml = path.join(modDir, 'About', 'About.xml');
    try { await fsp.access(aboutXml); } catch (_) { return null; }

    const defsDir = path.join(modDir, 'Defs');
    const langsDir = path.join(modDir, 'Languages');
    let defCount = 0, langCount = 0;
    try {
      const entries = await fsp.readdir(defsDir, { withFileTypes: true });
      for (const e of entries) {
        if (e.isFile() && e.name.endsWith('.xml')) defCount++;
        else if (e.isDirectory()) { const sub = await fsp.readdir(path.join(defsDir, e.name)); defCount += sub.filter(f => f.endsWith('.xml')).length; }
      }
    } catch (_) { /* Defs/ optional */ }
    try {
      langCount = (await fsp.readdir(langsDir, { withFileTypes: true })).filter(e => e.isDirectory()).length;
    } catch (_) { /* Languages/ optional */ }

    let meta = {};
    try { meta = this.parseMetadata(await fsp.readFile(aboutXml, 'utf8')); } catch (_) { /* parse error */ }
    return {
      path: modDir,
      name: meta.name || path.basename(modDir),
      id: meta.packageId || path.basename(modDir),
      versions: meta.supportedVersions.length > 0 ? meta.supportedVersions : ['1.5'],
      hasTranslations: langCount > 0,
      defFileCount: defCount,
      languageCount: langCount
    };
  }

  // ═══ RW-16: GamePlugin Concrete Overrides ════════════════════════════

  getGameTerms() {
    return ['colonist', 'raid', 'caravan', 'trader', 'mechanoid', 'tribal', 'outlander'];
  }

  getLoreTerms() {
    return ['tribe', 'colony', 'faction', 'empire', 'outlander', 'mechanoid'];
  }

  getProperNounDenylist() {
    return new Set([
      'colonist', 'colonists', 'raider', 'raiders', 'trader', 'traders',
      'mechanoid', 'mechanoids', 'tribal', 'tribals', 'outlander', 'outlanders',
      'wanderer', 'wanderers', 'refugee', 'refugees', 'prisoner', 'prisoners',
      'settler', 'settlers', 'builder', 'builders', 'grower', 'growers',
      'miner', 'miners', 'researcher', 'researchers', 'crafter', 'crafters',
      'hunter', 'hunters', 'cook', 'cooks', 'doctor', 'doctors',
      'worker', 'workers', 'fighter', 'fighters', 'shooter', 'shooters',
      'melee', 'ranged', 'social', 'intellectual', 'animals', 'artistic',
      'medical', 'cooking', 'construction', 'mining', 'growing', 'crafting',
      'shooting', 'plants', 'animals', 'medicine', 'drug', 'drugs',
      'food', 'meal', 'meals', 'cloth', 'clothes', 'armor', 'armour', 'weapon', 'weapons',
      'wood', 'steel', 'plasteel', 'component', 'components', 'chemfuel',
      'silver', 'gold', 'uranium', 'jade', 'marble', 'granite', 'limestone',
      'slate', 'sandstone', 'cloth', 'leather', 'wool', 'fur',
      'power', 'electricity', 'battery', 'batteries', 'solar', 'wind', 'geothermal'
    ]);
  }

  getTranslationMetadataPattern() {
    return null;
  }

  // === v0.26 Phase 4 — Hierarchical hooks (Hierarchical XML Walker) ===

  /**
   * Per-entry DefType context — RimWorld-specific override.
   * Maps a parent tag chain to a DefType-specific translation hint.
   * @param {string} parentPath  Dot-joined ancestor tag chain (e.g. 'Defs.ThingDef')
   * @returns {string|null}
   */
  getDefTypeContext(parentPath) {
    if (!parentPath) return null;
    // Most-specific match wins (Backstory is checked before PawnKindDef so
    // nested backstory definitions stay classified correctly).
    if (parentPath.includes('BackstoryDef')) {
      return 'BackstoryDef (character backstory): narrative, gritty past-tense; first-person vignettes where appropriate.';
    }
    if (parentPath.includes('IncidentDef')) {
      return 'IncidentDef (game event): clinical, urgent tone conveying threat level.';
    }
    if (parentPath.includes('TraitDef')) {
      return 'TraitDef (personality trait): compact, evocative adjective.';
    }
    if (parentPath.includes('HediffDef')) {
      return 'HediffDef (health condition): clinical, medical tone.';
    }
    if (parentPath.includes('PawnKindDef')) {
      return 'PawnKindDef (character class/role): functional descriptive title; faction-tone appropriate.';
    }
    if (parentPath.includes('JobDef')) {
      return 'JobDef (work task): precise verb-led phrasing.';
    }
    if (parentPath.includes('ResearchProjectDef')) {
      return 'ResearchProjectDef (research tech): academic, precise tone.';
    }
    if (parentPath.includes('ThingDef')) {
      return 'ThingDef (item/object definition): clinical, descriptive nouns; avoid fluff.';
    }
    return null;
  }

  /**
   * Per-entry translatability filter — masks structural nodes that must NOT
   * be sent through the LLM even though the walker emits them as text leaves.
   * @param {object} entry
   * @returns {boolean}
   */
  isTranslatableEntry(entry) {
    if (!entry) return true;
    const key = String(entry.key || '').toLowerCase();
    const chain = Array.isArray(entry.parentTagChain) ? entry.parentTagChain.map(t => String(t).toLowerCase()) : [];
    const value = String(entry.value || '');

    // Internal IDs / hardcoded texture paths / colors / numeric stat fields
    // are NEVER user-facing content. They appear in mod XML as leaf text nodes
    // but translating them breaks refs and overwrites gameplay data.
    const INTERNAL_KEYS = new Set([
      'defname', 'texpath', 'color', 'marketvalue', 'mass', 'hitpoints',
      'techlevel', 'compatibilitytags', 'graphicdata', 'comps',
      'flammable', 'deteriorationrate', 'maxhitpoints', 'beauty',
      'worktobuild', 'worktomake', 'basetoxicity', 'basemelee',
      'armor', 'armorblunt', 'armorheat', 'armorsharp', 'armorelectric',
      'powerradius', 'powerusage', 'researchcost'
    ]);
    if (INTERNAL_KEYS.has(key)) return false;

    // <li> inside <supportedVersions> = version tag, not user-facing.
    if (key === 'li' && chain.includes('supportedversions')) return false;

    // Patches/: <Operation> tags are structural PatchOperation* XML,
    // not user-facing. Same for any child tags under xpath or match.
    const inPatchContext = chain.some(t => t === 'patch');
    if (key === 'operation' || key === 'xpath' || key === 'match' ||
        chain.some(t => /^patchoperation/i.test(t) || t === 'operation' || t === 'xpath' || t === 'match') ||
        (inPatchContext && key === 'value')) {
      return false;
    }

    // Pure-numeric leaf content (e.g. <MarketValue>15.0</MarketValue>, captured
    // before this point but not caught by INTERNAL_KEYS).
    if (/^[\d\.\-+eE]+$/.test(value.trim())) return false;

    return true;
  }

  // ═══ RW-14/15: Parser Format + File Classification ═══════════════════

  getParserFormat(filePath) {
    if (!filePath) return 'raw';
    const ext = String(filePath).split('.').pop().toLowerCase();
    if (ext === 'xml') return 'xml';
    return 'raw';
  }

  classifyFile(relativePath) {
    if (!relativePath) return 'UNKNOWN';
    const lowerPath = String(relativePath).toLowerCase();
    const parts = lowerPath.split(/[/\\]/);

    // About.xml — metadata
    if (parts.includes('about') && lowerPath.endsWith('about.xml')) return 'INFO_FILE';

    // Defs/ — XML definition files (translatable)
    if (parts.includes('defs')) {
      if (lowerPath.endsWith('.xml')) return 'XML_FILE';
      return 'ASSET';
    }

    // Languages/ — translation files (translatable)
    if (parts.includes('languages')) {
      if (lowerPath.endsWith('.xml')) return 'XML_FILE';
      return 'ASSET';
    }

    // Patches/ — XML patches (structural, NOT translatable)
    if (parts.includes('patches')) {
      if (lowerPath.endsWith('.xml')) return 'PATCH_FILE';
    }

    // Binary/asset files
    if (['.png', '.dds', '.bmp', '.jpg', '.ogg', '.wav', '.dll'].some(ext => lowerPath.endsWith(ext))) {
      return 'ASSET';
    }

    if (lowerPath.endsWith('.xml')) return 'XML_FILE';
    return 'UNKNOWN';
  }

  isTranslatableFile(relativePath, fileType) {
    const translatable = new Set(['XML_FILE']);
    return translatable.has(fileType);
  }

  getTranslationCredit() {
    return 'Translation by Vannon with SyxBridge';
  }

  // ═══ Defaults ════════════════════════════════════════════════════════

  getDefaultModRoot() {
    // 1. Env override (MOD_PATH/MOD_ROOT) — wie bei SongsOfSyxPlugin
    if (process.env.MOD_PATH || process.env.MOD_ROOT) {
      return process.env.MOD_PATH || process.env.MOD_ROOT;
    }
    // 2. GOG Galaxy (C:\GOG Games\RimWorld\Mods)
    if (process.platform === 'win32') {
      const gogPaths = [
        path.join('C:', 'GOG Games', 'RimWorld', 'Mods'),
        path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'GOG Galaxy', 'Games', 'RimWorld', 'Mods'),
        path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'GOG.com', 'RimWorld', 'Mods'),
      ];
      for (const p of gogPaths) {
        if (fs.existsSync(p)) return p;
      }
      // 3. Steam (letzter Fallback)
      const progFiles = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
      return path.join(progFiles, 'Steam', 'steamapps', 'common', 'RimWorld', 'Mods');
    }
    if (process.platform === 'darwin') {
      return path.join(os.homedir(), 'Library', 'Application Support', 'Steam', 'steamapps', 'common', 'RimWorld', 'Mods');
    }
    return path.join(os.homedir(), '.local', 'share', 'Steam', 'steamapps', 'common', 'RimWorld', 'Mods');
  }

  getWorkshopContentPath() {
    // 1. Env override (MOD_PATH/MOD_ROOT) — priorisiert
    if (process.env.MOD_PATH || process.env.MOD_ROOT) {
      return process.env.MOD_PATH || process.env.MOD_ROOT;
    }
    // 2. GOG (hat Steam-ähnliche Workshop-Struktur)
    if (process.platform === 'win32') {
      const gogWsPaths = [
        path.join('C:', 'GOG Games', 'RimWorld', 'steam', 'steamapps', 'workshop', 'content', '294100'),
        path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'GOG Galaxy', 'Games', 'RimWorld', 'steam', 'steamapps', 'workshop', 'content', '294100'),
      ];
      for (const p of gogWsPaths) {
        if (fs.existsSync(p)) return p;
      }
      // 3. Steam
      const progFiles = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
      return path.join(progFiles, 'Steam', 'steamapps', 'workshop', 'content', '294100');
    }
    return path.join(os.homedir(), '.local', 'share', 'Steam', 'steamapps', 'workshop', 'content', '294100');
  }
}

module.exports = RimWorldPlugin;
