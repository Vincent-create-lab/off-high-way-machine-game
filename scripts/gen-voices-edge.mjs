import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, 'public', 'audio', 'voice-manifest.json');
const VOICE_DIR = path.join(ROOT, 'public', 'audio', 'voice');
const VOICE_MAP_PATH = path.join(ROOT, 'public', 'audio', 'voice-map.json');

const AFCONVERT = '/usr/bin/afconvert';
const AFINFO = '/usr/bin/afinfo';

const VOICE_NAME = 'zh-CN-XiaoxiaoNeural';
const VOICE_LABEL = 'AI 暖声女声 (晓晓)';
const PROVIDER = 'edge-neural-tts';
const DEFAULT_CONCURRENCY = 3;
const MAX_RETRIES = 4;

const CATEGORY_PROSODY = {
  guide: { rate: '+0%', pitch: '+0Hz' },
  celebration: { rate: '+0%', pitch: '+0Hz' },
  safety: { rate: '-4%', pitch: '-2Hz' },
  kid_card: { rate: '-2%', pitch: '+3Hz' },
  kid_quiz: { rate: '-2%', pitch: '+3Hz' }
};

const AU_PHASE_ZH = ['零', '一', '二', '三', '四', '五', '六', '七'];
const AU_DIG_ZH = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

function cleanSpeechText(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';
  s = s.replace(/P([0-7])\s*[–\-—~～]\s*P([0-7])/g, (_, a, b) => `第${AU_PHASE_ZH[+a] || a}到第${AU_PHASE_ZH[+b] || b}阶段`);
  s = s.replace(/\bP([0-7])\b/g, (_, d) => `第${AU_PHASE_ZH[+d] || d}阶段`);
  s = s.replace(/\bW\s*[/／、]?\s*S\b/gi, '前进后退键');
  s = s.replace(/\bA\s*[/／、]?\s*D\b/gi, '左右转向键');
  s = s.replace(/\bR\s*[/／、]?\s*F\b/gi, '升降控制键');
  s = s.replace(/\bQ\s*[/／、]?\s*E\b/gi, '卷扬微调键');
  s = s.replace(/\bEsc\b/gi, '返回自动');
  s = s.replace(/→/g, '，接着去');
  s = s.replace(/(\d+)\.(\d+)\s*[×xX]/g, (_, a, b) => `${a.split('').map((c) => AU_DIG_ZH[+c] || c).join('')}点${b.split('').map((c) => AU_DIG_ZH[+c] || c).join('')}倍`);
  s = s.replace(/(\d+)\s*[×xX]/g, '$1倍');
  s = s.replace(/m³|m\^3/gi, '立方米').replace(/m²|m\^2/gi, '平方米').replace(/kPa/gi, '千帕').replace(/MPa/gi, '兆帕').replace(/kW/gi, '千瓦').replace(/kN/gi, '千牛').replace(/Hz/gi, '赫兹');
  s = s.replace(/(\d+(?:\.\d+)?)%/g, '百分之$1');
  s = s.replace(/[★☆🎉🏆↗\[\]【】()（）]/g, '');
  s = s.replace(/[·—–/|•]+/g, '，').replace(/\s+/g, ' ').replace(/，{2,}/g, '，').replace(/^，+|，+$/g, '');
  return s.trim();
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function parseArgs(argv) {
  const opts = {
    sample: false,
    force: false,
    help: false,
    concurrency: DEFAULT_CONCURRENCY
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--sample') opts.sample = true;
    else if (a === '--force') opts.force = true;
    else if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--concurrency' && argv[i + 1]) opts.concurrency = Math.max(1, Number(argv[++i]) || DEFAULT_CONCURRENCY);
    else if (a.startsWith('--concurrency=')) opts.concurrency = Math.max(1, Number(a.slice(14)) || DEFAULT_CONCURRENCY);
    else throw new Error(`Unknown CLI argument: ${a}`);
  }
  return opts;
}

function printHelp() {
  console.log(`Usage: node scripts/gen-voices-edge.mjs [options]

Options:
  --sample             Generate only 3 representative lines (1 guide, 1 safety, 1 kid_card)
  --concurrency <n>    Parallel synthesis workers (default: ${DEFAULT_CONCURRENCY})
  --force              Regenerate existing .m4a files
  -h, --help           Show this help message`);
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

  // Measure RMS and normalize to -16 dBFS with peak ceiling -1 dBFS (~0.891)
  let sumSq = 0;
  for (let i = 0; i < trimmed.length; i++) sumSq += trimmed[i] * trimmed[i];
  const rms = Math.sqrt(sumSq / Math.max(1, trimmed.length));
  const targetRms = Math.pow(10, -16 / 20);
  const gain = rms > 1e-6 ? Math.min(12, targetRms / rms) : 1;

  const fadeInFrames = Math.min(Math.floor(outFrames * 0.25), Math.round(sampleRate * 0.004));
  const fadeOutFrames = Math.min(Math.floor(outFrames * 0.25), Math.round(sampleRate * 0.012));
  const out = new Int16Array(outFrames * channels);
  const peakLimit = Math.pow(10, -1 / 20); // ~0.89125
  const knee = 0.82;
  const headroom = peakLimit - knee;

  for (let f = 0; f < outFrames; f++) {
    let env = 1;
    if (f < fadeInFrames) env = f / Math.max(1, fadeInFrames);
    else if (f >= outFrames - fadeOutFrames) env = (outFrames - 1 - f) / Math.max(1, fadeOutFrames);
    for (let c = 0; c < channels; c++) {
      let v = trimmed[f * channels + c] * gain * env;
      const av = Math.abs(v);
      if (av > knee) {
        const excess = av - knee;
        v = Math.sign(v) * (knee + headroom * Math.tanh(excess / headroom));
      }
      out[f * channels + c] = Math.max(-32767, Math.min(32767, Math.round(v * 32767)));
    }
  }
  return out;
}

async function synthesizeEdgeMp3(text, prosody) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 12000, synthesisTimeoutMs: 30000 });
  try {
    await tts.setMetadata(VOICE_NAME, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(escapeXml(text), prosody);
    const chunks = [];
    await new Promise((resolve, reject) => {
      audioStream.on('data', (chunk) => chunks.push(chunk));
      audioStream.on('end', resolve);
      audioStream.on('error', reject);
    });
    const buf = Buffer.concat(chunks);
    if (buf.length < 256) {
      throw new Error(`Received empty/short audio buffer (${buf.length} bytes)`);
    }
    return buf;
  } finally {
    try {
      tts.close();
    } catch (_) {}
  }
}

async function inspectM4a(filePath) {
  const { stdout } = await execFileAsync(AFINFO, [filePath]);
  if (!/\baac\b/i.test(stdout) || !/m4af/i.test(stdout)) {
    throw new Error(`afinfo validation failed (not m4af/aac) for ${filePath}`);
  }
  const durMatch = stdout.match(/estimated duration:\s*([\d.]+)\s*sec/i);
  const durationSec = durMatch ? Number(durMatch[1]) : 0;
  if (!(durationSec > 0.3)) {
    throw new Error(`afinfo duration too short (${durationSec}s <= 0.3s) for ${filePath}`);
  }
  return +durationSec.toFixed(3);
}

async function generateOne(item, opts, tmpDir) {
  const outPath = path.join(ROOT, 'public', 'audio', item.outFile);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  if (!opts.force && fs.existsSync(outPath) && fs.statSync(outPath).size > 0) {
    try {
      const dur = await inspectM4a(outPath);
      return { id: item.id, status: 'skipped', durationSec: dur, bytes: fs.statSync(outPath).size };
    } catch (_) {
      // Regenerate corrupt/invalid cached file
    }
  }

  const prosody = CATEGORY_PROSODY[item.category] || CATEGORY_PROSODY.guide;
  let lastErr = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const mp3Buf = await synthesizeEdgeMp3(item.text, prosody);
      const mp3Path = path.join(tmpDir, `${item.id}.mp3`);
      const wavDecPath = path.join(tmpDir, `${item.id}.dec.wav`);
      const wavProcPath = path.join(tmpDir, `${item.id}.proc.wav`);

      fs.writeFileSync(mp3Path, mp3Buf);
      await execFileAsync(AFCONVERT, ['-f', 'WAVE', '-d', 'LEI16@24000', '-c', '1', mp3Path, wavDecPath]);
      const decoded = parseWavBuffer(fs.readFileSync(wavDecPath));
      const processed = processVoicePcm(decoded.samples, decoded.sampleRate, decoded.channels);
      fs.writeFileSync(wavProcPath, encodeWavBuffer(processed, decoded.sampleRate, decoded.channels));
      await execFileAsync(AFCONVERT, ['-f', 'm4af', '-d', 'aac', '-b', '48000', wavProcPath, outPath]);

      const durationSec = await inspectM4a(outPath);
      const bytes = fs.statSync(outPath).size;
      return { id: item.id, status: 'generated', durationSec, bytes };
    } catch (err) {
      lastErr = err;
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt - 1)));
      }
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
      const cleaned = cleanSpeechText(item.text);
      if (cleaned && !byText[cleaned]) {
        byText[cleaned] = item.outFile;
      }
      count++;
    }
  }

  const mapObj = {
    version: 1,
    provider: PROVIDER,
    voiceName: VOICE_NAME,
    voiceLabel: VOICE_LABEL,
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

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'em-edge-tts-'));
  let generated = 0;
  let skipped = 0;
  const failures = [];
  const sampleDurations = [];

  try {
    const results = await runPool(targetItems, opts.concurrency, async (item, i) => {
      try {
        const res = await generateOne(item, opts, tmpDir);
        if (res.status === 'generated') {
          generated++;
          console.log(`[ok ${i + 1}/${targetItems.length}] ${item.id} (${item.category}) -> ${item.outFile} (${res.durationSec}s, ${res.bytes}B)`);
        } else {
          skipped++;
        }
        if (sampleDurations.length < 5) {
          sampleDurations.push({ id: item.id, durationSec: res.durationSec, bytes: res.bytes });
        }
        return res;
      } catch (err) {
        failures.push({ id: item.id, error: err?.message || String(err) });
        console.error(`[fail] ${item.id}: ${err?.message || err}`);
        return null;
      }
    });
    void results;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const mapObj = buildVoiceMap(manifest);
  const voiceFiles = fs.existsSync(VOICE_DIR)
    ? fs.readdirSync(VOICE_DIR).filter((f) => f.endsWith('.m4a'))
    : [];
  const totalBytes = voiceFiles.reduce((acc, f) => acc + fs.statSync(path.join(VOICE_DIR, f)).size, 0);

  console.log(
    `Edge TTS done: generated=${generated} skipped=${skipped} failed=${failures.length} ` +
    `voiceFiles=${voiceFiles.length} totalMB=${(totalBytes / 1048576).toFixed(2)} ` +
    `voiceMap=${mapObj.count}/${mapObj.totalManifest} byTextEntries=${Object.keys(mapObj.byText).length}`
  );
  if (sampleDurations.length) {
    console.log('Sample durations:', sampleDurations);
  }
  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  await main();
}
