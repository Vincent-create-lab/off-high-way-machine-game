import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = process.cwd();
const OUT_PATH = path.join(ROOT, 'public', 'audio', 'voice-manifest.json');

const MACHINE_IDS = ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp'];

export const TONE_PROMPTS = {
  guide: '请用温暖自然、清晰干练的中文女声工程科普引导语气朗读以下台词，语速适中、咬字清晰、亲切可靠：',
  celebration: '请用温暖明快、充满鼓励感的中文女声工程科普引导语气朗读以下祝贺台词：',
  safety: '请用沉稳醒目、吐字清晰、带有安全提示分寸感的中文女声朗读以下安全警示：',
  kid_card: '请用温柔亲切、充满童趣和画面感的中文大姐姐女声朗读以下儿童科普台词，把拟声词读得生动活泼：',
  kid_quiz: '请用温柔亲切、鼓励互动、带有生动拟声词表现力的中文大姐姐女声朗读以下儿童反馈：'
};

function readSrc(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function evalJsExpr(exprSrc, context = {}) {
  return vm.runInNewContext(`(${exprSrc})`, context);
}

function extractConstExpr(source, name) {
  const re = new RegExp(`const\\s+${name}\\s*=\\s*([\\s\\S]*?);\\s*(?=\\n(?:const|let|var|function|export|$))`);
  const m = source.match(re);
  if (!m) throw new Error(`Cannot locate const ${name}`);
  return m[1];
}

function extractPolishLines() {
  const src = readSrc('src/ui/polish.js');
  const welcomeMatch = src.match(/const\s+PL_WELCOME_TEXT\s*=\s*(['"`])([\s\S]*?)\1\s*;/);
  if (!welcomeMatch) throw new Error('Missing PL_WELCOME_TEXT in src/ui/polish.js');
  const welcomeText = welcomeMatch[2];

  const namesExpr = extractConstExpr(src, 'PL_NAMES');
  const names = evalJsExpr(namesExpr);

  const voiceExpr = extractConstExpr(src, 'PL_VOICE');
  const voices = evalJsExpr(voiceExpr);

  const guideMatch = src.match(/window\.EM\.audio\?\.speak\?\.\(`([^`]+)`\s*,\s*\{\s*pri:\s*1,\s*key:\s*`guide:\$\{id\}`\s*\}\)/);
  if (!guideMatch) throw new Error('Missing takeover guide template in src/ui/polish.js');
  const guideTemplate = guideMatch[1];

  const items = [
    {
      id: 'welcome',
      key: 'welcome',
      category: 'guide',
      text: welcomeText,
      source: 'src/ui/polish.js'
    }
  ];

  for (const id of MACHINE_IDS) {
    if (!voices[id]) throw new Error(`Missing PL_VOICE[${id}]`);
    items.push({
      id: `tour_${id}`,
      key: `tour:${id}`,
      category: 'guide',
      text: voices[id],
      source: 'src/ui/polish.js'
    });
  }

  for (const id of MACHINE_IDS) {
    const name = names[id];
    if (!name) throw new Error(`Missing PL_NAMES[${id}]`);
    const text = vm.runInNewContext(`\`${guideTemplate}\``, { PL_NAMES: names, id });
    items.push({
      id: `guide_${id}`,
      key: `guide:${id}`,
      category: 'guide',
      text,
      source: 'src/ui/polish.js'
    });
  }

  return { items, names };
}

function extractHudLines() {
  const src = readSrc('src/ui/hud.js');
  const phaseOpenExpr = extractConstExpr(src, 'UI_PHASE_OPEN');
  const phaseOpen = evalJsExpr(phaseOpenExpr);
  if (!Array.isArray(phaseOpen) || phaseOpen.length !== 8) {
    throw new Error(`Expected 8 UI_PHASE_OPEN entries, got ${phaseOpen?.length}`);
  }

  const items = [];
  phaseOpen.forEach((text, i) => {
    items.push({
      id: `phase_${i}`,
      key: `phase:${i}`,
      category: i === phaseOpen.length - 1 ? 'celebration' : 'guide',
      text,
      source: 'src/ui/hud.js'
    });
  });

  const whyBlockMatch = src.match(/const\s+UI_WHY_DEFS\s*=\s*\{([\s\S]*?)\n\};/);
  if (!whyBlockMatch) throw new Error('Missing UI_WHY_DEFS in src/ui/hud.js');
  const whyEntryRe = /(\w+)\s*:\s*\{[^}]*?why\s*:\s*'([^']+)'/g;
  let m;
  let whyCount = 0;
  while ((m = whyEntryRe.exec(whyBlockMatch[1])) !== null) {
    const code = m[1];
    const text = m[2];
    items.push({
      id: `why_${code}`,
      key: `why:${code}`,
      category: 'safety',
      text,
      source: 'src/ui/hud.js'
    });
    whyCount++;
  }
  if (whyCount !== 6) {
    throw new Error(`Expected 6 UI_WHY_DEFS safety lines, got ${whyCount}`);
  }

  return items;
}

function extractRouteLines(names) {
  const src = readSrc('src/ai/routes.js');
  const routeMatch = src.match(/window\.EM\?\.audio\?\.speak\?\.\(`([^`]+)`\s*,\s*\{\s*pri:\s*2,\s*key:\s*`route:/);
  if (!routeMatch) throw new Error('Missing route completion template in src/ai/routes.js');
  const tpl = routeMatch[1];

  return MACHINE_IDS.map((id) => {
    const text = vm.runInNewContext(`\`${tpl}\``, {
      meta: { zh: names[id] },
      rtSt: { activeId: id }
    });
    return {
      id: `route_${id}`,
      key: `route:${id}`,
      category: 'celebration',
      text,
      source: 'src/ai/routes.js'
    };
  });
}

function extractAudioSafetyLines() {
  const src = readSrc('src/core/audio.js');
  const warnMatch = src.match(/voice\.auSpeak\('([^']+)',\s*\{\s*pri:\s*3,\s*key:\s*`heat:/);
  const overheatMatch = src.match(/voice\.auSpeak\('([^']+)',\s*\{\s*pri:\s*3,\s*key:\s*`overheat:/);
  if (!warnMatch || !overheatMatch) {
    throw new Error('Missing heat warning lines in src/core/audio.js');
  }
  return [
    {
      id: 'heat_warn',
      key: 'heat:warn',
      category: 'safety',
      text: warnMatch[1],
      source: 'src/core/audio.js'
    },
    {
      id: 'heat_overheat',
      key: 'heat:overheat',
      category: 'safety',
      text: overheatMatch[1],
      source: 'src/core/audio.js'
    }
  ];
}

function extractScoreLines() {
  const src = readSrc('src/ui/score.js');
  const fullMatch = src.match(/window\.EM\.audio\?\.speak\?\.\('([^']+)',\s*\{\s*pri:\s*2,\s*key:\s*'cards:full'\s*\}\)/);
  if (!fullMatch) throw new Error('Missing cards:full line in src/ui/score.js');
  return [
    {
      id: 'cards_full',
      key: 'cards:full',
      category: 'celebration',
      text: fullMatch[1],
      source: 'src/ui/score.js'
    }
  ];
}

async function extractKidCardLines() {
  const { KID_CARDS } = await import(pathToFileURL(path.join(ROOT, 'src/ui/kidCardsData.js')).href);
  if (!Array.isArray(KID_CARDS) || KID_CARDS.length !== 24) {
    throw new Error(`Expected 24 KID_CARDS, got ${KID_CARDS?.length}`);
  }
  const items = [];
  for (const card of KID_CARDS) {
    items.push({
      id: `kid_card_${card.id}`,
      key: `kid:card:${card.id}`,
      category: 'kid_card',
      text: card.voiceText,
      source: 'src/ui/kidCardsData.js'
    });
    const opts = card.quiz?.options || [];
    for (const opt of opts) {
      const suffix = opt.ok ? 'ok' : 'bad';
      items.push({
        id: `kid_quiz_${card.id}_${suffix}`,
        key: `kid:quiz:${card.id}:${suffix}`,
        category: 'kid_quiz',
        text: opt.hint,
        source: 'src/ui/kidCardsData.js'
      });
    }
  }
  return items;
}

async function extractKidLabLines() {
  const { evalKidLab } = await import(pathToFileURL(path.join(ROOT, 'src/ui/kidLabs.js')).href);
  const sampleValues = {
    exc: { safe: 3.6, warn: 4.2, danger: 5.0 },
    loa: { safe: 1.4, warn: 2.0, danger: 3.0 },
    drl: { safe: 16, warn: 22, danger: 30 },
    gar: { safe: 6.0, warn: 7.5, danger: 10.5 },
    rol: { safe: 4, warn: 7, danger: 9 },
    crn: { safe: 15, warn: 25, danger: 32 },
    mix: { safe: 12, warn: 24, danger: 48 },
    dmp: { safe: 32, warn: 42, danger: 50 }
  };

  const items = [];
  for (const machId of MACHINE_IDS) {
    const tiers = sampleValues[machId];
    for (const [tier, val] of Object.entries(tiers)) {
      const res = evalKidLab(machId, val);
      if (!res || res.tier !== tier || !res.voice) {
        throw new Error(`Unexpected evalKidLab result for ${machId} val=${val}: got tier=${res?.tier}`);
      }
      items.push({
        id: `kid_lab_${machId}_${tier}`,
        key: `kid:lab:${machId}:${tier}`,
        category: tier === 'safe' ? 'kid_card' : 'kid_quiz',
        text: res.voice,
        source: 'src/ui/kidLabs.js',
        fallback: true,
        sampleValue: val
      });
    }
  }
  return items;
}

export async function buildVoiceManifest({ write = true } = {}) {
  const { items: polishItems, names } = extractPolishLines();
  const hudItems = extractHudLines();
  const routeItems = extractRouteLines(names);
  const audioItems = extractAudioSafetyLines();
  const scoreItems = extractScoreLines();
  const kidCardItems = await extractKidCardLines();
  const kidLabItems = await extractKidLabLines();

  const rawItems = [
    ...polishItems,
    ...hudItems,
    ...routeItems,
    ...audioItems,
    ...scoreItems,
    ...kidCardItems,
    ...kidLabItems
  ];

  const seenIds = new Set();
  const seenKeys = new Set();
  const byCategory = {};
  const items = rawItems.map((item) => {
    const text = String(item.text || '').trim();
    if (!text) throw new Error(`Empty text for voice item ${item.id}`);
    if (seenIds.has(item.id)) throw new Error(`Duplicate id: ${item.id}`);
    if (seenKeys.has(item.key)) throw new Error(`Duplicate key: ${item.key}`);
    seenIds.add(item.id);
    seenKeys.add(item.key);

    const tonePrompt = TONE_PROMPTS[item.category];
    if (!tonePrompt) throw new Error(`Unknown category: ${item.category}`);
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;

    const entry = {
      id: item.id,
      key: item.key,
      category: item.category,
      tonePrompt,
      text,
      outFile: `voice/${item.id}.m4a`,
      source: item.source
    };
    if (item.fallback) {
      entry.fallback = true;
      entry.sampleValue = item.sampleValue;
    }
    return entry;
  });

  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    total: items.length,
    byCategory,
    items
  };

  if (write) {
    fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
    fs.writeFileSync(OUT_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  }

  return manifest;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const manifest = await buildVoiceManifest({ write: true });
  console.log(`Extracted ${manifest.total} voice lines -> ${path.relative(ROOT, OUT_PATH)}`);
  console.log('By category:', manifest.byCategory);
}
