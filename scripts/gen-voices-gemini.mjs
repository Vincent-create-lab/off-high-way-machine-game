import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, 'public', 'audio', 'voice-manifest.json');
const VOICE_DIR = path.join(ROOT, 'public', 'audio', 'voice');
const VOICE_MAP_PATH = path.join(ROOT, 'public', 'audio', 'voice-map.json');
const ENV_LOCAL_PATH = path.join(ROOT, '.env.local');

const AFCONVERT = '/usr/bin/afconvert';
const AFINFO = '/usr/bin/afinfo';

// Recommended Gemini prebuilt voices:
//   Aoede  - warm, natural female narrator (default)
//   Kore   - clear, confident female voice
//   Leda   - bright, youthful female voice
//   Zephyr - lively, friendly voice
//   Puck   - upbeat character voice
//   Charon - steady, deep male voice
const DEFAULT_VOICE = 'Aoede';
const DEFAULT_MODEL = 'gemini-3.8-flash-tts';
const DEFAULT_CONCURRENCY = 3;

const CATEGORY_TONE_INSTRUCTIONS = {
  guide: '请用温暖自然、清晰干练的中文女声工程科普引导语气朗读以下台词，语速适中、咬字清晰：',
  celebration: '请用温暖自然、清晰干练且带祝贺鼓励感的中文女声工程科普引导语气朗读以下台词：',
  safety: '请用沉稳醒目、清晰的中文女声安全提示语气朗读以下台词，重点突出但不过度惊慌：',
  kid_card: '请用温柔亲切、带童趣和生动拟声词表现力的中文姐姐女声朗读以下儿童科普台词：',
  kid_quiz: '请用温柔亲切、带童趣和生动拟声词表现力的中文姐姐女声朗读以下儿童问答反馈：'
};

function printHelp() {
  console.log(`Usage: node scripts/gen-voices-gemini.mjs [options]

Options:
  --dry-run            Print summary, category counts, and first 3 request payloads without API calls
  --sample             Generate only 3 representative lines (1 guide, 1 safety, 1 kid_card)
  --voice <name>       Gemini prebuilt voice name (default: ${DEFAULT_VOICE}; e.g. Aoede, Kore, Leda, Zephyr)
  --model <id>         Gemini TTS model id (default: ${DEFAULT_MODEL}; e.g. gemini-2.5-flash-preview-tts)
  --concurrency <n>    Parallel request workers (default: ${DEFAULT_CONCURRENCY})
  --force              Regenerate existing .m4a files
  -h, --help           Show this help message`);
}

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    sample: false,
    force: false,
    help: false,
    voice: DEFAULT_VOICE,
    model: DEFAULT_MODEL,
    concurrency: DEFAULT_CONCURRENCY
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--sample') opts.sample = true;
    else if (a === '--force') opts.force = true;
    else if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--voice' && argv[i + 1]) opts.voice = argv[++i];
    else if (a.startsWith('--voice=')) opts.voice = a.slice(8);
    else if (a === '--model' && argv[i + 1]) opts.model = argv[++i];
    else if (a.startsWith('--model=')) opts.model = a.slice(8);
    else if (a === '--concurrency' && argv[i + 1]) opts.concurrency = Math.max(1, Number(argv[++i]) || DEFAULT_CONCURRENCY);
    else if (a.startsWith('--concurrency=')) opts.concurrency = Math.max(1, Number(a.slice(14)) || DEFAULT_CONCURRENCY);
    else throw new Error(`Unknown CLI argument: ${a}`);
  }
  return opts;
}

function loadGeminiApiKey() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }
  if (fs.existsSync(ENV_LOCAL_PATH)) {
    const raw = fs.readFileSync(ENV_LOCAL_PATH, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const m = trimmed.match(/^(?:export\s+)?GEMINI_API_KEY\s*=\s*(.+)$/);
      if (m) {
        let val = m[1].trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (val) return val;
      }
    }
  }
  return '';
}

function getToneInstruction(item) {
  return CATEGORY_TONE_INSTRUCTIONS[item.category] || item.tonePrompt || CATEGORY_TONE_INSTRUCTIONS.guide;
}

function buildRequestPayload(item, voiceName) {
  const tone = getToneInstruction(item);
  return {
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `${tone}\n${item.text}`
          }
        ]
      }
    ],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName
          }
        }
      }
    }
  };
}

function parseWavBuffer(buf) {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Invalid WAV header');
  }
  let offset = 12;
  let audioFormat = 1;
  let subFormat = 1;
  let channels = 1;
  let sampleRate = 24000;
  let bitsPerSample = 16;
  let dataBuf = null;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = Math.min(buf.length, dataStart + chunkSize);
    if (chunkId === 'fmt ' && chunkSize >= 16) {
      audioFormat = buf.readUInt16LE(dataStart);
      channels = buf.readUInt16LE(dataStart + 2);
      sampleRate = buf.readUInt32LE(dataStart + 4);
      bitsPerSample = buf.readUInt16LE(dataStart + 14);
      if (audioFormat === 0xfffe && chunkSize >= 40) {
        subFormat = buf.readUInt16LE(dataStart + 24);
      }
    } else if (chunkId === 'data') {
      dataBuf = buf.subarray(dataStart, dataEnd);
    }
    offset = dataStart + chunkSize + (chunkSize & 1);
  }

  const isPcm = audioFormat === 1 || (audioFormat === 0xfffe && subFormat === 1);
  if (!dataBuf || !isPcm || bitsPerSample !== 16) {
    throw new Error(`Unsupported WAV format: audioFormat=${audioFormat}, subFormat=${subFormat}, bits=${bitsPerSample}`);
  }
  const sampleCount = Math.floor(dataBuf.length / 2);
  const samples = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = dataBuf.readInt16LE(i * 2);
  }
  return { sampleRate, channels, samples };
}

function encodeWavBuffer(samples, sampleRate, channels) {
  const dataBytes = samples.length * 2;
  const out = Buffer.alloc(44 + dataBytes);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + dataBytes, 4);
  out.write('WAVE', 8);
  out.write('fmt ', 12);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(channels, 22);
  out.writeUInt32LE(sampleRate, 24);
  out.writeUInt32LE(sampleRate * channels * 2, 28);
  out.writeUInt16LE(channels * 2, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i++) {
    out.writeInt16LE(samples[i], 44 + i * 2);
  }
  return out;
}

function processVoicePcm(samples, sampleRate, channels) {
  const frames = Math.floor(samples.length / channels);
  if (frames === 0) return samples;

  const floatData = new Float32Array(frames * channels);
  for (let c = 0; c < channels; c++) {
    let sum = 0;
    for (let f = 0; f < frames; f++) sum += samples[f * channels + c] / 32768;
    const mean = sum / frames;
    for (let f = 0; f < frames; f++) floatData[f * channels + c] = samples[f * channels + c] / 32768 - mean;
  }

  // Trim leading/trailing silence below -44 dBFS (~0.0063)
  const silThresh = 0.0063;
  let firstActive = 0;
  let lastActive = frames - 1;
  while (firstActive < frames) {
    let peak = 0;
    for (let c = 0; c < channels; c++) peak = Math.max(peak, Math.abs(floatData[firstActive * channels + c]));
    if (peak >= silThresh) break;
    firstActive++;
  }
  while (lastActive > firstActive) {
    let peak = 0;
    for (let c = 0; c < channels; c++) peak = Math.max(peak, Math.abs(floatData[lastActive * channels + c]));
    if (peak >= silThresh) break;
    lastActive--;
  }

  let startFrame = 0;
  let endFrame = frames;
  if (firstActive < frames && lastActive > firstActive) {
    const prePad = Math.round(sampleRate * 0.015);
    const postPad = Math.round(sampleRate * 0.03);
    startFrame = Math.max(0, firstActive - prePad);
    endFrame = Math.min(frames, lastActive + postPad + 1);
  }

  const outFrames = endFrame - startFrame;
  const trimmed = floatData.subarray(startFrame * channels, endFrame * channels);

  // Measure RMS and normalize to -16 dBFS
  let sumSq = 0;
  for (let i = 0; i < trimmed.length; i++) sumSq += trimmed[i] * trimmed[i];
  const rms = Math.sqrt(sumSq / Math.max(1, trimmed.length));
  const targetRms = Math.pow(10, -16 / 20);
  const gain = rms > 1e-6 ? Math.min(12, targetRms / rms) : 1;

  // Apply gain, micro-fades (4ms in, 12ms out), and soft peak limiter
  const fadeInFrames = Math.min(Math.floor(outFrames * 0.25), Math.round(sampleRate * 0.004));
  const fadeOutFrames = Math.min(Math.floor(outFrames * 0.25), Math.round(sampleRate * 0.012));
  const out = new Int16Array(outFrames * channels);
  const knee = 0.88;

  for (let f = 0; f < outFrames; f++) {
    let env = 1;
    if (f < fadeInFrames) env = f / Math.max(1, fadeInFrames);
    else if (f >= outFrames - fadeOutFrames) env = (outFrames - 1 - f) / Math.max(1, fadeOutFrames);
    for (let c = 0; c < channels; c++) {
      let v = trimmed[f * channels + c] * gain * env;
      const av = Math.abs(v);
      if (av > knee) {
        const excess = av - knee;
        v = Math.sign(v) * (knee + 0.1 * Math.tanh(excess / 0.1));
      }
      out[f * channels + c] = Math.max(-32767, Math.min(32767, Math.round(v * 32767)));
    }
  }
  return out;
}

async function decodeResponseAudio(inlineData, tmpDir, baseName) {
  const mime = String(inlineData?.mimeType || 'audio/L16;rate=24000');
  const raw = Buffer.from(inlineData.data, 'base64');

  if (/^audio\/(?:l16|pcm)/i.test(mime)) {
    const rateMatch = mime.match(/rate=(\d+)/i);
    const chMatch = mime.match(/channels=(\d+)/i);
    const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
    const channels = chMatch ? Number(chMatch[1]) : 1;
    const count = Math.floor(raw.length / 2);
    const samples = new Int16Array(count);
    const isBigEndian = /endianness=big/i.test(mime);
    for (let i = 0; i < count; i++) {
      samples[i] = isBigEndian ? raw.readInt16BE(i * 2) : raw.readInt16LE(i * 2);
    }
    return { sampleRate, channels, samples };
  }

  if (/^audio\/(?:x-)?wav/i.test(mime)) {
    return parseWavBuffer(raw);
  }

  const ext = mime.includes('mpeg') || mime.includes('mp3') ? 'mp3' : (mime.includes('mp4') || mime.includes('aac') ? 'm4a' : 'bin');
  const rawPath = path.join(tmpDir, `${baseName}.${ext}`);
  const wavPath = path.join(tmpDir, `${baseName}.decoded.wav`);
  fs.writeFileSync(rawPath, raw);
  await execFileAsync(AFCONVERT, ['-f', 'WAVE', '-d', 'LEI16@24000', rawPath, wavPath]);
  return parseWavBuffer(fs.readFileSync(wavPath));
}

async function generateOne(item, opts, apiKey, tmpDir) {
  const outPath = path.join(ROOT, 'public', 'audio', item.outFile);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (!opts.force && fs.existsSync(outPath) && fs.statSync(outPath).size > 0) {
    return { id: item.id, status: 'skipped' };
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(opts.model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const payload = buildRequestPayload(item, opts.voice);

  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const errBody = await res.text();
        if ((res.status === 429 || res.status >= 500) && attempt < 2) {
          await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
          continue;
        }
        throw new Error(`HTTP ${res.status}: ${errBody.slice(0, 300)}`);
      }
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p) => p?.inlineData?.data && String(p.inlineData.mimeType || '').startsWith('audio/'));
      if (!audioPart) {
        throw new Error(`No audio inlineData returned for ${item.id}`);
      }

      const decoded = await decodeResponseAudio(audioPart.inlineData, tmpDir, item.id);
      const processed = processVoicePcm(decoded.samples, decoded.sampleRate, decoded.channels);
      const wavBuf = encodeWavBuffer(processed, decoded.sampleRate, decoded.channels);
      const wavPath = path.join(tmpDir, `${item.id}.wav`);
      fs.writeFileSync(wavPath, wavBuf);

      await execFileAsync(AFCONVERT, ['-f', 'm4af', '-d', 'aac', '-b', '48000', wavPath, outPath]);
      await execFileAsync(AFINFO, [outPath]);
      return { id: item.id, status: 'generated', outFile: item.outFile };
    } catch (err) {
      lastErr = err;
      if (attempt < 2) await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastErr;
}

export function buildVoiceMap(manifest) {
  fs.mkdirSync(VOICE_DIR, { recursive: true });
  const existingFiles = new Set(
    fs.existsSync(VOICE_DIR)
      ? fs.readdirSync(VOICE_DIR).filter((f) => f.endsWith('.m4a') && fs.statSync(path.join(VOICE_DIR, f)).size > 0)
      : []
  );

  const byKey = {};
  const byText = {};
  let count = 0;

  for (const item of manifest.items || []) {
    const fileName = path.basename(item.outFile);
    if (existingFiles.has(fileName)) {
      byKey[item.key] = item.outFile;
      byText[item.text] = item.outFile;
      count++;
    }
  }

  const mapObj = {
    version: 1,
    generatedAt: new Date().toISOString(),
    count,
    totalManifest: manifest.total || (manifest.items || []).length,
    byKey,
    byText
  };

  fs.writeFileSync(VOICE_MAP_PATH, JSON.stringify(mapObj, null, 2) + '\n', 'utf8');
  return mapObj;
}

function pickSampleItems(items) {
  const picks = [];
  for (const cat of ['guide', 'safety', 'kid_card']) {
    const found = items.find((it) => it.category === cat);
    if (found) picks.push(found);
  }
  return picks.length ? picks : items.slice(0, 3);
}

async function runPool(items, concurrency, fn) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, () => worker()));
  return results;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error(`Missing ${path.relative(ROOT, MANIFEST_PATH)}. Run: node scripts/extract-voice-manifest.mjs`);
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const targetItems = opts.sample ? pickSampleItems(manifest.items || []) : (manifest.items || []);

  if (opts.dryRun) {
    const catCounts = {};
    let alreadyExist = 0;
    for (const item of targetItems) {
      catCounts[item.category] = (catCounts[item.category] || 0) + 1;
      const outPath = path.join(ROOT, 'public', 'audio', item.outFile);
      if (!opts.force && fs.existsSync(outPath) && fs.statSync(outPath).size > 0) alreadyExist++;
    }
    const samplePayloads = targetItems.slice(0, 3).map((item) => ({
      id: item.id,
      key: item.key,
      category: item.category,
      outFile: item.outFile,
      model: opts.model,
      voice: opts.voice,
      payload: buildRequestPayload(item, opts.voice)
    }));

    console.log(`[dry-run] model=${opts.model} voice=${opts.voice} concurrency=${opts.concurrency}`);
    console.log(`[dry-run] total=${targetItems.length} toGenerate=${targetItems.length - alreadyExist} existingSkipped=${alreadyExist}`);
    console.log('[dry-run] byCategory:', catCounts);
    console.log('[dry-run] first 3 payload samples:');
    console.log(JSON.stringify(samplePayloads, null, 2));

    const mapObj = buildVoiceMap(manifest);
    console.log(`[dry-run] voice-map.json synced (${mapObj.count}/${mapObj.totalManifest} files indexed)`);
    return;
  }

  const apiKey = loadGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY not found in process.env or .env.local');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'em-gemini-tts-'));
  let generated = 0;
  let skipped = 0;
  const failures = [];

  try {
    await runPool(targetItems, opts.concurrency, async (item) => {
      try {
        const res = await generateOne(item, opts, apiKey, tmpDir);
        if (res.status === 'generated') {
          generated++;
          console.log(`[ok] ${item.id} -> ${item.outFile}`);
        } else {
          skipped++;
        }
      } catch (err) {
        failures.push({ id: item.id, error: err?.message || String(err) });
        console.error(`[fail] ${item.id}: ${err?.message || err}`);
      }
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const mapObj = buildVoiceMap(manifest);
  console.log(`Done. generated=${generated} skipped=${skipped} failed=${failures.length} voiceMapCount=${mapObj.count}`);
  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  await main();
}
