import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const INDEX_HTML = path.join(ROOT, 'index.html');

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(p));
    else if (/\.(js|mjs|css)$/.test(entry.name)) out.push(p);
  }
  return out;
}

const files = [];
if (fs.existsSync(INDEX_HTML)) files.push(INDEX_HTML);
files.push(...walkFiles(SRC_DIR));

let boxCount = 0;
let fenceCount = 0;
let dotsCount = 0;
let startLoopPatches = 0;
let mainSceneLights = 0;
let studioLights = 0;
const hexLeaks = [];
let mergedText = '';

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const txt = fs.readFileSync(file, 'utf8');
  mergedText += '\n' + txt;
  const lines = txt.split(/\r?\n/);

  lines.forEach((line, idx) => {
    if (line.includes('BoxGeometry')) boxCount++;
    if (/^```/.test(line)) fenceCount++;
    if (/\/\/\s*\.\.\./.test(line)) dotsCount++;
    if (/startLoop\s*=/.test(line)) startLoopPatches++;

    if (rel !== 'src/geo/palette.js') {
      const sanitized = line.replace(/#(?:hud|btn|cm|pl|lab|insp|res|err|stage|data|mach|pp)[-\w]*/g, '');
      const matches = sanitized.match(/#[0-9a-fA-F]{6}\b|(?<![-#\w])#[0-9a-fA-F]{3}(?![\w-])/g);
      if (matches) {
        hexLeaks.push(`${rel}:${idx + 1} -> ${matches.join(', ')}`);
      }
    }
  });

  if (rel === 'src/main.js' || rel.startsWith('src/render/')) {
    const lightMatches = txt.match(/new\s+(?:THREE\.)?(DirectionalLight|HemisphereLight|PointLight|SpotLight|AmbientLight)\b/g);
    if (lightMatches) mainSceneLights += lightMatches.length;
  }
  if (rel.startsWith('src/studio/')) {
    const lightMatches = txt.match(/new\s+(?:THREE\.)?(DirectionalLight|HemisphereLight|PointLight|SpotLight|AmbientLight)\b/g);
    if (lightMatches) studioLights += lightMatches.length;
  }
}

const FEATURE_MARKERS = [
  ['hud-onboard', 1],
  ['plStartOnboard', 3],
  ['goalZh', 5],
  ['getFinalGrade', 2],
  ['resetAll', 2],
  ['uiShowResult', 2],
  ['auVoiceQueue', 2],
  ['pinchSpan', 2],
  ['UI_WHY_DEFS', 3],
  ['weightFor', 3],
  ['hud-result', 3],
  ['player:process', 6],
  ['ai:work', 1],
  ['AU_TIMBRE', 2]
];

const missingFeatures = [];
for (const [marker, minCount] of FEATURE_MARKERS) {
  const re = new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
  const hits = mergedText.split('\n').filter((l) => re.test(l)).length;
  if (hits < minCount) missingFeatures.push(`${marker} (${hits} < ${minCount})`);
}

const EDU_MACHINES = ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp'];
const KID_FORBIDDEN_RE = /kPa|MPa|kN|rpm|偏心激振|力矩|阻尼|比压|惯性|抗倾覆|\b(?:GB|JGJ|ISO)\b/i;
const PRO_STD_RE = /\b(?:GB|JGJ|ISO)\s*[-/]?\s*\d/i;

const eduErrors = [];
let kidCount = 0;
let proCount = 0;
try {
  const { KID_CARDS, KID_TOTAL_STICKERS } = await import(pathToFileURL(path.join(ROOT, 'src/ui/kidCardsData.js')).href);
  const { GAME_DATA } = await import(pathToFileURL(path.join(ROOT, 'src/ui/data.js')).href);

  if (KID_TOTAL_STICKERS !== 24) {
    eduErrors.push(`KID_TOTAL_STICKERS must be 24, got ${KID_TOTAL_STICKERS}`);
  }
  if (!Array.isArray(KID_CARDS) || KID_CARDS.length !== 24) {
    eduErrors.push(`KID_CARDS.length must be 24, got ${Array.isArray(KID_CARDS) ? KID_CARDS.length : typeof KID_CARDS}`);
  } else {
    kidCount = KID_CARDS.length;
    const machCounts = Object.fromEntries(EDU_MACHINES.map((m) => [m, 0]));
    const stickerIds = new Set();
    for (const c of KID_CARDS) {
      const id = c?.id || '(unknown)';
      if (!EDU_MACHINES.includes(c?.machine)) {
        eduErrors.push(`kid card ${id}: invalid machine "${c?.machine}"`);
      } else {
        machCounts[c.machine]++;
      }
      if (typeof c?.title !== 'string' || c.title.length === 0 || c.title.length > 8) {
        eduErrors.push(`kid card ${id}: title.length must be 1..8, got ${c?.title?.length}`);
      }
      if (typeof c?.body !== 'string' || c.body.length === 0 || c.body.length > 35) {
        eduErrors.push(`kid card ${id}: body.length must be 1..35, got ${c?.body?.length}`);
      }
      const kidText = [
        c?.title,
        c?.body,
        c?.voiceText,
        c?.quiz?.question,
        ...(Array.isArray(c?.quiz?.options) ? c.quiz.options.flatMap((o) => [o?.label, o?.hint]) : []),
        c?.sticker?.name
      ]
        .filter(Boolean)
        .join(' ');
      const badTerm = kidText.match(KID_FORBIDDEN_RE);
      if (badTerm) {
        eduErrors.push(`kid card ${id}: forbidden term "${badTerm[0]}"`);
      }
      const opts = c?.quiz?.options;
      if (!Array.isArray(opts) || opts.length !== 2) {
        eduErrors.push(`kid card ${id}: quiz must have 2 options`);
      } else {
        const okCount = opts.filter((o) => o?.ok === true).length;
        const badCount = opts.filter((o) => o?.ok === false).length;
        if (okCount !== 1 || badCount !== 1) {
          eduErrors.push(`kid card ${id}: quiz options must have 1 ok===true and 1 ok===false`);
        }
      }
      const sid = c?.sticker?.id;
      if (typeof sid !== 'string' || !sid) {
        eduErrors.push(`kid card ${id}: missing sticker.id`);
      } else if (stickerIds.has(sid)) {
        eduErrors.push(`kid card ${id}: duplicate sticker.id "${sid}"`);
      } else {
        stickerIds.add(sid);
      }
    }
    for (const m of EDU_MACHINES) {
      if (machCounts[m] !== 3) {
        eduErrors.push(`KID_CARDS machine "${m}" must have 3 cards, got ${machCounts[m]}`);
      }
    }
  }

  const proCards = GAME_DATA?.cards;
  if (!Array.isArray(proCards) || proCards.length !== 24) {
    eduErrors.push(`GAME_DATA.cards.length must be 24, got ${Array.isArray(proCards) ? proCards.length : typeof proCards}`);
  } else {
    proCount = proCards.length;
    for (const c of proCards) {
      const label = `${c?.machine || '?'}:${c?.title || '?'}`;
      if (typeof c?.body !== 'string' || c.body.length === 0 || c.body.length > 120) {
        eduErrors.push(`pro card ${label}: body.length must be 1..120, got ${c?.body?.length}`);
      }
      if (typeof c?.src !== 'string' || (!c.src.includes('教学简化') && !c.src.includes('经验值'))) {
        eduErrors.push(`pro card ${label}: src must include 教学简化 or 经验值, got "${c?.src}"`);
      }
      const proBlob = [c?.title, c?.body, c?.fact, c?.src].filter(Boolean).join(' ');
      const stdMatch = proBlob.match(PRO_STD_RE);
      if (stdMatch) {
        eduErrors.push(`pro card ${label}: fabricated standard number "${stdMatch[0]}"`);
      }
    }
  }
} catch (err) {
  eduErrors.push(`dynamic edu import failed: ${err?.message || err}`);
}

let failed = false;
console.log(`files=${files.length} BoxGeometry=${boxCount} hexLeaks=${hexLeaks.length} mainLights=${mainSceneLights} studioLights=${studioLights} fences=${fenceCount} dots=${dotsCount} startLoopPatches=${startLoopPatches} kidCards=${kidCount} proCards=${proCount}`);
if (boxCount > 0) { console.error('FAIL: BoxGeometry must be 0'); failed = true; }
if (hexLeaks.length > 0) { console.error('FAIL: hex outside palette:\n' + hexLeaks.slice(0, 12).join('\n')); failed = true; }
if (mainSceneLights !== 2) { console.error(`FAIL: mainLights must be 2, got ${mainSceneLights}`); failed = true; }
if (studioLights !== 3) { console.error(`FAIL: studioLights must be 3, got ${studioLights}`); failed = true; }
if (fenceCount > 0) { console.error('FAIL: code fences found'); failed = true; }
if (dotsCount > 0) { console.error('FAIL: "// ..." found'); failed = true; }
if (startLoopPatches > 0) { console.error('FAIL: startLoop monkey patches must be 0'); failed = true; }
if (missingFeatures.length > 0) {
  console.error('FAIL: missing feature markers: ' + missingFeatures.join(', '));
  failed = true;
}
if (eduErrors.length > 0) {
  console.error('FAIL: edu card checks:\n' + eduErrors.join('\n'));
  failed = true;
}

if (failed) process.exit(1);
console.log('LINT_RULES OK (14/14 features + 0 BoxGeometry + 0 hex leaks + 2 lights + 24/24 kid & pro cards)');
