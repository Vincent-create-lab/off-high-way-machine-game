import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal();
  class MockWebGLRenderer {
    setPixelRatio() {}
    setSize() {}
    render() {}
  }
  return { ...actual, WebGLRenderer: MockWebGLRenderer };
});

function installDomStub() {
  const noop = () => {};
  const gradient = { addColorStop: noop };
  const ctx2d = new Proxy(
    {},
    {
      get: (_, k) => {
        if (k === 'measureText') return () => ({ width: 20 });
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => gradient;
        return noop;
      }
    }
  );
  const mkEl = (tag = 'div') => {
    const virtual = new Map();
    const getVirtual = (sel, t = 'div') => {
      if (!virtual.has(sel)) virtual.set(sel, mkEl(t));
      return virtual.get(sel);
    };
    return {
      tagName: tag.toUpperCase(),
      id: '',
      style: { setProperty: noop },
      dataset: {},
      children: [],
      classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
      setAttribute: noop,
      getContext: () => ctx2d,
      appendChild(c) {
        this.children.push(c);
        return c;
      },
      insertBefore(c) {
        this.children.unshift(c);
        return c;
      },
      querySelector(sel) {
        if (this.id === 'studio-drawer') {
          return getVirtual(sel, sel === '#studio-cv' ? 'canvas' : 'div');
        }
        return null;
      },
      querySelectorAll: () => [],
      addEventListener: noop,
      removeEventListener: noop,
      remove: noop,
      innerHTML: '',
      textContent: '',
      clientWidth: 800,
      clientHeight: 600,
      width: 512,
      height: 256
    };
  };
  const machBarHost = mkEl('div');
  const hudMach = mkEl('div');
  const bodyEl = mkEl('body');
  const headEl = mkEl('head');
  globalThis.document = {
    hidden: false,
    documentElement: { style: { setProperty: noop } },
    head: headEl,
    body: bodyEl,
    createElement: (tag) => mkEl(tag),
    getElementById: (id) => (id === 'hud-mach' ? hudMach : null),
    querySelector: (sel) => (sel === '#hud-left .left-inner' ? machBarHost : null),
    addEventListener: noop,
    removeEventListener: noop
  };
  const lsMap = new Map();
  globalThis.localStorage = {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => lsMap.set(k, String(v)),
    removeItem: (k) => lsMap.delete(k),
    clear: () => lsMap.clear()
  };
  globalThis.window = globalThis.window || globalThis;
  globalThis.window.innerWidth = 1280;
  globalThis.window.innerHeight = 720;
  globalThis.window.devicePixelRatio = 1;
  globalThis.window.addEventListener = globalThis.window.addEventListener || noop;
  globalThis.window.removeEventListener = globalThis.window.removeEventListener || noop;
  globalThis.window.EM = globalThis.window.EM || { machines: {} };
  return { lsMap, bodyEl, mkEl };
}

const { lsMap, bodyEl, mkEl } = installDomStub();

const eduReg = await import('../src/registries/eduRegistry.js');
const {
  getAgeMode,
  setAgeMode,
  onAgeModeChange,
  getCards,
  listAllCards,
  unlockSticker,
  hasSticker,
  listStickers,
  getStickerCount,
  exportStickers,
  importStickers
} = eduReg;
const { PALETTE, createMaterials } = await import('../src/geo/palette.js');
const { registerSupermarketProject } = await import('../src/projects/supermarket/index.js');
const { registerAllDefaultMachines } = await import('../src/machines/index.js');
const { listMachines } = await import('../src/registries/machineRegistry.js');
const { createCore } = await import('../src/core/index.js');
const { GAME_DATA, registerDefaultEdu } = await import('../src/ui/data.js');
const { KID_CARDS, KID_TOTAL_STICKERS } = await import('../src/ui/kidCardsData.js');
const { evalKidLab, evalCraneKidLab, renderKidLab } = await import('../src/ui/kidLabs.js');
const { renderStickerBook } = await import('../src/ui/stickerBook.js');
const { studioDrawer } = await import('../src/studio/studioDrawer.js');
const { worldApi } = await import('../src/world/terrain.js');
const { physApi } = await import('../src/phys/physics.js');
const { aiApi, initAiEvents } = await import('../src/ai/scheduler.js');
const { scoreApi } = await import('../src/ui/score.js');

const initialAgeModeOnBoot = getAgeMode();

registerDefaultEdu();
registerSupermarketProject();
registerAllDefaultMachines();

const EM = globalThis.window.EM;
EM.look = { PALETTE, createMaterials };
const core = createCore({ getEM: () => EM, getData: () => GAME_DATA });
EM.core = {
  state: core.state,
  on: core.on,
  off: core.off,
  emit: core.emit,
  setMode: core.setMode,
  loadData: core.loadData,
  saveSlot: core.save.saveSlot,
  loadSlot: core.save.loadSlot,
  listSlots: core.save.listSlots,
  stepHeat: core.stepHeat
};
EM.world = worldApi;
EM.phys = physApi;
EM.ai = aiApi;
EM.score = scoreApi;
EM.selectMachine = (id) => {
  EM.selectedId = id;
};
EM.edu = {
  getAgeMode,
  setAgeMode,
  listStickers,
  unlockSticker,
  hasSticker,
  getStickerCount,
  exportStickers,
  importStickers,
  getCards
};

for (const p of listMachines()) {
  EM.machines[p.id] = p.instance || p.createController();
}
core.loadData();
initAiEvents();

const MACHINES = ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp'];
const KID_FORBIDDEN_RE = /kPa|MPa|kN|rpm|偏心激振|力矩|阻尼|比压|惯性|抗倾覆|\b(?:GB|JGJ|ISO)\b/i;
const PRO_STD_RE = /\b(?:GB|JGJ|ISO)\s*[-/]?\s*\d/i;

describe('v2.0 Wave 4: Dual-Age Edu, 18 Kid Cards, 6 Kid Labs & Sticker Book', () => {
  beforeEach(() => {
    lsMap.clear();
    importStickers([]);
    setAgeMode('kid');
    physApi.syncMachinesFromRegistry();
  });

  it('defaults to kid ageMode, toggles kid <-> pro, persists to em_age_mode_v20, and notifies onAgeModeChange', () => {
    expect(initialAgeModeOnBoot).toBe('kid');
    expect(getAgeMode()).toBe('kid');

    const events = [];
    const unsub = onAgeModeChange((m) => events.push(m));

    expect(setAgeMode('pro')).toBe('pro');
    expect(getAgeMode()).toBe('pro');
    expect(localStorage.getItem('em_age_mode_v20')).toBe('pro');
    expect(events).toEqual(['pro']);

    expect(setAgeMode('kid')).toBe('kid');
    expect(getAgeMode()).toBe('kid');
    expect(localStorage.getItem('em_age_mode_v20')).toBe('kid');
    expect(events).toEqual(['pro', 'kid']);

    unsub();
    setAgeMode('pro');
    expect(events).toEqual(['pro', 'kid']);
  });

  it('validates all 24 kid cards & 24 pro cards and their registration in eduRegistry', () => {
    expect(KID_TOTAL_STICKERS).toBe(24);
    expect(KID_CARDS).toHaveLength(24);
    expect(GAME_DATA.cards).toHaveLength(24);
    expect(listAllCards('kid')).toHaveLength(24);
    expect(listAllCards('pro')).toHaveLength(24);

    const stickerIds = new Set();
    for (const m of MACHINES) {
      const kCards = getCards({ machineId: m, mode: 'kid' });
      const pCards = getCards({ machineId: m, mode: 'pro' });
      expect(kCards, `${m} kid card count`).toHaveLength(3);
      expect(pCards, `${m} pro card count`).toHaveLength(3);
      expect(kCards.map((c) => c.kind).sort()).toEqual(['principle', 'process', 'structure']);

      for (const c of kCards) {
        expect(c.title.length, `${c.id} title`).toBeGreaterThan(0);
        expect(c.title.length, `${c.id} title`).toBeLessThanOrEqual(8);
        expect(c.body.length, `${c.id} body`).toBeGreaterThan(0);
        expect(c.body.length, `${c.id} body`).toBeLessThanOrEqual(35);
        expect(typeof c.voiceText).toBe('string');
        expect(c.voiceText.length).toBeGreaterThan(0);
        expect(typeof c.illustrationId).toBe('string');
        expect(c.illustrationId.length).toBeGreaterThan(0);

        const blob = [
          c.title,
          c.body,
          c.voiceText,
          c.quiz?.question,
          ...(c.quiz?.options || []).flatMap((o) => [o.label, o.hint]),
          c.sticker?.name
        ]
          .filter(Boolean)
          .join(' ');
        expect(KID_FORBIDDEN_RE.test(blob), `${c.id} forbidden term`).toBe(false);

        expect(c.quiz?.options).toHaveLength(2);
        expect(c.quiz.options.filter((o) => o.ok === true)).toHaveLength(1);
        expect(c.quiz.options.filter((o) => o.ok === false)).toHaveLength(1);

        expect(typeof c.sticker?.id).toBe('string');
        expect(c.sticker.id.length).toBeGreaterThan(0);
        expect(stickerIds.has(c.sticker.id)).toBe(false);
        stickerIds.add(c.sticker.id);
      }

      for (const c of pCards) {
        expect(c.body.length).toBeGreaterThan(0);
        expect(c.body.length).toBeLessThanOrEqual(120);
        expect(c.src.includes('教学简化') || c.src.includes('经验值')).toBe(true);
        const proBlob = [c.title, c.body, c.fact, c.src].filter(Boolean).join(' ');
        expect(PRO_STD_RE.test(proBlob)).toBe(false);
      }
    }
    expect(stickerIds.size).toBe(24);
  });

  it('supports sticker unlock/export/import, saveSlot/loadSlot round-trip, and legacy saves without stickers/ageMode', () => {
    expect(getStickerCount()).toBe(0);
    expect(unlockSticker('stk_exc_tracks')).toBe(true);
    expect(unlockSticker('stk_exc_tracks')).toBe(false);
    expect(unlockSticker('stk_crn_legs')).toBe(true);
    expect(hasSticker('stk_exc_tracks')).toBe(true);
    expect(getStickerCount()).toBe(2);
    expect(exportStickers().sort()).toEqual(['stk_crn_legs', 'stk_exc_tracks']);

    setAgeMode('pro');
    const saved = core.save.saveSlot(1);
    expect(saved.ok).toBe(true);
    expect(saved.data.ageMode).toBe('pro');
    expect(saved.data.stickers.sort()).toEqual(['stk_crn_legs', 'stk_exc_tracks']);

    importStickers([]);
    setAgeMode('kid');
    expect(getStickerCount()).toBe(0);
    expect(getAgeMode()).toBe('kid');

    const loaded = core.save.loadSlot(1);
    expect(loaded.ok).toBe(true);
    expect(getStickerCount()).toBe(2);
    expect(hasSticker('stk_exc_tracks')).toBe(true);
    expect(hasSticker('stk_crn_legs')).toBe(true);
    expect(getAgeMode()).toBe('pro');

    // Legacy v1 save without stickers or ageMode should load cleanly without throwing or wiping state
    const legacyKey = core.save.coreKey(2);
    localStorage.setItem(
      legacyKey,
      JSON.stringify({
        schemaVersion: 1,
        ts: Date.now(),
        phaseIdx: 0,
        selectedId: 'exc',
        cards: [0],
        health: { exc: 100 },
        machines: {}
      })
    );
    const legacyRes = core.save.loadSlot(2);
    expect(legacyRes?.ok).toBe(true);
    expect(getStickerCount()).toBe(2);
    expect(hasSticker('stk_exc_tracks')).toBe(true);
    expect(getAgeMode()).toBe('pro');
  });

  it('evaluates all 6 kid labs in §4.9 direction and renders them without error', () => {
    // rol: 4 passes safe vs 8 passes danger
    const rolSafe = evalKidLab('rol', 4);
    const rolWarn = evalKidLab('rol', 7);
    const rolDanger = evalKidLab('rol', 8);
    expect(rolSafe.tier).toBe('safe');
    expect(rolWarn.tier).toBe('warn');
    expect(rolDanger.tier).toBe('danger');
    expect(rolDanger.label).toContain('⚠️');

    // crn: 10m safe vs 24m warn vs 30m danger (and matches evalCraneKidLab)
    const crnSafe = evalKidLab('crn', 10);
    const crnWarn = evalKidLab('crn', 24);
    const crnDanger = evalKidLab('crn', 30);
    expect(crnSafe.tier).toBe('safe');
    expect(crnWarn.tier).toBe('warn');
    expect(crnDanger.tier).toBe('danger');
    expect(crnDanger.rated).toBeLessThan(crnSafe.rated * 0.4);
    expect(evalKidLab('crn', 15)).toMatchObject(evalCraneKidLab(15));

    // drl: low rpm safe vs high rpm danger
    const drlSafe = evalKidLab('drl', 10);
    const drlDanger = evalKidLab('drl', 32);
    expect(drlSafe.tier).toBe('safe');
    expect(drlDanger.tier).toBe('danger');
    expect(drlDanger.risk).toBeGreaterThan(drlSafe.risk);

    // exc: short radius safe vs far danger, cutting force drops as radius grows
    const excSafe = evalKidLab('exc', 2.4);
    const excDanger = evalKidLab('exc', 5.2);
    expect(excSafe.tier).toBe('safe');
    expect(excDanger.tier).toBe('danger');
    expect(excSafe.force).toBeGreaterThan(excDanger.force);

    // loa: low lift safe vs high danger, stability margin drops as lift grows
    const loaSafe = evalKidLab('loa', 0.8);
    const loaDanger = evalKidLab('loa', 3.0);
    expect(loaSafe.tier).toBe('safe');
    expect(loaDanger.tier).toBe('danger');
    expect(loaSafe.margin).toBeGreaterThan(loaDanger.margin);

    // gar: low load safe vs high danger, braking distance & 2:1 raw volume grow with load
    const garSafe = evalKidLab('gar', 3);
    const garDanger = evalKidLab('gar', 11);
    expect(garSafe.tier).toBe('safe');
    expect(garDanger.tier).toBe('danger');
    expect(garSafe.raw).toBeCloseTo(6, 1);
    expect(garDanger.brakeM).toBeGreaterThan(garSafe.brakeM);

    // renderKidLab succeeds for all 6 machines
    for (const m of MACHINES) {
      const host = mkEl('div');
      const ctrl = renderKidLab(host, m);
      expect(ctrl).toBeTruthy();
      expect(typeof ctrl.dispose).toBe('function');
      expect(host.innerHTML).toContain('sd-kid-lab-cv');
      ctrl.dispose();
    }
  });

  it('renders sticker book and opens studioDrawer on exc stickers tab without errors', () => {
    unlockSticker('stk_exc_tracks');
    const host = mkEl('div');
    renderStickerBook(host, { onSelectCard: () => {} });
    expect(host.innerHTML).toContain('1/24');
    expect(host.innerHTML).toContain('大铁鞋徽章');

    const stats = studioDrawer.open('exc', 'stickers');
    expect(stats.open).toBe(true);
    expect(stats.tab).toBe('stickers');
    expect(studioDrawer.isOpen()).toBe(true);

    const drawerEl = bodyEl.children.find((el) => el.id === 'studio-drawer');
    expect(drawerEl).toBeTruthy();
    expect(drawerEl.querySelector('.sd-side').innerHTML).toContain('小小建造师贴纸册');

    studioDrawer.close();
    expect(studioDrawer.isOpen()).toBe(false);
  });
});
