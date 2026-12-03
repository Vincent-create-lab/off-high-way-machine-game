import { listMachineIds } from '../registries/machineRegistry.js';
import { exportStickers, importStickers, getAgeMode, setAgeMode } from '../registries/eduRegistry.js';

export const SAVE_PREFIX = 'em_save_v1_';
export const SAVE_SCHEMA = 2;

export function createSaveSystem({ storage, onSyncDom, getEM }) {
  function coreKey(slot) {
    return slot === 'auto' ? `${SAVE_PREFIX}auto` : `${SAVE_PREFIX}slot${slot || 1}`;
  }

  function listSlots() {
    const st = storage();
    return [1, 2, 3, 'auto'].map((s) => {
      const raw = st?.getItem?.(coreKey(s));
      let ts = 0;
      let phase = 'P0';
      if (raw) {
        try {
          const d = JSON.parse(raw);
          ts = d.ts || 0;
          phase = `P${d.phaseIdx || 0}`;
        } catch (_) {}
      }
      return { slot: s, saved: !!raw, ts, phase };
    });
  }

  /**
   * 完整序列化现场状态（清零 #15：包含地形增量、journey 配额、机器速度）
   */
  function saveSlot(slot = 1) {
    const EM = getEM();
    const st = storage();
    const sApi = EM.score;
    const grade = sApi?.getGrade?.() || {};
    const sc = sApi?.score?.() || {};
    const hp = EM.phys?.getHealth?.() || {};
    const ms = {};
    const ids = listMachineIds();
    const machineIds = ids.length ? ids : Object.keys(EM.machines || {});

    for (const k of machineIds) {
      const m = EM.machines[k];
      const r = m?.getRig?.()?.root;
      if (r) {
        const v = typeof m.getSpeed === 'function' ? m.getSpeed() : (m.getDebug?.()?.v || 0);
        ms[k] = {
          x: +r.position.x.toFixed(3),
          z: +r.position.z.toFixed(3),
          yaw: +r.rotation.y.toFixed(3),
          v: +Number(v || 0).toFixed(3)
        };
      }
    }

    const health = Object.fromEntries(Object.entries(hp).map(([k, v]) => [k, v.hp]));
    const cards = sApi?.getCards ? sApi.getCards() : Array.from({ length: sc.cardsFound || 0 }, (_, i) => i);
    const best = sApi?.getBest?.() || {};
    const terrainDelta = EM.world?.exportDelta ? EM.world.exportDelta() : [];
    const journeys = EM.ai?.exportJourneys ? EM.ai.exportJourneys() : null;

    const payload = {
      schemaVersion: SAVE_SCHEMA,
      ts: Date.now(),
      phaseIdx: EM.ai?.getPhase?.().idx || 0,
      selectedId: EM.selectedId || 'exc',
      weather: EM.render?.getStats?.().weather || 'sunny',
      work: Number(sc.work) || 0,
      elapsed: Math.round(sc.elapsed ?? (sc.elapsedMin || 0) * 60),
      quality: grade.quality ?? 88,
      challenge: !!sApi?.challenge?.(),
      bestScore: best.bestScore || 0,
      bestTime: best.bestTime || 0,
      stars: best.stars || 0,
      hits: grade.hits || { light: 0, medium: 0, heavy: 0 },
      violations: grade.violations || 0,
      cards,
      stickers: exportStickers(),
      ageMode: getAgeMode(),
      health,
      machines: ms,
      terrainDelta,
      journeys
    };

    const raw = JSON.stringify(payload);
    if (raw.length > 200000) throw new Error('Save exceeds 200KB');
    if (st) st.setItem(coreKey(slot), raw);
    onSyncDom?.();
    return { ok: true, key: coreKey(slot), bytes: raw.length, data: payload };
  }

  function loadSlot(slot = 1) {
    const EM = getEM();
    const st = storage();
    const key = coreKey(slot);
    const raw = st?.getItem?.(key);
    if (!raw) return null;
    let d = null;
    try { d = JSON.parse(raw); } catch (_) { d = null; }
    if (!d || (d.schemaVersion !== SAVE_SCHEMA && d.schemaVersion !== 1) || !Array.isArray(d.cards)) {
      st?.removeItem?.(key);
      EM.toast?.('存档版本不符，已清除');
      onSyncDom?.();
      return null;
    }

    if (Array.isArray(d.terrainDelta) && EM.world?.importDelta) {
      EM.world.importDelta(d.terrainDelta);
    }

    if (Array.isArray(d.stickers)) importStickers(d.stickers);
    if (d.ageMode === 'kid' || d.ageMode === 'pro') setAgeMode(d.ageMode);

    const sApi = EM.score;
    if (sApi?.isDone?.() && (d.phaseIdx || 0) < 7) sApi.resetAll?.();
    EM.ai?.setPhase?.(d.phaseIdx);
    if (d.journeys && EM.ai?.importJourneys) {
      EM.ai.importJourneys(d.journeys);
    }
    EM.render?.setWeather?.(d.weather || 'sunny');
    EM.selectMachine?.(d.selectedId || 'exc');

    if (sApi) {
      if (typeof d.challenge === 'boolean') sApi.challenge?.(d.challenge);
      if (d.bestScore) sApi.setBest?.({ bestScore: d.bestScore, bestTime: d.bestTime || 0, stars: d.stars || 1 });
      sApi.setElapsed?.(d.elapsed || 0);
      sApi.setQuality?.(d.quality ?? 88);
      if (typeof d.work === 'number') sApi.setWork?.(d.work);
      for (const ci of d.cards) sApi.markCard?.(ci);
      const curG = sApi.getGrade?.() || { hits: {}, violations: 0 };
      if (d.hits) {
        for (const [t, cnt] of Object.entries(d.hits)) {
          for (let i = 0; i < cnt - (curG.hits?.[t] || 0); i++) sApi.recordCollision?.(t);
        }
      }
      for (let i = 0; i < (d.violations || 0) - (curG.violations || 0); i++) sApi.recordViolation?.();
    }

    const hpMap = EM.phys?.getHealth?.() || {};
    for (const [k, v] of Object.entries(d.health || {})) {
      if (hpMap[k]) hpMap[k].hp = v;
    }

    for (const [k, pos] of Object.entries(d.machines || {})) {
      const m = EM.machines[k];
      const r = m?.getRig?.()?.root;
      if (r) {
        r.position.x = pos.x;
        r.position.z = pos.z;
        r.rotation.y = pos.yaw;
        if (EM.world?.sampleHeight) {
          r.position.y = EM.world.sampleHeight(pos.x, pos.z);
        }
      }
      if (typeof pos.v === 'number' && typeof m?.setSpeed === 'function') {
        m.setSpeed(pos.v);
      }
    }

    EM.ui?.syncUi?.(true);
    onSyncDom?.();
    return { ok: true, data: d };
  }

  function loadLatestSave() {
    const saved = listSlots().filter((x) => x.saved).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    return saved.length ? loadSlot(saved[0].slot) : null;
  }

  return { coreKey, listSlots, saveSlot, loadSlot, loadLatestSave };
}
