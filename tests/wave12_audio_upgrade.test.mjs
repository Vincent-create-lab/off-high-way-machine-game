import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createAudioAssetBank } from '../src/core/audioAssets.js';
import { createAudioSystem, ENGINE_FAMILY, AU_TIMBRE } from '../src/core/audio.js';

function createMockAudioContext() {
  const created = {
    bufferSources: [],
    gains: [],
    oscillators: [],
    filters: []
  };

  const makeParam = (initial = 0) => ({
    value: initial,
    targets: [],
    setValueAtTime(v) { this.value = v; },
    setTargetAtTime(v, t, tc) { this.value = v; this.targets.push({ v, t, tc }); },
    exponentialRampToValueAtTime(v) { this.value = v; }
  });

  const ctx = {
    currentTime: 10,
    sampleRate: 44100,
    state: 'running',
    destination: { kind: 'destination' },
    resume: async () => {},
    createGain() {
      const g = {
        gain: makeParam(1),
        connectedTo: [],
        connect(dest) { this.connectedTo.push(dest); return dest; },
        disconnect() {}
      };
      created.gains.push(g);
      return g;
    },
    createBiquadFilter() {
      const f = {
        type: 'lowpass',
        frequency: makeParam(350),
        Q: makeParam(0.7),
        connectedTo: [],
        connect(dest) { this.connectedTo.push(dest); return dest; }
      };
      created.filters.push(f);
      return f;
    },
    createOscillator() {
      const o = {
        type: 'sine',
        frequency: makeParam(440),
        detune: makeParam(0),
        started: false,
        stopped: false,
        connectedTo: [],
        connect(dest) { this.connectedTo.push(dest); return dest; },
        start() { this.started = true; },
        stop() { this.stopped = true; }
      };
      created.oscillators.push(o);
      return o;
    },
    createStereoPanner() {
      return {
        pan: makeParam(0),
        connect(dest) { return dest; }
      };
    },
    createBuffer(channels, length, sampleRate) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: (c) => data[c]
      };
    },
    createBufferSource() {
      const src = {
        buffer: null,
        loop: false,
        playbackRate: makeParam(1),
        started: false,
        stopped: false,
        startOffset: 0,
        onended: null,
        connectedTo: [],
        connect(dest) { this.connectedTo.push(dest); return dest; },
        disconnect() {},
        start(when = 0, offset = 0) {
          this.started = true;
          this.startWhen = when;
          this.startOffset = offset;
        },
        stop() {
          this.stopped = true;
        }
      };
      created.bufferSources.push(src);
      return src;
    },
    async decodeAudioData(arrBuf) {
      return {
        duration: 1.8,
        sampleRate: 44100,
        numberOfChannels: 1,
        byteLength: arrBuf.byteLength
      };
    }
  };

  return { ctx, created };
}

function setupMockDom({ withSpeech = true } = {}) {
  const noop = () => {};
  const spoken = [];
  let cancelCount = 0;

  class MockUtterance {
    constructor(text) {
      this.text = text;
      this.lang = '';
      this.rate = 1;
      this.pitch = 1;
      this.volume = 1;
      this.voice = null;
      this.onend = null;
      this.onerror = null;
    }
  }

  const ss = withSpeech ? {
    getVoices: () => [{ name: 'Tingting', lang: 'zh-CN', localService: true }],
    speak: (u) => { spoken.push(u); },
    cancel: () => { cancelCount++; }
  } : undefined;

  const { ctx, created } = createMockAudioContext();

  globalThis.document = {
    body: { appendChild: noop },
    createElement: () => ({ id: '', style: {}, setAttribute: noop, textContent: '' }),
    getElementById: () => null
  };
  globalThis.window = globalThis.window || globalThis;
  globalThis.window.AudioContext = function MockAC() { return ctx; };
  globalThis.window.speechSynthesis = ss;
  globalThis.window.SpeechSynthesisUtterance = withSpeech ? MockUtterance : undefined;
  globalThis.window.EM = {
    selectedId: 'exc',
    machines: {},
    render: { getStats: () => ({ weather: 'sunny' }) },
    camera: { position: { x: 0, z: 0 } }
  };

  return { ctx, created, spoken, getCancelCount: () => cancelCount };
}

function jsonRes(obj) {
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json; charset=utf-8' }),
    json: async () => obj
  };
}

function htmlRes() {
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
    json: async () => { throw new Error('unexpected json parse on html'); },
    arrayBuffer: async () => new TextEncoder().encode('<!doctype html><html></html>').buffer
  };
}

function audioRes(bytes = 64, contentType = 'audio/mp4') {
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': contentType }),
    arrayBuffer: async () => new Uint8Array(bytes).buffer
  };
}

describe('Wave 12 Hybrid Real-Audio + Synth Fallback Engine', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('1. audioAssets rejects SPA HTML fallback & 404 silently with zero console.error', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn(async (url) => {
      if (url.endsWith('manifest.json') || url.endsWith('voice-map.json')) return htmlRes();
      if (url.endsWith('sfx/dig.m4a')) return htmlRes();
      return { ok: false, status: 404, headers: new Headers({ 'content-type': 'text/plain' }) };
    });

    const bank = createAudioAssetBank({ baseUrl: './audio', fetchImpl: fetchMock });
    const loaded = await bank.loadManifest();
    expect(loaded.manifestLoaded).toBe(false);
    expect(loaded.voiceMapLoaded).toBe(false);

    const { ctx } = createMockAudioContext();
    const digBuf = await bank.loadBuffer(ctx, 'sfx/dig.m4a');
    const missBuf = await bank.loadBuffer(ctx, 'sfx/missing.m4a');
    expect(digBuf).toBeNull();
    expect(missBuf).toBeNull();

    const coreRes = await bank.preloadCore(ctx, 'sunny');
    expect(coreRes).toEqual({ loaded: 0, total: 0 });
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('2. audioAssets caches & deduplicates in-flight loadBuffer calls and resolves voice by key/text/cleanedText', async () => {
    let audioFetches = 0;
    const fetchMock = vi.fn(async (url) => {
      if (url.endsWith('manifest.json')) {
        return jsonRes({
          version: 1,
          assets: {
            'engine-tracked': { path: 'engine/engine-tracked.m4a' },
            dig: { path: 'sfx/dig.m4a' },
            'amb-sunny': { path: 'amb/amb-sunny.m4a' }
          }
        });
      }
      if (url.endsWith('voice-map.json')) {
        return jsonRes({
          byKey: { 'guide:exc': 'voice/guide-exc.m4a' },
          byText: {
            '欢迎来到工地': 'voice/welcome.m4a',
            '第零阶段到第一阶段': 'voice/phase-01.m4a'
          }
        });
      }
      if (url.endsWith('.m4a')) {
        audioFetches++;
        await new Promise((r) => setTimeout(r, 15));
        return audioRes(128, 'audio/mp4');
      }
      return { ok: false, status: 404, headers: new Headers() };
    });

    const bank = createAudioAssetBank({ baseUrl: './audio', fetchImpl: fetchMock });
    expect(bank.getVoiceLabel()).toBe('');
    await bank.loadManifest();
    expect(bank.getVoiceLabel()).toBe('');
    expect(bank.hasAsset('engine/engine-tracked.m4a')).toBe(true);
    expect(bank.hasAsset('./audio/sfx/dig.m4a')).toBe(true);
    expect(bank.hasAsset('sfx/not-in-manifest.m4a')).toBe(false);

    const { ctx } = createMockAudioContext();
    const [b1, b2] = await Promise.all([
      bank.loadBuffer(ctx, 'sfx/dig.m4a'),
      bank.loadBuffer(ctx, 'sfx/dig.m4a')
    ]);
    expect(b1).toBeTruthy();
    expect(b2).toBe(b1);
    expect(audioFetches).toBe(1);

    const b3 = await bank.loadBuffer(ctx, 'sfx/dig.m4a');
    expect(b3).toBe(b1);
    expect(audioFetches).toBe(1);

    expect(bank.resolveVoiceUrl('guide:exc', '其他文本', '其他文本')).toBe('voice/guide-exc.m4a');
    expect(bank.resolveVoiceUrl('unknown-key', '欢迎来到工地', '欢迎来到工地')).toBe('voice/welcome.m4a');
    expect(bank.resolveVoiceUrl('unknown-key', 'P0–P1', '第零阶段到第一阶段')).toBe('voice/phase-01.m4a');
    expect(bank.resolveVoiceUrl('miss', '不存在', '不存在')).toBeNull();
  });

  it('3. ENGINE_FAMILY maps all 8 machines and attaches real looping BufferSource while muting synth oscillators', async () => {
    setupMockDom();
    expect(Object.keys(ENGINE_FAMILY).sort()).toEqual(Object.keys(AU_TIMBRE).sort());
    expect(ENGINE_FAMILY).toEqual({
      exc: 'engine-tracked',
      drl: 'engine-tracked',
      loa: 'engine-loader',
      rol: 'engine-loader',
      dmp: 'engine-truck',
      mix: 'engine-truck',
      gar: 'engine-truck',
      crn: 'engine-crane'
    });

    const fetchMock = vi.fn(async (url) => {
      if (url.endsWith('manifest.json')) {
        return jsonRes({
          assets: {
            'engine-tracked': { path: 'engine/engine-tracked.m4a' },
            'engine-loader': { path: 'engine/engine-loader.m4a' },
            'engine-truck': { path: 'engine/engine-truck.m4a' },
            'engine-crane': { path: 'engine/engine-crane.m4a' }
          }
        });
      }
      if (url.endsWith('voice-map.json')) return jsonRes({ byKey: {}, byText: {} });
      if (url.includes('/engine/')) return audioRes(256, 'video/mp4');
      return { ok: false, status: 404, headers: new Headers() };
    });

    const bank = createAudioAssetBank({ baseUrl: './audio', fetchImpl: fetchMock });
    const sys = createAudioSystem({ storage: () => null, onSyncDom: () => {}, assetBank: bank });
    globalThis.window.EM.machines = {
      exc: { getDebug: () => ({ v: 1.4 }), getState: () => ({ stage: 'WORK' }), getRig: () => ({ root: { position: { x: 0, z: 0 } } }), getStats: () => ({ heat: 20 }) },
      dmp: { getDebug: () => ({ v: 0.4 }), getState: () => ({ stage: 'WORK' }), getRig: () => ({ root: { position: { x: 5, z: 5 } } }), getStats: () => ({ heat: 10 }) }
    };

    expect(sys.api.init()).toBe(true);
    await new Promise((r) => setTimeout(r, 20));
    sys.api.step();

    const stats = sys.api.getStats();
    expect(stats.realAssets.manifestLoaded).toBe(true);
    expect(stats.realAssets.activeEngineSamples).toBe(8);
    expect(sys.auSt.eng.exc.sampleActive).toBe(true);
    expect(sys.auSt.eng.exc.sampleSrc.loop).toBe(true);
    expect(sys.auSt.eng.exc.synthGain.gain.value).toBe(0);
    expect(sys.auSt.eng.exc.sampleSrc.playbackRate.value).toBeGreaterThanOrEqual(0.78);
    expect(sys.auSt.eng.exc.sampleSrc.playbackRate.value).toBeLessThanOrEqual(1.38);
    expect(sys.auSt.eng.dmp.sampleSrc.playbackRate.value).not.toBe(sys.auSt.eng.mix.sampleSrc.playbackRate.value);
  });

  it('4. Dual horns route dmp/mix/gar to horn-truck and others to horn-mach, with filtered synth fallback', async () => {
    const { created } = setupMockDom();
    const fetchMock = vi.fn(async (url) => {
      if (url.endsWith('manifest.json')) {
        return jsonRes({
          assets: {
            'horn-truck': { path: 'sfx/horn-truck.m4a' },
            'horn-mach': { path: 'sfx/horn-mach.m4a' },
            'col-heavy': { path: 'sfx/col-heavy.m4a' }
          }
        });
      }
      if (url.endsWith('voice-map.json')) return jsonRes({ byKey: {}, byText: {} });
      if (url.endsWith('.m4a')) return audioRes(64, 'audio/mp4');
      return { ok: false, status: 404, headers: new Headers() };
    });

    const bank = createAudioAssetBank({ baseUrl: './audio', fetchImpl: fetchMock });
    const sys = createAudioSystem({ storage: () => null, onSyncDom: () => {}, assetBank: bank });
    sys.api.init();

    // Before preload finishes: synth fallback should fire oscillators without throwing
    const oscBefore = created.oscillators.length;
    sys.api.playSfx('horn', { machineId: 'dmp' });
    expect(created.oscillators.length).toBeGreaterThan(oscBefore);

    await new Promise((r) => setTimeout(r, 25));

    const srcBefore = created.bufferSources.length;
    sys.api.playSfx('horn', { machineId: 'dmp' });
    sys.api.playSfx('horn', { machineId: 'exc' });
    sys.api.playCollision('heavy');

    const newSources = created.bufferSources.slice(srcBefore);
    expect(newSources).toHaveLength(3);
    expect(newSources[0].buffer).toBe(bank.getBuffer('sfx/horn-truck.m4a'));
    expect(newSources[1].buffer).toBe(bank.getBuffer('sfx/horn-mach.m4a'));
    expect(newSources[2].buffer).toBe(bank.getBuffer('sfx/col-heavy.m4a'));
    expect(sys.api.getStats().colSounds).toBe(1);
  });

  it('5. Voice engine plays real AI .m4a when mapped, reads voiceLabel, supports cancel/interrupt, and falls back to speechSynthesis', async () => {
    const { created, spoken, getCancelCount } = setupMockDom({ withSpeech: true });
    const fetchMock = vi.fn(async (url) => {
      if (url.endsWith('manifest.json')) return jsonRes({ assets: {} });
      if (url.endsWith('voice-map.json')) {
        return jsonRes({
          provider: 'edge-neural-tts',
          voiceLabel: 'AI 暖声女声 (晓晓)',
          byKey: { 'guide:exc': 'voice/guide-exc.m4a' },
          byText: { '紧急警报': 'voice/alert.m4a' }
        });
      }
      if (url.endsWith('voice/guide-exc.m4a') || url.endsWith('voice/alert.m4a')) {
        return audioRes(200, 'audio/mp4');
      }
      return { ok: false, status: 404, headers: new Headers() };
    });

    const bank = createAudioAssetBank({ baseUrl: './audio', fetchImpl: fetchMock });
    const sys = createAudioSystem({ storage: () => null, onSyncDom: () => {}, assetBank: bank });
    sys.api.init();
    await bank.loadManifest();

    expect(bank.getVoiceLabel()).toBe('AI 暖声女声 (晓晓)');
    const info = sys.api.getVoiceInfo();
    expect(info.voiceName).toBe('AI 暖声女声 (晓晓)');
    expect(info.naturalRank).toBe(100);
    expect(sys.api.getStats().realAssets.voiceMapCount).toBe(2);

    // Fallback label when voiceLabel is omitted in voice-map.json
    const noLabelBank = createAudioAssetBank({
      baseUrl: './audio',
      fetchImpl: vi.fn(async (url) => (url.endsWith('voice-map.json') ? jsonRes({ byKey: { 'k1': 'voice/k1.m4a' }, byText: {} }) : jsonRes({ assets: {} })))
    });
    const sysFallbackLbl = createAudioSystem({ storage: () => null, onSyncDom: () => {}, assetBank: noLabelBank });
    await noLabelBank.loadManifest();
    expect(noLabelBank.getVoiceLabel()).toBe('');
    expect(sysFallbackLbl.api.getVoiceInfo().voiceName).toBe('AI 暖声女声');

    // Hit mapped voice
    const srcBefore = created.bufferSources.length;
    expect(sys.api.speak('开始挖掘吧', { pri: 1, key: 'guide:exc' })).toBe(true);
    await new Promise((r) => setTimeout(r, 20));
    expect(created.bufferSources.length).toBe(srcBefore + 1);
    const voiceSrc1 = created.bufferSources[created.bufferSources.length - 1];
    expect(voiceSrc1.started).toBe(true);

    // Interrupt with pri >= 3 stops previous AudioBufferSourceNode
    expect(sys.api.speak('紧急警报', { pri: 3, key: 'alert:1' })).toBe(true);
    expect(voiceSrc1.stopped).toBe(true);
    await new Promise((r) => setTimeout(r, 220));
    const voiceSrc2 = created.bufferSources[created.bufferSources.length - 1];
    expect(voiceSrc2.started).toBe(true);

    // Cancel stops active source
    sys.api.cancelVoice();
    expect(voiceSrc2.stopped).toBe(true);
    expect(getCancelCount()).toBeGreaterThanOrEqual(1);

    // Unmapped text falls back to speechSynthesis
    expect(sys.api.speak('未录制台词走系统朗读', { pri: 1, key: 'unmapped:1' })).toBe(true);
    expect(spoken.length).toBe(1);
    expect(spoken[0].text).toContain('未录制台词走系统朗读');
  });

  it('6. BGM crossfades, Ambience suppresses fake birds, Ducking attenuates buses, and realAssets stats report accurately', async () => {
    const { created, ctx } = setupMockDom();
    const fetchMock = vi.fn(async (url) => {
      if (url.endsWith('manifest.json')) {
        return jsonRes({
          assets: {
            'bgm-overview': { path: 'bgm/bgm-overview.m4a' },
            'bgm-operating': { path: 'bgm/bgm-operating.m4a' },
            'amb-sunny': { path: 'amb/amb-sunny.m4a' }
          }
        });
      }
      if (url.endsWith('voice-map.json')) return jsonRes({ byKey: {}, byText: {} });
      if (url.endsWith('.m4a')) return audioRes(128, 'audio/mp4');
      return { ok: false, status: 404, headers: new Headers() };
    });

    const bank = createAudioAssetBank({ baseUrl: './audio', fetchImpl: fetchMock });
    const sys = createAudioSystem({ storage: () => null, onSyncDom: () => {}, assetBank: bank });
    const { state } = await import('../src/core/events.js');
    state.mode = 'Sandbox';
    state.paused = false;

    sys.api.init();
    await Promise.all([
      bank.loadManifest(),
      bank.loadBuffer(ctx, 'bgm/bgm-overview.m4a'),
      bank.loadBuffer(ctx, 'bgm/bgm-operating.m4a'),
      bank.loadBuffer(ctx, 'amb/amb-sunny.m4a')
    ]);

    sys.auSt.birdT = 0; // would normally trigger auBird()
    const oscBefore = created.oscillators.length;
    sys.api.step();

    // Real bgm-overview active, synth auMusicSched & auBird suppressed
    expect(created.oscillators.length).toBe(oscBefore);
    expect(sys.api.getStats().realAssets.activeBgm).toBe('bgm-overview');
    expect(sys.api.getStats().beat).toBe(0);

    // Switch to Operating -> activeBgm switches to bgm-operating
    state.mode = 'Operating';
    sys.api.setRhythm(true);
    sys.api.step();
    expect(sys.api.getStats().realAssets.activeBgm).toBe('bgm-operating');

    // rhythmOn false -> falls back to gentle overview / lowpass
    sys.api.setRhythm(false);
    sys.api.step();
    expect(sys.api.getStats().realAssets.activeBgm).toBe('bgm-overview');

    // Voice ducking checks: music 0.28x, amb/mach 0.48x
    sys.auSt.duck = ctx.currentTime + 2;
    sys.api.step();
    expect(sys.auSt.music.gain.value).toBeCloseTo(sys.auSt.volM * 0.28, 3);
    expect(sys.auSt.amb.gain.value).toBeCloseTo(0.48, 3);
    expect(sys.auSt.mach.gain.value).toBeCloseTo(0.48, 3);
  });
});
