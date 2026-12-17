import { state, on } from './events.js';
import { createVoiceEngine, AU_VOICE_STYLES } from './voice.js';
import { createAudioAssetBank } from './audioAssets.js';

const AU_KEY = 'em_audio_v1';
const AU_CHORDS = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]];
const AU_CHORDS_B = [[196, 246.94, 293.66], [174.61, 220, 261.63], [146.83, 196, 246.94], [164.81, 207.65, 246.94]];
const AU_BASE = { exc: 44, loa: 52, drl: 58, gar: 46, rol: 38, crn: 50, mix: 48, dmp: 42 };
export const ENGINE_FAMILY = {
  exc: 'engine-tracked',
  drl: 'engine-tracked',
  loa: 'engine-loader',
  rol: 'engine-loader',
  dmp: 'engine-truck',
  mix: 'engine-truck',
  gar: 'engine-truck',
  crn: 'engine-crane'
};
const TRUCK_HORN_IDS = new Set(['dmp', 'mix', 'gar']);
const SFX_PATHS = {
  dig: 'sfx/dig.m4a',
  dump: 'sfx/dump.m4a',
  pack: 'sfx/pack.m4a',
  clank: 'sfx/clank.m4a',
  thud: 'sfx/thud.m4a',
  propCrash: 'sfx/prop-crash.m4a',
  'prop-crash': 'sfx/prop-crash.m4a',
  carAlarm: 'sfx/car-alarm.m4a',
  'car-alarm': 'sfx/car-alarm.m4a',
  spark: 'sfx/spark.m4a',
  click: 'sfx/click.m4a',
  toggle: 'sfx/toggle.m4a',
  dispatch: 'sfx/dispatch.m4a',
  card: 'sfx/card.m4a',
  fanfare: 'sfx/fanfare.m4a',
  'col-light': 'sfx/col-light.m4a',
  'col-medium': 'sfx/col-medium.m4a',
  'col-heavy': 'sfx/col-heavy.m4a',
  'backup-beep': 'sfx/backup-beep.m4a',
  backupBeep: 'sfx/backup-beep.m4a',
  'steam-release': 'sfx/steam-release.m4a',
  steamRelease: 'sfx/steam-release.m4a'
};
const AMB_PATHS = {
  sunny: 'amb/amb-sunny.m4a',
  rain: 'amb/amb-rain.m4a',
  dust: 'amb/amb-dust.m4a',
  traffic: 'amb/amb-traffic.m4a'
};
const BGM_PATHS = {
  overview: 'bgm/bgm-overview.m4a',
  operating: 'bgm/bgm-operating.m4a'
};
export const AU_TIMBRE = {
  exc: { detune: 7 },
  loa: { detune: -5 },
  drl: { detune: 11 },
  gar: { detune: -9 },
  rol: { detune: 3 },
  crn: { detune: -7 },
  mix: { detune: 5 },
  dmp: { detune: -6 }
};

export function createAudioSystem({ storage, onSyncDom, assetBank: customAssetBank } = {}) {
  const assetBank = customAssetBank || createAudioAssetBank();
  const auSt = {
    ctx: null, master: null, music: null, sfx: null, amb: null, mach: null, noise: null, eng: {}, wind: null, rainG: null, trG: null,
    voiceGain: null, voiceSrc: null, activeBgm: null, ambLoops: {}, bgmLoops: {}, pendingLoads: new Set(),
    ready: false, muted: false, musicOn: true, voiceOn: true, rhythmOn: true, volM: 0.5, volS: 0.8, volV: 0.95,
    voiceStyle: 'warm', zhVoices: [], voiceObj: null, voiceName: '', voiceRank: 0, voicesBound: false,
    pitch: 1.0, colSounds: 0, lastColTier: null, autoAcc: 0, beatT: 0, beat: 0, duck: 0, sub: null, subT: 0, birdT: 6, speakT: 0,
    vq: [], vqMax: 3, vqLast: {}, vqBusy: false, vqTimer: 0, vqDelayTimer: 0, vqSeq: 0, chug: {}, hitCd: {}, squealCd: {}, transients: 0, beepT: 0
  };

  function ensureAssetLoaded(relPath) {
    if (!auSt.ctx || !relPath || !assetBank.hasAsset?.(relPath)) return;
    if (assetBank.getBuffer?.(relPath) || auSt.pendingLoads.has(relPath)) return;
    auSt.pendingLoads.add(relPath);
    Promise.resolve(assetBank.loadBuffer?.(auSt.ctx, relPath))
      .catch(() => null)
      .finally(() => auSt.pendingLoads.delete(relPath));
  }

  function auPlayBuffer(buf, { bus = auSt.sfx, gain = 0.72, rate = 1.0, delay = 0 } = {}) {
    if (!buf || !auSt.ctx || !bus) return false;
    try {
      const ctx = auSt.ctx;
      const t = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      if (src.playbackRate) src.playbackRate.value = rate;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      src.connect(g);
      g.connect(bus);
      src.start(t);
      return true;
    } catch (_) {
      return false;
    }
  }

  function auTryPlaySfxAsset(name, opt = {}) {
    const relPath = SFX_PATHS[name];
    if (!relPath) return false;
    const buf = assetBank.getBuffer?.(relPath);
    if (buf) return auPlayBuffer(buf, opt);
    ensureAssetLoaded(relPath);
    return false;
  }

  function auGain(v, dest) {
    const g = auSt.ctx.createGain();
    g.gain.value = v;
    g.connect(dest);
    return g;
  }

  function auFilter(type, freq, q) {
    const f = auSt.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q === undefined ? 0.7 : q;
    return f;
  }

  function auPlayChime(pri) {
    if (!auSt.ready || auSt.muted || !auSt.ctx) return;
    const ctx = auSt.ctx;
    const t0 = ctx.currentTime + 0.01;
    const notes = pri >= 2 ? [523.25, 659.25] : [440, 554.37];
    const vol = Math.min(0.065, 0.036 * Math.max(0.4, auSt.volV));
    notes.forEach((freq, i) => {
      const t = t0 + i * 0.11;
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t);
      o2.type = 'sine';
      o2.frequency.setValueAtTime(freq * 2, t);
      const g2 = ctx.createGain();
      g2.gain.value = 0.16;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      o.connect(g);
      o2.connect(g2);
      g2.connect(g);
      g.connect(auSt.sfx);
      o.start(t);
      o.stop(t + 0.4);
      o2.start(t);
      o2.stop(t + 0.4);
    });
  }

  const voice = createVoiceEngine({
    auSt,
    storage,
    onChime: auPlayChime,
    onInitAudio: () => auInit(),
    onSyncDom,
    assetBank
  });

  function auLoadSettings() {
    try {
      const d = JSON.parse(storage()?.getItem?.(AU_KEY) || '{}');
      if (typeof d.music === 'boolean') auSt.musicOn = d.music;
      if (typeof d.voice === 'boolean') auSt.voiceOn = d.voice;
      if (typeof d.rhythm === 'boolean') auSt.rhythmOn = d.rhythm;
      if (typeof d.muted === 'boolean') auSt.muted = d.muted;
      if (typeof d.volM === 'number') auSt.volM = d.volM;
      if (typeof d.volS === 'number') auSt.volS = d.volS;
      if (typeof d.volV === 'number') auSt.volV = d.volV;
      const vs = storage()?.getItem?.(voice.AU_VOICE_STYLE_KEY);
      if (vs && AU_VOICE_STYLES[vs]) auSt.voiceStyle = vs;
    } catch (_) {}
    voice.auScanVoices();
  }

  function auSaveSettings() {
    try {
      storage()?.setItem?.(AU_KEY, JSON.stringify({
        music: auSt.musicOn, voice: auSt.voiceOn, rhythm: auSt.rhythmOn,
        muted: auSt.muted, volM: auSt.volM, volS: auSt.volS, volV: auSt.volV
      }));
      storage()?.setItem?.(voice.AU_VOICE_STYLE_KEY, auSt.voiceStyle);
    } catch (_) {}
  }

  function auEng(id) {
    const ctx = auSt.ctx;
    const e = { id, sampleSrc: null, sampleActive: false };
    e.saw = ctx.createOscillator(); e.saw.type = 'sawtooth'; e.saw.frequency.value = AU_BASE[id];
    e.saw2 = ctx.createOscillator(); e.saw2.type = 'sawtooth'; e.saw2.frequency.value = AU_BASE[id];
    e.saw2.detune.value = AU_TIMBRE[id]?.detune || 0;
    e.harm = ctx.createOscillator(); e.harm.type = 'sine'; e.harm.frequency.value = AU_BASE[id] * 2;
    e.sub = ctx.createOscillator(); e.sub.type = 'triangle'; e.sub.frequency.value = AU_BASE[id] / 2;
    e.lp = ctx.createBiquadFilter(); e.lp.type = 'lowpass'; e.lp.frequency.value = 280; e.lp.Q.value = 0.85;
    e.synthGain = auGain(1, e.lp);
    e.lfo = ctx.createOscillator(); e.lfo.type = 'sine'; e.lfo.frequency.value = id === 'rol' ? 9 : 11;
    e.lfoG = ctx.createGain(); e.lfoG.gain.value = 45;
    e.lfo.connect(e.lfoG); e.lfoG.connect(e.lp.frequency);
    e.saw2g = auGain(0.32, e.synthGain); e.harmG = auGain(0.14, e.synthGain);
    e.g = ctx.createGain(); e.g.gain.value = 0;
    e.hbp = ctx.createBiquadFilter(); e.hbp.type = 'bandpass'; e.hbp.frequency.value = 780; e.hbp.Q.value = 0.9;
    e.hg = ctx.createGain(); e.hg.gain.value = 0;
    e.aux = ctx.createOscillator(); e.aux.type = 'triangle';
    e.aux.frequency.value = id === 'drl' ? 115 : (id === 'crn' ? 84 : (id === 'rol' ? 30 : 62));
    e.ag = ctx.createGain(); e.ag.gain.value = 0;
    e.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const out = e.pan || auSt.mach;
    e.saw.connect(e.synthGain); e.saw2.connect(e.saw2g); e.harm.connect(e.harmG); e.sub.connect(e.synthGain); e.lp.connect(e.g); e.g.connect(out);
    auSt.noise.connect(e.hbp); e.hbp.connect(e.hg); e.hg.connect(out);
    e.aux.connect(e.ag); e.ag.connect(out);
    if (e.pan) e.pan.connect(auSt.mach);
    e.saw.start(); e.saw2.start(); e.harm.start(); e.sub.start(); e.aux.start(); e.lfo.start();
    auSt.eng[id] = e;
  }

  function auInit() {
    if (auSt.ready) return true;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return false;
    try {
      auSt.ctx = new AC();
      const ctx = auSt.ctx;
      auSt.master = ctx.createGain(); auSt.master.gain.value = 0.9; auSt.master.connect(ctx.destination);
      auSt.musicLp = auFilter('lowpass', 1100, 0.55); auSt.musicLp.connect(auSt.master);
      auSt.music = auGain(0, auSt.musicLp); auSt.sfx = auGain(auSt.volS, auSt.master);
      auSt.amb = auGain(1, auSt.master); auSt.mach = auGain(1, auSt.master);
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      auSt.noise = ctx.createBufferSource(); auSt.noise.buffer = buf; auSt.noise.loop = true;
      auSt.wind = auGain(0.012, auSt.amb); auSt.noise.connect(auFilter('bandpass', 430, 0.6)).connect(auSt.wind);
      auSt.rainG = auGain(0, auSt.amb); auSt.noise.connect(auFilter('highpass', 1500, 0.5)).connect(auSt.rainG);
      auSt.trG = auGain(0.014, auSt.amb); auSt.noise.connect(auFilter('lowpass', 190, 0.7)).connect(auSt.trG);
      for (const id of Object.keys(AU_BASE)) auEng(id);
      auSt.noise.start(); auSt.ready = true; auSt.beatT = 0;
      auLoadSettings();
      auSt.master.gain.setTargetAtTime(auSt.muted ? 0 : 0.9, ctx.currentTime, 0.02);
      const curWeather = window.EM?.render?.getStats?.().weather || 'sunny';
      Promise.resolve(assetBank.preloadCore?.(ctx, curWeather)).catch(() => {});
      onSyncDom?.();
      return true;
    } catch (_) {
      return false;
    }
  }

  function auPlayTone(freq, dur, vol, type = 'triangle', delay = 0) {
    if (!Number.isFinite(freq) || freq <= 0 || auSt.muted || !auSt.ready || !auSt.ctx) return;
    const ctx = auSt.ctx;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(auSt.sfx); o.start(t); o.stop(t + dur + 0.02);
  }

  function auNote(freq, t, dur, vol, type) {
    if (!Number.isFinite(freq) || freq <= 0) return;
    const ctx = auSt.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(auSt.music); o.start(t); o.stop(t + dur + 0.03);
  }

  function auPad(freqs, t, dur, vol) {
    const ctx = auSt.ctx;
    const lp = auFilter('lowpass', 1150, 0.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g); g.connect(auSt.music);
    for (const f of freqs) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      o.connect(lp); o.start(t); o.stop(t + dur + 0.05);
    }
  }

  function auBurst(t, dur, vol, freq) {
    const ctx = auSt.ctx;
    const src = ctx.createBufferSource();
    const bp = auFilter('bandpass', freq || 1200, 0.9);
    const g = ctx.createGain();
    src.buffer = auSt.noise.buffer;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(auSt.sfx);
    src.start(t, Math.random() * 1.2); src.stop(t + dur + 0.03);
  }

  function auSig(id) {
    const m = window.EM?.machines?.[id];
    const d = (m && m.getDebug && m.getDebug()) || {};
    const p = m?.getRig?.()?.root?.position;
    const act = Math.min(1, (Math.abs(d.v || 0) + Math.abs(d.slew || 0) * 0.8 + Math.abs(d.hoist || 0) * 0.7 + Math.abs(d.rpm || 0) * 0.01) / 2.6);
    const load = Math.min(1, Math.abs(d.press || 0) * 0.02 + Math.abs(d.massT || 0) * 0.4 + Math.abs(d.avgComp || 0) * 0.9 + Math.abs(d.phaseL || 0) * 0.35 + Math.abs(d.headY || 0) * 0.06);
    return { act, load, x: p?.x || 0, z: p?.z || 0 };
  }

  function auMusicSched() {
    const ctx = auSt.ctx;
    if (!ctx || !auSt.musicOn || auSt.muted) return;
    const op = state.mode === 'Operating';
    const spb = 60 / (op ? 96 : 66);
    if (!auSt.beatT || auSt.beatT < ctx.currentTime - 0.4) auSt.beatT = ctx.currentTime + 0.08;
    while (auSt.beatT < ctx.currentTime + 0.5) {
      const t = auSt.beatT, b = auSt.beat, blk = (b >> 4) & 1;
      const bank = (op ? blk === 1 : blk === 0) ? AU_CHORDS_B : AU_CHORDS;
      const ch = bank[(b >> 2) % bank.length];
      if ((b & 3) === 0) auPad(ch, t, spb * 4.1, 0.05);
      if ((b & 1) === 0) auNote(ch[0] / 2, t, spb * 1.7, 0.065, 'sine');
      auNote(ch[[0, 1, 2, 1][b & 3]] * 2, t + spb * 0.5, spb * 0.55, 0.012, 'sine');
      if (op && auSt.rhythmOn && (b & 1)) auBurst(t, 0.04, 0.008, 3200);
      auSt.beatT += spb; auSt.beat++;
    }
  }

  const MACHINE_IDS = Object.keys(AU_BASE);

  function auStepEngines(now, cx, cz) {
    const sel = window.EM?.selectedId || 'exc';
    const op = state.mode === 'Operating';
    const halt = state.paused || auSt.muted;
    let selAct = 0;
    for (let idx = 0; idx < MACHINE_IDS.length; idx++) {
      const id = MACHINE_IDS[idx];
      const e = auSt.eng[id];
      const s = auSig(id);
      if (!e) continue;
      if (id === sel) selAct = s.act;
      const mObj = window.EM?.machines?.[id];
      const mStage = mObj?.getState?.()?.stage;
      const inGarage = mStage === 'GARAGE_STANDBY';
      const dist = Math.hypot(s.x - cx, s.z - cz);
      const near = id === sel && op;
      const att = near ? 1 : Math.max(0, 1 - dist / 95);
      const farAtt = !near && dist > 42 ? 0.3 : 1;
      const h = mObj?.getStats?.()?.heat || 0;

      const fam = ENGINE_FAMILY[id];
      const relPath = fam ? `engine/${fam}.m4a` : null;
      const engBuf = relPath ? assetBank.getBuffer?.(relPath) : null;
      if (!engBuf && relPath) ensureAssetLoaded(relPath);
      if (engBuf && !e.sampleSrc && auSt.ctx) {
        try {
          const src = auSt.ctx.createBufferSource();
          src.buffer = engBuf;
          src.loop = true;
          const dur = Number(engBuf.duration) || 0;
          const offset = dur > 0.2 ? ((idx * 0.43) % dur) : 0;
          src.connect(e.lp);
          src.start(0, offset);
          e.sampleSrc = src;
          e.sampleActive = true;
        } catch (_) {}
      }

      if (e.pan) e.pan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, (s.x - cx) / 45)), now, 0.2);

      if (e.sampleActive && e.sampleSrc) {
        const sampleGain = halt ? 0 : (inGarage ? (near ? 0.014 : 0) : (near ? 0.14 : (0.072 * att * att + 0.006) * farAtt));
        const detOffset = 1 + (AU_TIMBRE[id]?.detune || 0) * 0.0025;
        const rate = Math.max(0.78, Math.min(1.38, (0.78 + 0.48 * s.act + 0.08 * s.load) * (h > 85 ? 1.12 : 1) * detOffset));
        const lpFreq = near ? (2200 + 1600 * s.act + 400 * s.load) : (dist > 55 ? 420 : 680 + 1500 * s.act + 450 * s.load);
        e.synthGain?.gain.setTargetAtTime(0, now, 0.05);
        e.hg.gain.setTargetAtTime(0, now, 0.08);
        e.ag.gain.setTargetAtTime(0, now, 0.08);
        e.g.gain.setTargetAtTime(sampleGain, now, 0.14);
        e.sampleSrc.playbackRate?.setTargetAtTime?.(rate, now, 0.14);
        e.lp.frequency.setTargetAtTime(lpFreq, now, 0.18);
      } else {
        const gain = halt ? 0 : (inGarage ? (near ? 0.004 : 0) : (near ? 0.042 : (0.024 * att * att + 0.002) * farAtt));
        const f = (AU_BASE[id] * (0.78 + 0.44 * s.act) - 0.1 * s.load * AU_BASE[id]) * (h > 85 ? 1.15 : 1);
        e.synthGain?.gain.setTargetAtTime(1, now, 0.05);
        e.g.gain.setTargetAtTime(gain, now, 0.14);
        e.saw.frequency.setTargetAtTime(f, now, 0.14);
        e.saw2?.frequency.setTargetAtTime(f, now, 0.14);
        e.harm?.frequency.setTargetAtTime(f * 2, now, 0.14);
        e.sub.frequency.setTargetAtTime(f / 2, now, 0.14);
        e.lfo?.frequency.setTargetAtTime(7 + s.act * 7.5, now, 0.18);
        e.lp.frequency.setTargetAtTime(near ? 560 : (dist > 55 ? 180 : 190 + 340 * s.act + 140 * s.load), now, 0.18);
        e.hg.gain.setTargetAtTime(halt || inGarage ? 0 : 0.002 + 0.015 * s.load * (0.65 + 0.35 * Math.sin(now * 5 + id.length)), now, 0.1);
        const auxOn = !inGarage && (id === 'drl' ? s.act > 0.12 : id === 'rol' ? s.act > 0.04 : id === 'crn' ? s.act > 0.08 : false);
        e.ag.gain.setTargetAtTime(halt || !auxOn ? 0 : (near ? 0.014 : 0.008 * att * farAtt), now, 0.12);
        if (!halt && !inGarage) {
          if ((id === 'exc' || id === 'loa' || id === 'gar' || id === 'dmp') && s.act > 0.06 && now >= (auSt.chug[id] || 0)) {
            auBurst(now, 0.055, 0.016 * Math.max(0.25, s.load), 240);
            auSt.chug[id] = now + 1 / (0.6 + 2.8 * s.act);
          }
          if (s.act > 0.55 && now >= (auSt.hitCd[id] || 0)) {
            auBurst(now, 0.055, 0.018, 680 + Math.random() * 240);
            auPlayTone(420, 0.04, 0.009, 'triangle');
            auSt.transients++;
            auSt.hitCd[id] = now + 1.4;
          }
          if ((id === 'drl' || id === 'gar' || id === 'rol' || id === 'mix') && s.act > 0.3 && now >= (auSt.squealCd[id] || 0)) {
            auBurst(now, 0.22, 0.016, id === 'drl' ? 320 : 620);
            auPlayTone(125 + 24 * s.load, 0.22, 0.012, 'triangle');
            auSt.transients++;
            auSt.squealCd[id] = now + 2.6;
          }
        }
      }

      if (!halt && !inGarage && near && (mObj?.getDebug?.()?.v || 0) < -0.22 && now >= auSt.beepT) {
        auSfx('backup-beep');
        auSt.beepT = now + 0.85;
      }
    }
    auSt.pitch = Math.min(1.4, Math.max(0.8, 0.8 + selAct * 0.6));
  }

  function auBird() {
    const ctx = auSt.ctx;
    const base = 1900 + Math.random() * 900;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
      const t = ctx.currentTime + i * 0.13;
      const o = ctx.createOscillator();
      const g = auGain(0.0001, auSt.sfx);
      o.type = 'sine';
      o.frequency.setValueAtTime(base + i * 90, t);
      o.frequency.exponentialRampToValueAtTime(base + 300 + i * 60, t + 0.09);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.016, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g); o.start(t); o.stop(t + 0.15);
    }
  }

  function ensureLoopLayer(store, key, relPath, dest) {
    if (store[key] || !auSt.ctx || !dest) return;
    const buf = assetBank.getBuffer?.(relPath);
    if (!buf) {
      ensureAssetLoaded(relPath);
      return;
    }
    try {
      const src = auSt.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = auGain(0, dest);
      src.connect(gain);
      src.start(0);
      store[key] = { src, gain };
    } catch (_) {}
  }

  function auStepAmbience(now, halt, w, op) {
    ensureLoopLayer(auSt.ambLoops, w, AMB_PATHS[w] || AMB_PATHS.sunny, auSt.amb);
    ensureLoopLayer(auSt.ambLoops, 'traffic', AMB_PATHS.traffic, auSt.amb);

    const targets = {
      sunny: !halt && w === 'sunny' ? 0.28 : 0,
      rain: !halt && w === 'rain' ? 0.36 : 0,
      dust: !halt && w === 'dust' ? 0.30 : 0,
      traffic: !halt ? (op ? 0.08 : 0.16) : 0
    };
    for (const [key, layer] of Object.entries(auSt.ambLoops)) {
      layer?.gain?.gain.setTargetAtTime(targets[key] || 0, now, 0.45);
    }

    const hasSunnyReal = !!auSt.ambLoops.sunny;
    const hasRainReal = !!auSt.ambLoops.rain;
    const hasDustReal = !!auSt.ambLoops.dust;
    const hasTrafficReal = !!auSt.ambLoops.traffic;
    const windMutedByReal = w === 'dust' ? hasDustReal : (w === 'sunny' ? hasSunnyReal : false);

    auSt.wind?.gain.setTargetAtTime(halt || windMutedByReal ? 0 : (w === 'dust' ? 0.03 : 0.012 + 0.005 * Math.sin(now * 0.6)), now, 0.4);
    auSt.rainG?.gain.setTargetAtTime(halt || w !== 'rain' || hasRainReal ? 0 : 0.05, now, 0.5);
    auSt.trG?.gain.setTargetAtTime(halt || hasTrafficReal ? 0 : (op ? 0.008 : 0.016), now, 0.5);
    if (!halt && w !== 'rain' && !(w === 'sunny' && hasSunnyReal) && now > auSt.birdT) {
      auBird();
      auSt.birdT = now + 5 + Math.random() * 9;
    }
  }

  function auStepBgm(now, halt, op) {
    ensureLoopLayer(auSt.bgmLoops, 'overview', BGM_PATHS.overview, auSt.music);
    ensureLoopLayer(auSt.bgmLoops, 'operating', BGM_PATHS.operating, auSt.music);

    const hasOverview = !!auSt.bgmLoops.overview;
    const hasOperating = !!auSt.bgmLoops.operating;
    if (!hasOverview && !hasOperating) {
      auSt.activeBgm = null;
      auSt.musicLp?.frequency.setTargetAtTime(1100, now, 0.3);
      return false;
    }

    const wantOp = op && auSt.rhythmOn;
    const musicActive = !halt && auSt.musicOn;
    let gOverview = 0;
    let gOperating = 0;
    if (musicActive) {
      if (hasOverview && hasOperating) {
        gOverview = wantOp ? 0 : 0.42;
        gOperating = wantOp ? 0.42 : 0;
      } else if (hasOverview) {
        gOverview = 0.42;
      } else {
        gOperating = 0.42;
      }
    }

    auSt.bgmLoops.overview?.gain?.gain.setTargetAtTime(gOverview, now, 0.4);
    auSt.bgmLoops.operating?.gain?.gain.setTargetAtTime(gOperating, now, 0.4);
    auSt.musicLp?.frequency.setTargetAtTime(op && !auSt.rhythmOn ? 1500 : 18000, now, 0.35);

    if (!musicActive) auSt.activeBgm = null;
    else if (wantOp && hasOperating) auSt.activeBgm = 'bgm-operating';
    else if (hasOverview) auSt.activeBgm = 'bgm-overview';
    else auSt.activeBgm = 'bgm-operating';

    return true;
  }

  function auStep() {
    if (!auSt.ready || !auSt.ctx) return;
    const ctx = auSt.ctx;
    const now = ctx.currentTime;
    const cam = window.EM?.camera;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const cx = cam?.position?.x || 0;
    const cz = cam?.position?.z || 0;
    const halt = state.paused || auSt.muted;
    const ducking = now < auSt.duck;
    auStepEngines(now, cx, cz);
    auSt.master.gain.setTargetAtTime(auSt.muted ? 0 : 0.9, now, 0.05);
    auSt.sfx.gain.setTargetAtTime(auSt.volS * (ducking ? 0.55 : 1), now, 0.1);
    auSt.amb.gain.setTargetAtTime(ducking ? 0.48 : 1, now, 0.1);
    auSt.mach.gain.setTargetAtTime(ducking ? 0.48 : 1, now, 0.1);
    auSt.music.gain.setTargetAtTime(halt || !auSt.musicOn ? 0 : auSt.volM * (ducking ? 0.28 : 1), now, 0.18);
    const w = window.EM?.render?.getStats?.().weather || 'sunny';
    const op = state.mode === 'Operating';
    auStepAmbience(now, halt, w, op);
    const usingRealBgm = auStepBgm(now, halt, op);
    if (!halt && !usingRealBgm) auMusicSched();
  }

  function auPlayCollision(tier = 'light') {
    auSt.colSounds++;
    auSt.lastColTier = tier;
    const normTier = tier === 'heavy' ? 'heavy' : (tier === 'medium' ? 'medium' : 'light');
    const colKey = `col-${normTier}`;
    const playedReal = auSt.ready && !auSt.muted && auTryPlaySfxAsset(colKey, {
      gain: normTier === 'heavy' ? 0.85 : (normTier === 'medium' ? 0.72 : 0.6),
      rate: 0.96 + Math.random() * 0.08
    });
    if (!playedReal) {
      const t = auSt.ctx?.currentTime || 0;
      if (auSt.ready && !auSt.muted) {
        if (normTier === 'medium') auBurst(t, 0.2, 0.1, 260);
        else if (normTier === 'heavy') { auBurst(t, 0.34, 0.14, 180); auBurst(t, 0.12, 0.1, 2600); }
        else auBurst(t, 0.1, 0.06, 900);
      }
      if (normTier === 'light') auPlayTone(95, 0.11, 0.055, 'sine');
      else if (normTier === 'medium') auPlayTone(135, 0.2, 0.09, 'triangle');
      else { auPlayTone(64, 0.32, 0.15, 'triangle'); auPlayTone(185, 0.15, 0.07, 'triangle'); }
    }
    onSyncDom?.();
  }

  function auSetMuted(m) {
    auSt.muted = m === undefined ? !auSt.muted : !!m;
    if (auSt.ctx) auSt.master.gain.setTargetAtTime(auSt.muted ? 0 : 0.9, auSt.ctx.currentTime, 0.05);
    if (auSt.muted) voice.auCancelVoice();
    auSaveSettings();
    onSyncDom?.();
    return auSt.muted;
  }

  function auSetMusic(v) {
    auSt.musicOn = v === undefined ? !auSt.musicOn : !!v;
    auSt.beatT = 0; auSaveSettings();
    return auSt.musicOn;
  }

  function auSetVoice(v) {
    auSt.voiceOn = v === undefined ? !auSt.voiceOn : !!v;
    if (!auSt.voiceOn) voice.auCancelVoice();
    auSaveSettings();
    return auSt.voiceOn;
  }

  function auSetRhythm(v) {
    auSt.rhythmOn = v === undefined ? !auSt.rhythmOn : !!v;
    auSaveSettings();
    onSyncDom?.();
    return auSt.rhythmOn;
  }

  function auSetVol(kind, v) {
    const k = kind === 'music' ? 'volM' : (kind === 'voice' ? 'volV' : 'volS');
    auSt[k] = Math.max(0, Math.min(1, Number(v) || 0));
    auSaveSettings();
    if (auSt.ctx) {
      if (k === 'volS' && auSt.sfx) auSt.sfx.gain.setTargetAtTime(auSt.volS, auSt.ctx.currentTime, 0.02);
      if (k === 'volM' && auSt.music) auSt.music.gain.setTargetAtTime(auSt.musicOn && !auSt.muted ? auSt.volM : 0, auSt.ctx.currentTime, 0.02);
      if (k === 'volV' && auSt.voiceGain) auSt.voiceGain.gain.setTargetAtTime(auSt.volV, auSt.ctx.currentTime, 0.02);
    }
    return auSt[k];
  }

  function auPlayFilteredHorn(isTruck) {
    if (auSt.muted || !auSt.ready || !auSt.ctx) return;
    const ctx = auSt.ctx;
    const t = ctx.currentTime;
    const freqs = isTruck ? [185, 233.08] : [329.63, 415.3];
    const dur = isTruck ? 0.36 : 0.24;
    const lp = auFilter(isTruck ? 'lowpass' : 'bandpass', isTruck ? 920 : 1400, isTruck ? 0.8 : 1.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(isTruck ? 0.052 : 0.04, t + 0.02);
    g.gain.setValueAtTime(isTruck ? 0.048 : 0.036, t + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g);
    g.connect(auSt.sfx);
    freqs.forEach((f, idx) => {
      const o = ctx.createOscillator();
      o.type = idx === 0 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(f, t);
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.03);
    });
  }

  function auSfx(name, opt = {}) {
    if (!auSt.ready || auSt.muted) return;
    if (name === 'horn') {
      const mid = opt?.machineId || window.EM?.selectedId || 'exc';
      const isTruck = TRUCK_HORN_IDS.has(mid);
      const relPath = isTruck ? 'sfx/horn-truck.m4a' : 'sfx/horn-mach.m4a';
      const buf = assetBank.getBuffer?.(relPath);
      if (buf && auPlayBuffer(buf, { bus: auSt.sfx, gain: 0.76, rate: 0.99 + Math.random() * 0.02 })) return;
      ensureAssetLoaded(relPath);
      auPlayFilteredHorn(isTruck);
      return;
    }

    if (SFX_PATHS[name]) {
      const fixedPitch = name === 'fanfare' || name === 'card' || name === 'dispatch' || name === 'backup-beep' || name === 'backupBeep';
      const gain = name === 'fanfare' ? 0.65 : (name === 'click' || name === 'toggle' ? 0.55 : 0.72);
      if (auTryPlaySfxAsset(name, { gain, rate: fixedPitch ? 1.0 : (0.96 + Math.random() * 0.08) })) return;
    }

    const t = auSt.ctx.currentTime;
    if (name === 'dig') { auBurst(t, 0.24, 0.065, 290); auPlayTone(78, 0.16, 0.032, 'triangle'); }
    else if (name === 'dump') { auBurst(t, 0.36, 0.07, 180); auPlayTone(62, 0.28, 0.035, 'sine'); }
    else if (name === 'clank') { auBurst(t, 0.09, 0.04, 820); auPlayTone(290, 0.16, 0.03, 'triangle'); }
    else if (name === 'pack') { auBurst(t, 0.3, 0.05, 240); auPlayTone(105, 0.14, 0.03, 'triangle'); }
    else if (name === 'thud') { auBurst(t, 0.16, 0.04, 150); auPlayTone(54, 0.24, 0.07, 'sine'); }
    else if (name === 'toggle') { auPlayTone(520, 0.05, 0.04, 'triangle', 0); auPlayTone(780, 0.06, 0.045, 'triangle', 0.055); }
    else if (name === 'dispatch') { auPlayTone(587.33, 0.08, 0.045, 'sine', 0); auPlayTone(880, 0.12, 0.05, 'sine', 0.09); }
    else if (name === 'card') { auPlayTone(523.25, 0.14, 0.04, 'sine', 0); auPlayTone(659.25, 0.18, 0.04, 'sine', 0.04); }
    else if (name === 'propCrash' || name === 'prop-crash') {
      auBurst(t, 0.28, 0.11, 420);
      auBurst(t + 0.04, 0.18, 0.08, 1650);
      auPlayTone(92, 0.22, 0.075, 'sawtooth');
    }
    else if (name === 'carAlarm' || name === 'car-alarm') {
      auPlayTone(880, 0.12, 0.048, 'square', 0);
      auPlayTone(1175, 0.12, 0.048, 'square', 0.14);
      auPlayTone(880, 0.12, 0.045, 'square', 0.28);
    }
    else if (name === 'spark') {
      auBurst(t, 0.11, 0.075, 3600);
      auPlayTone(2200, 0.06, 0.032, 'sawtooth', 0.01);
      auPlayTone(1540, 0.07, 0.025, 'triangle', 0.05);
    }
    else if (name === 'backup-beep' || name === 'backupBeep') {
      auPlayTone(940, 0.09, 0.018, 'sine');
    }
    else if (name === 'steam-release' || name === 'steamRelease') {
      auBurst(t, 0.32, 0.055, 2200);
    }
    else if (name === 'fanfare') [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => auPlayTone(f, i === 3 ? 0.36 : 0.14, 0.055, 'triangle', i * 0.09));
    else auPlayTone(660 * (0.92 + Math.random() * 0.16), 0.045, 0.045, 'triangle');
  }

  function stepHeat(id, st, working, dt, showToast) {
    const isPl = st.ctrlMode === 'PLAYER';
    if (st.coolT > 0) {
      st.coolT = Math.max(0, st.coolT - dt);
      if (st.coolT === 0) { st.heat = 45; st.heatWarned = false; }
      return true;
    }
    st.heat = Math.max(0, Math.min(100, (st.heat || 0) + (working ? 12 : -8) * dt));
    const warnTh = isPl ? 85 : 95;
    const tripTh = isPl ? 100 : 95;
    if (st.heat > warnTh && !st.heatWarned) {
      st.heatWarned = true;
      if (isPl) voice.auSpeak('液压油温偏高，歇一下', { pri: 3, key: `heat:${id}` });
    } else if (st.heat < warnTh - 10) st.heatWarned = false;
    if (st.heat >= tripTh) {
      st.heat = tripTh; st.coolT = 6;
      if (isPl) {
        showToast?.('液压过热保护：停机冷却 6 秒');
        voice.auSpeak('液压系统过热，强制停机冷却六秒。', { pri: 3, key: `overheat:${id}` });
        auSfx('steam-release');
      }
      return true;
    }
    return false;
  }

  auLoadSettings();
  on('collision', (ev) => auPlayCollision(ev?.tier || 'light'));
  on('soil:change', (ev) => auPlayTone(ev?.kind === 'dig' ? 76 : 64, 0.08, 0.03, 'triangle'));
  on('phase:done', () => auSfx('fanfare'));
  on('game:done', () => auSfx('fanfare'));

  function handleAudioKey(e) {
    auInit();
    if (window.EM?.ui?.isBusy?.()) return;
    if (e.code === 'KeyM') { auSetMuted(); window.EM?.toast?.(auSt.muted ? '已静音' : '声音开启'); }
    else if (e.code === 'KeyB') { auSetMusic(); window.EM?.toast?.(auSt.musicOn ? '音乐开启' : '音乐关闭'); }
    else if (e.code === 'KeyY') { auSetVoice(); window.EM?.toast?.(auSt.voiceOn ? '语音讲解开启' : '语音关闭（仅字幕）'); }
    else if (e.code === 'KeyR') { const rOn = auSetRhythm(); window.EM?.toast?.(rOn ? '施工节奏音：开' : '施工节奏音：关'); }
  }

  return {
    auSt,
    stepHeat,
    handleAudioKey,
    api: {
      init: auInit,
      step: auStep,
      setMuted: auSetMuted,
      isMuted: () => auSt.muted,
      setMusic: auSetMusic,
      isMusic: () => auSt.musicOn,
      setVoice: auSetVoice,
      isVoice: () => auSt.voiceOn,
      setRhythm: auSetRhythm,
      isRhythm: () => auSt.rhythmOn,
      setVoiceStyle: voice.auSetVoiceStyle,
      getVoiceInfo: voice.auGetVoiceInfo,
      cleanSpeechText: voice.auCleanSpeechText,
      setVol: auSetVol,
      getVols: () => ({ m: auSt.volM, s: auSt.volS, v: auSt.volV }),
      playSfx: auSfx,
      speak: voice.auSpeak,
      cancelVoice: voice.auCancelVoice,
      playCollision: auPlayCollision,
      playClick: () => auSfx('click'),
      getStats: () => {
        const bankStats = assetBank.getStats?.() || {};
        const activeEngineSamples = Object.values(auSt.eng).filter((e) => e?.sampleActive).length;
        return {
          ready: auSt.ready, muted: auSt.muted, music: auSt.musicOn, voice: auSt.voiceOn, rhythm: auSt.rhythmOn,
          voiceStyle: auSt.voiceStyle, voiceInfo: voice.auGetVoiceInfo(),
          pitch: +auSt.pitch.toFixed(2), colSounds: auSt.colSounds, transients: auSt.transients, beat: auSt.beat,
          vols: { m: auSt.volM, s: auSt.volS, v: auSt.volV }, vq: voice.auVoiceQueue(),
          bus: {
            master: +(auSt.master?.gain.value || 0).toFixed(2),
            music: +(auSt.music?.gain.value || 0).toFixed(2),
            amb: +(auSt.amb?.gain.value || 0).toFixed(2),
            mach: +(auSt.mach?.gain.value || 0).toFixed(2),
            sfx: +(auSt.sfx?.gain.value || 0).toFixed(2)
          },
          realAssets: {
            manifestLoaded: !!bankStats.manifestLoaded,
            buffersLoaded: bankStats.buffersLoaded || 0,
            voiceMapCount: bankStats.voiceMapCount || 0,
            activeBgm: auSt.activeBgm || null,
            activeEngineSamples
          }
        };
      }
    }
  };
}
