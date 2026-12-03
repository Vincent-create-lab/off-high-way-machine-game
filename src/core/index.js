import { state, on, off, emit, setMode, showToast } from './events.js';
import { createAudioSystem } from './audio.js';
import { createSaveSystem } from './save.js';
import { EngineScheduler } from './scheduler.js';
import { createInputManager } from './input.js';

export function createCore({ getEM, getData }) {
  const storage = () => (typeof localStorage !== 'undefined' ? localStorage : null);
  let saveSys = null;
  let audioSys = null;

  function coreSyncDom() {
    const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
    if (!hm || !audioSys || !saveSys) return;
    const auSt = audioSys.auSt;
    hm.dataset.coreSys = JSON.stringify({
      audioReady: auSt.ready,
      muted: auSt.muted,
      music: auSt.musicOn,
      voice: auSt.voiceOn,
      voiceStyle: auSt.voiceStyle,
      rhythm: auSt.rhythmOn,
      pitch: +auSt.pitch.toFixed(2),
      colSounds: auSt.colSounds,
      lastCol: auSt.lastColTier,
      saves: saveSys.listSlots().filter((x) => x.saved).length
    });
  }

  audioSys = createAudioSystem({ storage, onSyncDom: coreSyncDom });
  saveSys = createSaveSystem({ storage, onSyncDom: coreSyncDom, getEM });
  const scheduler = new EngineScheduler(state);
  scheduler.onAutoSave = () => saveSys.saveSlot('auto');
  scheduler.onAfterFrame = () => {
    audioSys.api.step();
    coreSyncDom();
  };

  function loadData() {
    const d = getData();
    for (const k of ['machines', 'cards', 'jobs', 'phases', 'strings']) {
      if (!d || !(k in d)) throw new Error(`Missing data key: ${k}`);
    }
    state.data = d;
    return d;
  }

  function stepHeat(id, st, working, dt) {
    return audioSys.stepHeat(id, st, working, dt, showToast);
  }

  return {
    state,
    on,
    off,
    emit,
    setMode,
    showToast,
    loadData,
    stepHeat,
    scheduler,
    createInputManager,
    handleAudioKey: audioSys.handleAudioKey,
    audio: audioSys.api,
    save: saveSys,
    coreSyncDom
  };
}
