import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, 'assets', 'raw-audio');
const CROPS_PATH = path.join(RAW_DIR, 'crops.json');
const PUBLIC_AUDIO_DIR = path.join(ROOT, 'public', 'audio');
const MANIFEST_PATH = path.join(PUBLIC_AUDIO_DIR, 'manifest.json');

const AFCONVERT = '/usr/bin/afconvert';
const AFINFO = '/usr/bin/afinfo';
const SAMPLE_RATE = 44100;
const SUPPORTED_EXTS = ['.wav', '.m4a', '.mp3', '.mp4'];

export const AUDIO_SPECS = {
  // Engine loops (4)
  'engine-tracked': { category: 'engine', loop: true, crossfadeSec: 0.45, targetRmsDb: -20, channels: 1, bitrate: 64000 },
  'engine-loader': { category: 'engine', loop: true, crossfadeSec: 0.45, targetRmsDb: -20, channels: 1, bitrate: 64000 },
  'engine-truck': { category: 'engine', loop: true, crossfadeSec: 0.45, targetRmsDb: -20, channels: 1, bitrate: 64000 },
  'engine-crane': { category: 'engine', loop: true, crossfadeSec: 0.45, targetRmsDb: -20, channels: 1, bitrate: 64000 },

  // Horns (2)
  'horn-truck': { category: 'sfx', trimSilence: true, targetRmsDb: -11, channels: 1, bitrate: 64000 },
  'horn-mach': { category: 'sfx', trimSilence: true, targetRmsDb: -11, channels: 1, bitrate: 64000 },

  // Work, Collision, Facility & UI SFX (18)
  dig: { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  dump: { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  pack: { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  clank: { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  thud: { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  'col-light': { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  'col-medium': { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  'col-heavy': { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  'prop-crash': { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  'car-alarm': { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  spark: { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  'backup-beep': { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  'steam-release': { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  click: { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  toggle: { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  dispatch: { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  card: { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },
  fanfare: { category: 'sfx', trimSilence: true, targetRmsDb: -14, channels: 1, bitrate: 64000 },

  // Ambient loops (4)
  'amb-sunny': { category: 'amb', loop: true, crossfadeSec: 0.8, targetRmsDb: -24, channels: 2, bitrate: 64000 },
  'amb-rain': { category: 'amb', loop: true, crossfadeSec: 0.8, targetRmsDb: -24, channels: 2, bitrate: 64000 },
  'amb-dust': { category: 'amb', loop: true, crossfadeSec: 0.8, targetRmsDb: -24, channels: 2, bitrate: 64000 },
  'amb-traffic': { category: 'amb', loop: true, crossfadeSec: 0.8, targetRmsDb: -24, channels: 2, bitrate: 64000 },

  // BGM loops (2)
  'bgm-overview': { category: 'bgm', loop: true, crossfadeSec: 1.2, targetRmsDb: -18, channels: 2, bitrate: 96000 },
  'bgm-operating': { category: 'bgm', loop: true, crossfadeSec: 1.2, targetRmsDb: -18, channels: 2, bitrate: 96000 }
};

function parseArgs(argv) {
  const opts = { force: false, only: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--force') opts.force = true;
    else if (a === '--only' && argv[i + 1]) opts.only = new Set(argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    else if (a.startsWith('--only=')) opts.only = new Set(a.slice(7).split(',').map((s) => s.trim()).filter(Boolean));
  }
  return opts;
}

function parseWavBuffer(buf) {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Invalid WAV header');
  }
  let offset = 12;
  let audioFormat = 1;
  let subFormat = 1;
  let channels = 1;
  let sampleRate = SAMPLE_RATE;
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
    throw new Error(`Unsupported decoded WAV format: format=${audioFormat}, subFormat=${subFormat}, bits=${bitsPerSample}`);
  }
  const sampleCount = Math.floor(dataBuf.length / 2);
  const floatSamples = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    floatSamples[i] = dataBuf.readInt16LE(i * 2) / 32768;
  }
  return { sampleRate, channels, frames: Math.floor(sampleCount / channels), data: floatSamples };
}

function encodeWavBuffer(floatData, sampleRate, channels) {
  const totalSamples = floatData.length;
  const dataBytes = totalSamples * 2;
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
  for (let i = 0; i < totalSamples; i++) {
    const s = Math.max(-1, Math.min(1, floatData[i]));
    out.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(s * 32767))), 44 + i * 2);
  }
  return out;
}

function convertChannels(data, inCh, outCh) {
  const frames = Math.floor(data.length / inCh);
  if (inCh === outCh) return new Float32Array(data);
  const out = new Float32Array(frames * outCh);
  if (outCh === 1) {
    for (let f = 0; f < frames; f++) {
      let sum = 0;
      for (let c = 0; c < inCh; c++) sum += data[f * inCh + c];
      out[f] = sum / inCh;
    }
    return out;
  }
  if (outCh === 2 && inCh === 1) {
    for (let f = 0; f < frames; f++) {
      const v = data[f];
      out[f * 2] = v;
      out[f * 2 + 1] = v;
    }
    return out;
  }
  for (let f = 0; f < frames; f++) {
    for (let c = 0; c < outCh; c++) {
      out[f * outCh + c] = data[f * inCh + (c % inCh)];
    }
  }
  return out;
}

function removeDcOffset(data, channels) {
  const frames = Math.floor(data.length / channels);
  if (!frames) return data;
  for (let c = 0; c < channels; c++) {
    let sum = 0;
    for (let f = 0; f < frames; f++) sum += data[f * channels + c];
    const mean = sum / frames;
    for (let f = 0; f < frames; f++) data[f * channels + c] -= mean;
  }
  return data;
}

function cropFrames(data, channels, sampleRate, startSec, endSec) {
  const totalFrames = Math.floor(data.length / channels);
  const startF = Math.max(0, Math.min(totalFrames, Math.floor((startSec || 0) * sampleRate)));
  const endF = endSec !== undefined && endSec !== null
    ? Math.max(startF, Math.min(totalFrames, Math.floor(endSec * sampleRate)))
    : totalFrames;
  if (endF - startF <= 0) {
    throw new Error(`Invalid crop range [${startSec}, ${endSec}] for ${totalFrames} frames`);
  }
  const sliced = new Float32Array(data.subarray(startF * channels, endF * channels));
  const frames = endF - startF;
  const edgeFade = Math.min(Math.floor(frames * 0.15), Math.round(sampleRate * 0.004));
  for (let f = 0; f < edgeFade; f++) {
    const gIn = f / Math.max(1, edgeFade);
    const gOut = (edgeFade - 1 - f) / Math.max(1, edgeFade);
    for (let c = 0; c < channels; c++) {
      sliced[f * channels + c] *= gIn;
      sliced[(frames - 1 - f) * channels + c] *= gOut;
    }
  }
  return sliced;
}

function trimSilencePcm(data, channels, sampleRate, threshDb = -44, addFades = true) {
  const frames = Math.floor(data.length / channels);
  if (!frames) return data;
  const thresh = Math.pow(10, threshDb / 20);
  let first = 0;
  let last = frames - 1;
  while (first < frames) {
    let pk = 0;
    for (let c = 0; c < channels; c++) pk = Math.max(pk, Math.abs(data[first * channels + c]));
    if (pk >= thresh) break;
    first++;
  }
  if (first >= frames) return data;
  while (last > first) {
    let pk = 0;
    for (let c = 0; c < channels; c++) pk = Math.max(pk, Math.abs(data[last * channels + c]));
    if (pk >= thresh) break;
    last--;
  }

  const prePad = Math.round(sampleRate * 0.008);
  const postPad = Math.round(sampleRate * 0.032);
  const startF = Math.max(0, first - prePad);
  const endF = Math.min(frames, last + postPad + 1);
  const out = new Float32Array(data.subarray(startF * channels, endF * channels));
  if (addFades) {
    const outFrames = endF - startF;
    const fadeIn = Math.min(Math.floor(outFrames * 0.2), Math.round(sampleRate * 0.003));
    const fadeOut = Math.min(Math.floor(outFrames * 0.25), Math.round(sampleRate * 0.015));
    for (let f = 0; f < fadeIn; f++) {
      const g = f / Math.max(1, fadeIn);
      for (let c = 0; c < channels; c++) out[f * channels + c] *= g;
    }
    for (let f = 0; f < fadeOut; f++) {
      const g = f / Math.max(1, fadeOut);
      const idx = outFrames - 1 - f;
      for (let c = 0; c < channels; c++) out[idx * channels + c] *= g;
    }
  }
  return out;
}

function applyLoopCrossfade(data, channels, sampleRate, crossfadeSec) {
  // Trim dead padding silence (< -54 dBFS) so loop boundary hits active audio
  const clean = trimSilencePcm(data, channels, sampleRate, -54, false);
  const frames = Math.floor(clean.length / channels);
  if (frames < Math.round(sampleRate * 0.2)) return clean;

  const xfadeFrames = Math.min(Math.floor(frames * 0.25), Math.round(crossfadeSec * sampleRate));
  if (xfadeFrames < 16) return clean;

  const outFrames = frames - xfadeFrames;
  const out = new Float32Array(clean.subarray(xfadeFrames * channels, frames * channels));

  // Equal-power crossfade: tail of `out` blends into head `clean[0 .. xfadeFrames)`
  // so wrapping out[outFrames-1] -> out[0] is sample-adjacent (clean[xfadeFrames-1] -> clean[xfadeFrames]).
  for (let k = 0; k < xfadeFrames; k++) {
    const t = k / Math.max(1, xfadeFrames - 1);
    const fadeOut = Math.cos(t * Math.PI * 0.5);
    const fadeIn = Math.sin(t * Math.PI * 0.5);
    const outIdx = outFrames - xfadeFrames + k;
    for (let c = 0; c < channels; c++) {
      out[outIdx * channels + c] =
        clean[(frames - xfadeFrames + k) * channels + c] * fadeOut +
        clean[k * channels + c] * fadeIn;
    }
  }
  return out;
}

function normalizeRms(data, targetRmsDb) {
  let sumSq = 0;
  for (let i = 0; i < data.length; i++) sumSq += data[i] * data[i];
  const rms = Math.sqrt(sumSq / Math.max(1, data.length));
  const targetRms = Math.pow(10, targetRmsDb / 20);
  const maxGain = Math.pow(10, 24 / 20);
  const gain = rms > 1e-6 ? Math.min(maxGain, targetRms / rms) : 1;

  const out = new Float32Array(data.length);
  const knee = 0.88;
  for (let i = 0; i < data.length; i++) {
    let v = data[i] * gain;
    const av = Math.abs(v);
    if (av > knee) {
      const excess = av - knee;
      v = Math.sign(v) * (knee + 0.1 * Math.tanh(excess / 0.1));
    }
    out[i] = v;
  }
  return out;
}

function findDirectRawSource(id) {
  if (!fs.existsSync(RAW_DIR)) return null;
  const files = fs.readdirSync(RAW_DIR);
  for (const ext of SUPPORTED_EXTS) {
    const match = files.find((f) => f.toLowerCase() === `${id}${ext}`);
    if (match) return path.join(RAW_DIR, match);
  }
  return null;
}

function loadCropsConfig() {
  if (!fs.existsSync(CROPS_PATH)) return {};
  const raw = JSON.parse(fs.readFileSync(CROPS_PATH, 'utf8'));
  return raw && typeof raw === 'object' ? raw : {};
}

function resolveCropSource(sourceField) {
  if (!sourceField) return null;
  const direct = path.join(RAW_DIR, sourceField);
  if (fs.existsSync(direct)) return direct;
  if (fs.existsSync(RAW_DIR)) {
    const lower = sourceField.toLowerCase();
    const files = fs.readdirSync(RAW_DIR);
    const exact = files.find((f) => f.toLowerCase() === lower);
    if (exact) return path.join(RAW_DIR, exact);
    for (const ext of SUPPORTED_EXTS) {
      const withExt = files.find((f) => f.toLowerCase() === `${lower}${ext}`);
      if (withExt) return path.join(RAW_DIR, withExt);
    }
  }
  return null;
}

async function decodeSourceFile(sourcePath, cache, tmpDir) {
  if (cache.has(sourcePath)) return cache.get(sourcePath);
  const wavTmp = path.join(tmpDir, `${path.basename(sourcePath)}.${cache.size}.wav`);
  await execFileAsync(AFCONVERT, ['-f', 'WAVE', '-d', `LEI16@${SAMPLE_RATE}`, sourcePath, wavTmp]);
  const parsed = parseWavBuffer(fs.readFileSync(wavTmp));
  cache.set(sourcePath, parsed);
  return parsed;
}

async function inspectM4a(filePath) {
  const { stdout } = await execFileAsync(AFINFO, [filePath]);
  if (!/\baac\b/i.test(stdout) || !/m4af/i.test(stdout)) {
    throw new Error(`afinfo validation failed (not m4af/aac) for ${filePath}`);
  }
  const durMatch = stdout.match(/estimated duration:\s*([\d.]+)\s*sec/i);
  const fmtMatch = stdout.match(/Data format:\s*(\d+)\s*ch,\s*(\d+)\s*Hz/i);
  const bytesMatch = stdout.match(/audio bytes:\s*(\d+)/i);
  const durationSec = durMatch ? Number(durMatch[1]) : 0;
  if (!(durationSec > 0)) {
    throw new Error(`afinfo reported zero/invalid duration for ${filePath}`);
  }
  return {
    durationSec: +durationSec.toFixed(3),
    channels: fmtMatch ? Number(fmtMatch[1]) : undefined,
    sampleRate: fmtMatch ? Number(fmtMatch[2]) : SAMPLE_RATE,
    audioBytes: bytesMatch ? Number(bytesMatch[1]) : undefined
  };
}

export async function buildAudioManifest() {
  fs.mkdirSync(PUBLIC_AUDIO_DIR, { recursive: true });
  const assets = {};
  const items = [];
  const byCategory = { engine: [], sfx: [], amb: [], bgm: [] };
  let totalBytes = 0;

  for (const [id, spec] of Object.entries(AUDIO_SPECS)) {
    const relPath = `${spec.category}/${id}.m4a`;
    const fullPath = path.join(PUBLIC_AUDIO_DIR, relPath);
    if (!fs.existsSync(fullPath)) continue;
    const stat = fs.statSync(fullPath);
    if (!stat.isFile() || stat.size <= 0) continue;

    try {
      const info = await inspectM4a(fullPath);
      const entry = {
        id,
        category: spec.category,
        path: relPath,
        url: `audio/${relPath}`,
        bytes: stat.size,
        durationSec: info.durationSec,
        channels: info.channels || spec.channels,
        sampleRate: info.sampleRate || SAMPLE_RATE,
        bitrate: spec.bitrate,
        loop: !!spec.loop
      };
      assets[id] = entry;
      items.push(entry);
      byCategory[spec.category].push(id);
      totalBytes += stat.size;
    } catch (err) {
      console.warn(`[warn] skipping invalid asset ${relPath}: ${err?.message || err}`);
    }
  }

  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    totalSpecs: Object.keys(AUDIO_SPECS).length,
    available: items.length,
    totalBytes,
    byCategory,
    assets,
    items
  };

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return manifest;
}

async function processAll() {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.mkdirSync(PUBLIC_AUDIO_DIR, { recursive: true });

  const crops = loadCropsConfig();
  const cropsMtime = fs.existsSync(CROPS_PATH) ? fs.statSync(CROPS_PATH).mtimeMs : 0;
  const decodeCache = new Map();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'em-flow-audio-'));

  let processed = 0;
  let skipped = 0;
  let missing = 0;
  const errors = [];

  try {
    for (const [id, spec] of Object.entries(AUDIO_SPECS)) {
      if (opts.only && !opts.only.has(id)) continue;

      const crop = crops[id] || null;
      const sourcePath = crop ? resolveCropSource(crop.source) : findDirectRawSource(id);
      if (!sourcePath) {
        if (crop) {
          errors.push(`${id}: crop source "${crop.source}" not found in assets/raw-audio/`);
        } else {
          missing++;
        }
        continue;
      }

      const outPath = path.join(PUBLIC_AUDIO_DIR, spec.category, `${id}.m4a`);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });

      if (!opts.force && fs.existsSync(outPath) && fs.statSync(outPath).size > 0) {
        const outMtime = fs.statSync(outPath).mtimeMs;
        const srcMtime = fs.statSync(sourcePath).mtimeMs;
        if (outMtime >= Math.max(srcMtime, crop ? cropsMtime : 0)) {
          skipped++;
          continue;
        }
      }

      try {
        const decoded = await decodeSourceFile(sourcePath, decodeCache, tmpDir);
        const effChannels = spec.channels;
        const effLoop = crop?.loop !== undefined ? !!crop.loop : !!spec.loop;
        const effCrossfade = crop?.crossfadeSec !== undefined ? Number(crop.crossfadeSec) : spec.crossfadeSec;
        const effTrim = crop?.trimSilence !== undefined ? !!crop.trimSilence : !!spec.trimSilence;
        const effRmsDb = crop?.targetRmsDb !== undefined ? Number(crop.targetRmsDb) : spec.targetRmsDb;

        let pcm = convertChannels(decoded.data, decoded.channels, effChannels);
        pcm = removeDcOffset(pcm, effChannels);

        if (crop && (crop.start !== undefined || crop.end !== undefined)) {
          pcm = cropFrames(pcm, effChannels, decoded.sampleRate, crop.start, crop.end);
        }
        if (effTrim && !effLoop) {
          pcm = trimSilencePcm(pcm, effChannels, decoded.sampleRate, -44, true);
        }
        if (effLoop) {
          pcm = applyLoopCrossfade(pcm, effChannels, decoded.sampleRate, effCrossfade || 0.45);
        }
        pcm = normalizeRms(pcm, effRmsDb);

        const tmpWav = path.join(tmpDir, `${id}.processed.wav`);
        fs.writeFileSync(tmpWav, encodeWavBuffer(pcm, decoded.sampleRate, effChannels));
        await execFileAsync(AFCONVERT, ['-f', 'm4af', '-d', 'aac', '-b', String(spec.bitrate), tmpWav, outPath]);
        const info = await inspectM4a(outPath);
        processed++;
        console.log(`[ok] ${id} -> ${spec.category}/${id}.m4a (${info.durationSec}s, ${effChannels}ch, ${Math.round(spec.bitrate / 1000)}kbps)`);
      } catch (err) {
        errors.push(`${id}: ${err?.message || err}`);
        console.error(`[fail] ${id}: ${err?.message || err}`);
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const manifest = await buildAudioManifest();
  console.log(`Audio pipeline summary: processed=${processed} skipped=${skipped} missingRaw=${missing} manifestAvailable=${manifest.available}/${manifest.totalSpecs} totalMB=${(manifest.totalBytes / 1048576).toFixed(2)}`);

  if (errors.length > 0) {
    console.error('Errors:\n' + errors.join('\n'));
    process.exitCode = 1;
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  await processAll();
}
