import { state, on } from './events.js';
import { createVoiceEngine, AU_VOICE_STYLES } from './voice.js';

const AU_KEY = 'em_audio_v1';
const AU_CHORDS = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]];
const AU_CHORDS_B = [[196, 246.94, 293.66], [174.61, 220, 261.63], [146.83, 196, 246.94], [164.81, 207.65, 246.94]];
const AU_BASE = { exc: 44, loa: 52, drl: 60, gar: 46, rol: 38, crn: 50 };
export const AU_TIMBRE = {
  exc: { detune: 7 },
  loa: { detune: -5 },
  drl: { detune: 12 },
  gar: { detune: -9 },
  rol: { detune: 3 },
  crn: { detune: -7 }
};

export function createAudioSystem({ storage, onSyncDom }) {
  const auSt = {
    ctx: null, master: null, music: null, sfx: null, amb: null, mach: null, noise: null, eng: {}, wind: null, rainG: null, trG: null,
    ready: false, muted: false, musicOn: true, voiceOn: true, rhythmOn: true, volM: 0.5, volS: 0.8, volV: 0.95,
    voiceStyle: 'warm', zhVoices: [], voiceObj: null, voiceName: '', voiceRank: 0, voicesBound: false,
    pitch: 1.0, colSounds: 0, lastColTier: null, autoAcc: 0, beatT: 0, beat: 0, duck: 0, sub: null, subT: 0, birdT: 6, speakT: 0,
    vq: [], vqMax: 3, vqLast: {}, vqBusy: false, vqTimer: 0, vqSeq: 0, chug: {}, hitCd: {}, squealCd: {}, transients: 0, beepT: 0
  };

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
    onSyncDom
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
    const e = { id };
    e.saw = ctx.createOscillator(); e.saw.type = 'sawtooth'; e.saw.frequency.value = AU_BASE[id];
    e.saw2 = ctx.createOscillator(); e.saw2.type = 'sawtooth'; e.saw2.frequency.value = AU_BASE[id];
    e.saw2.detune.value = AU_TIMBRE[id]?.detune || 0;
    e.harm = ctx.createOscillator(); e.harm.type = 'sine'; e.harm.frequency.value = AU_BASE[id] * 2;
    e.sub = ctx.createOscillator(); e.sub.type = 'square'; e.sub.frequency.value = AU_BASE[id] / 2;
    e.lp = ctx.createBiquadFilter(); e.lp.type = 'lowpass'; e.lp.frequency.value = 900;
    e.saw2g = auGain(0.35, e.lp); e.harmG = auGain(0.18, e.lp);
    e.g = ctx.createGain(); e.g.gain.value = 0;
    e.hbp = ctx.createBiquadFilter(); e.hbp.type = 'bandpass'; e.hbp.frequency.value = 1250; e.hbp.Q.value = 1.1;
    e.hg = ctx.createGain(); e.hg.gain.value = 0;
    e.aux = ctx.createOscillator(); e.aux.type = id === 'rol' ? 'sine' : 'triangle';
    e.aux.frequency.value = id === 'drl' ? 165 : (id === 'crn' ? 96 : (id === 'rol' ? 31 : 70));
    e.ag = ctx.createGain(); e.ag.gain.value = 0;
    e.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const out = e.pan || auSt.mach;
    e.saw.connect(e.lp); e.saw2.connect(e.saw2g); e.harm.connect(e.harmG); e.sub.connect(e.lp); e.lp.connect(e.g); e.g.connect(out);
    auSt.noise.connect(e.hbp); e.hbp.connect(e.hg); e.hg.connect(out);
    e.aux.connect(e.ag); e.ag.connect(out);
    if (e.pan) e.pan.connect(auSt.mach);
    e.saw.start(); e.saw2.start(); e.harm.start(); e.sub.start(); e.aux.start();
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
      auSt.music = auGain(0, auSt.master); auSt.sfx = auGain(auSt.volS, auSt.master);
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
      if ((b & 1) === 0) auNote(ch[0] / 2, t, spb * 1.7, 0.075, 'sine');
      auNote(ch[[0, 1, 2, 1][b & 3]] * 2, t + spb * 0.5, spb * 0.55, 0.02, 'triangle');
      if (op && auSt.rhythmOn && (b & 1)) auBurst(t, 0.05, 0.012, 7000);
      auSt.beatT += spb; auSt.beat++;
    }
  }

  function auStepEngines(now, cx, cz) {
    const sel = window.EM?.selectedId || 'exc';
    const op = state.mode === 'Operating';
    const halt = state.paused || auSt.muted;
    let selAct = 0;
    for (const id of Object.keys(AU_BASE)) {
      const e = auSt.eng[id];
      const s = auSig(id);
      if (!e) continue;
      if (id === sel) selAct = s.act;
      const dist = Math.hypot(s.x - cx, s.z - cz);
      const near = id === sel && op;
      const att = near ? 1 : Math.max(0, 1 - dist / 110);
      const farAtt = !near && dist > 45 ? 0.35 : 1;
      const gain = halt ? 0 : (near ? 0.05 : (0.03 * att * att + 0.004) * farAtt);
      const h = window.EM?.machines?.[id]?.getStats?.()?.heat || 0;
      const f = (AU_BASE[id] * (0.75 + 0.5 * s.act) - 0.12 * s.load * AU_BASE[id]) * (h > 85 ? 1.18 : 1);
      e.g.gain.setTargetAtTime(gain, now, 0.12);
      e.saw.frequency.setTargetAtTime(f, now, 0.14);
      e.saw2?.frequency.setTargetAtTime(f, now, 0.14);
      e.harm?.frequency.setTargetAtTime(f * 2, now, 0.14);
      e.sub.frequency.setTargetAtTime(f / 2, now, 0.14);
      e.lp.frequency.setTargetAtTime(near ? 2200 : (dist > 60 ? 400 : 300 + 1600 * s.act + 500 * s.load), now, 0.16);
      e.hg.gain.setTargetAtTime(halt ? 0 : 0.004 + 0.02 * s.load * (0.6 + 0.4 * Math.sin(now * 6 + id.length)), now, 0.09);
      const auxOn = id === 'drl' ? s.act > 0.12 : id === 'rol' ? s.act > 0.04 : id === 'crn' ? s.act > 0.08 : false;
      e.ag.gain.setTargetAtTime(halt || !auxOn ? 0 : (near ? 0.02 : 0.011 * att * farAtt), now, 0.1);
      if (e.pan) e.pan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, (s.x - cx) / 45)), now, 0.2);
      if (!halt) {
        if ((id === 'exc' || id === 'loa' || id === 'gar') && s.act > 0.05 && now >= (auSt.chug[id] || 0)) {
          auBurst(now, 0.05, 0.02 * Math.max(0.2, s.load), 300);
          auSt.chug[id] = now + 1 / (0.5 + 3 * s.act);
        }
        if (s.act > 0.55 && now >= (auSt.hitCd[id] || 0)) {
          auBurst(now, 0.05, 0.024, 900 + Math.random() * 500);
          auPlayTone(1500, 0.045, 0.018, 'square');
          auSt.transients++;
          auSt.hitCd[id] = now + 1.2;
        }
        if ((id === 'drl' || id === 'gar' || id === 'rol') && s.act > 0.3 && now >= (auSt.squealCd[id] || 0)) {
          auPlayTone(180 + 40 * s.load, 0.3, 0.02, 'sawtooth');
          auSt.transients++;
          auSt.squealCd[id] = now + 2.4;
        }
        if (near && (window.EM?.machines?.[id]?.getDebug?.()?.v || 0) < -0.22 && now >= auSt.beepT) {
          auPlayTone(1080, 0.11, 0.028, 'sine');
          auSt.beepT = now + 0.75;
        }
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
    auSt.sfx.gain.setTargetAtTime(auSt.volS * (ducking ? 0.5 : 1), now, 0.1);
    auSt.amb.gain.setTargetAtTime(ducking ? 0.5 : 1, now, 0.1);
    auSt.music.gain.setTargetAtTime(halt || !auSt.musicOn ? 0 : auSt.volM * (ducking ? 0.35 : 1), now, 0.2);
    const w = window.EM?.render?.getStats?.().weather || 'sunny';
    const op = state.mode === 'Operating';
    auSt.wind?.gain.setTargetAtTime(halt ? 0 : (w === 'dust' ? 0.03 : 0.012 + 0.005 * Math.sin(now * 0.6)), now, 0.4);
    auSt.rainG?.gain.setTargetAtTime(halt || w !== 'rain' ? 0 : 0.05, now, 0.5);
    auSt.trG?.gain.setTargetAtTime(halt ? 0 : (op ? 0.008 : 0.016), now, 0.5);
    if (!halt && w !== 'rain' && now > auSt.birdT) { auBird(); auSt.birdT = now + 5 + Math.random() * 9; }
    if (!halt) auMusicSched();
  }

  function auPlayCollision(tier = 'light') {
    auSt.colSounds++;
    auSt.lastColTier = tier;
    const t = auSt.ctx?.currentTime || 0;
    if (auSt.ready && !auSt.muted) {
      if (tier === 'medium') auBurst(t, 0.2, 0.1, 260);
      else if (tier === 'heavy') { auBurst(t, 0.34, 0.14, 180); auBurst(t, 0.12, 0.1, 2600); }
      else auBurst(t, 0.1, 0.06, 900);
    }
    if (tier === 'light') auPlayTone(110, 0.12, 0.08);
    else if (tier === 'medium') auPlayTone(210, 0.22, 0.14, 'sawtooth');
    else { auPlayTone(72, 0.35, 0.22, 'sawtooth'); auPlayTone(320, 0.18, 0.12, 'square'); }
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
    }
    return auSt[k];
  }

  function auSfx(name) {
    if (!auSt.ready || auSt.muted) return;
    const t = auSt.ctx.currentTime;
    if (name === 'dig') { auBurst(t, 0.2, 0.06, 340); auPlayTone(92, 0.16, 0.04, 'sawtooth'); }
    else if (name === 'dump') { auBurst(t, 0.34, 0.07, 190); auPlayTone(70, 0.3, 0.04); }
    else if (name === 'clank') { auPlayTone(520, 0.12, 0.05, 'square'); auPlayTone(300, 0.2, 0.035); }
    else if (name === 'pack') { auBurst(t, 0.3, 0.05, 240); auPlayTone(118, 0.12, 0.035); }
    else if (name === 'horn') { auPlayTone(392, 0.22, 0.04, 'square'); }
    else if (name === 'thud') auPlayTone(58, 0.26, 0.08, 'sine');
    else if (name === 'toggle') { auPlayTone(520, 0.05, 0.04, 'triangle', 0); auPlayTone(780, 0.06, 0.045, 'triangle', 0.055); }
    else if (name === 'dispatch') { auPlayTone(587.33, 0.08, 0.045, 'sine', 0); auPlayTone(880, 0.12, 0.05, 'sine', 0.09); }
    else if (name === 'card') { auPlayTone(523.25, 0.14, 0.04, 'sine', 0); auPlayTone(659.25, 0.18, 0.04, 'sine', 0.04); }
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
        if (auSt.ready && !auSt.muted && auSt.ctx) auBurst(auSt.ctx.currentTime, 0.32, 0.055, 2200);
      }
      return true;
    }
    return false;
  }

  auLoadSettings();
  on('collision', (ev) => auPlayCollision(ev?.tier || 'light'));
  on('soil:change', (ev) => auPlayTone(ev?.kind === 'dig' ? 92 : 74, 0.09, 0.045, 'sawtooth'));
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
      getStats: () => ({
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
        }
      })
    }
  };
}
