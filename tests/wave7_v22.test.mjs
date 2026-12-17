import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';

function setupMockEnv() {
  const noop = () => {};
  const ctxCalls = [];
  const ctx2d = new Proxy(
    {},
    {
      get(_, prop) {
        if (prop === 'measureText') return (txt) => ({ width: String(txt || '').length * 8 });
        if (prop === 'fillText' || prop === 'fillRect' || prop === 'strokeRect' || prop === 'arc') {
          return (...args) => { ctxCalls.push([prop, args]); };
        }
        return noop;
      }
    }
  );
  const elMap = new Map();
  const mkEl = (tag = 'div', id = '') => {
    const el = {
      tagName: tag.toUpperCase(),
      id,
      style: {},
      dataset: {},
      children: [],
      classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
      setAttribute: noop,
      getContext: () => ctx2d,
      appendChild(c) { this.children.push(c); if (c.id) elMap.set(c.id, c); return c; },
      insertBefore(c) { this.children.unshift(c); if (c.id) elMap.set(c.id, c); return c; },
      querySelector(sel) {
        if (sel.startsWith('#')) {
          const hit = elMap.get(sel.slice(1));
          if (hit) return hit;
        }
        for (const ch of this.children) {
          if (sel.startsWith('#') && ch.id === sel.slice(1)) return ch;
          if (ch.querySelector) {
            const sub = ch.querySelector(sel);
            if (sub) return sub;
          }
        }
        return null;
      },
      querySelectorAll: () => [],
      addEventListener: noop,
      removeEventListener: noop,
      innerHTML: '',
      textContent: '',
      width: 512,
      height: 256,
      clientWidth: 800,
      clientHeight: 600
    };
    if (id) elMap.set(id, el);
    return el;
  };

  const body = mkEl('body');
  const topGrp = mkEl('div');
  const hudMach = mkEl('div', 'hud-mach');
  globalThis.document = {
    hidden: false,
    head: mkEl('head'),
    body,
    documentElement: { style: { setProperty: noop } },
    createElement: (tag) => mkEl(tag),
    getElementById: (id) => elMap.get(id) || (id === 'hud-mach' ? hudMach : null),
    querySelector: (sel) => (sel === '#hud-top .hud-group' ? topGrp : null),
    addEventListener: noop,
    removeEventListener: noop
  };
  globalThis.window = globalThis.window || globalThis;
  globalThis.window.innerWidth = 390;
  globalThis.window.innerHeight = 844;
  globalThis.window.matchMedia = () => ({ matches: true });
  globalThis.window.addEventListener = noop;
  globalThis.window.EM = globalThis.window.EM || { machines: {} };
  return { ctxCalls, elMap, mkEl };
}

const { ctxCalls, elMap, mkEl } = setupMockEnv();

const { PALETTE, createMaterials } = await import('../src/geo/palette.js');
const { registerAllDefaultMachines } = await import('../src/machines/index.js');
const { listMachines } = await import('../src/registries/machineRegistry.js');
const { registerSupermarketProject, SUPERMARKET_OBSTACLES } = await import('../src/projects/supermarket/index.js');
const { createCore } = await import('../src/core/index.js');
const { GAME_DATA, registerDefaultEdu } = await import('../src/ui/data.js');
const { worldApi } = await import('../src/world/terrain.js');
const { physApi } = await import('../src/phys/physics.js');
const { aiApi, initAiEvents } = await import('../src/ai/scheduler.js');
const { PARADE_SLOTS, computeSafeDrive } = await import('../src/ai/avoidance.js');
const { routesApi } = await import('../src/ai/routes.js');
const { startProCardDiagram, drawProLabWithDiagram } = await import('../src/ui/proIllustrations.js');
const { getPartLabelZh } = await import('../src/studio/partMeta.js');
const { studioDrawer } = await import('../src/studio/studioDrawer.js');
const { createTouchControls } = await import('../src/mobile/touchControls.js');
const { inspectApi } = await import('../src/render/inspect.js');

const EM = globalThis.window.EM;
EM.look = { PALETTE, createMaterials };
registerDefaultEdu();
registerSupermarketProject();
registerAllDefaultMachines();
const core = createCore({ getEM: () => EM, getData: () => GAME_DATA });
EM.core = {
  state: core.state, on: core.on, off: core.off, emit: core.emit,
  setMode: core.setMode, loadData: core.loadData, stepHeat: core.stepHeat
};
EM.world = worldApi;
EM.phys = physApi;
EM.ai = aiApi;
EM.inspect = inspectApi;
EM.routes = routesApi;
core.loadData();
initAiEvents();

for (const p of listMachines()) {
  EM.machines[p.id] = p.instance || p.createController();
}

describe('v2.2 Optimization Suite (Avoidance, Routes, Pro Diagrams, Exploded View, Mobile, Parade)', () => {
  beforeEach(() => {
    const mats = createMaterials(THREE);
    for (const p of listMachines()) {
      if (!EM.machines[p.id].getRig()) EM.machines[p.id].create(THREE, mats);
    }
    physApi.syncMachinesFromRegistry();
  });

  it('1. AI avoidance yields to higher-priority / ahead machines and PARADE_SLOTS are obstacle-free & spaced', () => {
    // Place other machines far out of the test corridor
    EM.machines.exc.getRig().root.position.set(-25, 0, -25);
    EM.machines.rol.getRig().root.position.set(25, 0, 25);
    const loaRoot = EM.machines.loa.getRig().root;
    const dmpRoot = EM.machines.dmp.getRig().root;
    loaRoot.position.set(0, 0, 15);
    loaRoot.rotation.y = 0; // facing -z
    dmpRoot.position.set(0, 0, 10.5); // directly 4.5m ahead of loa
    EM.machines.dmp.toggleControl('PLAYER');

    const safe = computeSafeDrive('loa', 0, 5, 0.85, 0);
    expect(safe.yielding).toBe(true);
    expect(safe.yieldTo).toBe('dmp');
    expect(safe.thr).toBeLessThanOrEqual(0.25);
    EM.machines.dmp.toggleControl('AI');

    // Verify P7 parade slots: 4 left, 4 right, >= 5m spacing, zero obstacle collision
    const entries = Object.entries(PARADE_SLOTS);
    expect(entries).toHaveLength(8);
    const lefts = entries.filter(([, s]) => s.side === 'left');
    const rights = entries.filter(([, s]) => s.side === 'right');
    expect(lefts).toHaveLength(4);
    expect(rights).toHaveLength(4);

    const interiorObs = SUPERMARKET_OBSTACLES.filter((o) => o.kind !== 'fence');
    for (let i = 0; i < entries.length; i++) {
      const [idA, a] = entries[i];
      for (const ob of interiorObs) {
        const hit = Math.abs(a.x - ob.cx) < ob.hx + 1.0 && Math.abs(a.z - ob.cz) < ob.hz + 1.0;
        expect(hit, `${idA} parade slot hits ${ob.id}`).toBe(false);
      }
      for (let j = i + 1; j < entries.length; j++) {
        const [idB, b] = entries[j];
        expect(Math.hypot(a.x - b.x, a.z - b.z), `${idA}-${idB} spacing`).toBeGreaterThanOrEqual(5.5);
      }
    }
  });

  it('2. Player takeover routes generate valid checkpoints for all 8 machines and advance on arrival', () => {
    const scene = new THREE.Scene();
    routesApi.init(THREE, scene);
    expect(scene.getObjectByName('PLAYER_ROUTE_GROUP')).toBeTruthy();

    for (const id of ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp']) {
      EM.machines[id].toggleControl('PLAYER');
      core.setMode('Operating');
      const st = routesApi.startForMachine(id);
      expect(st.totalSteps).toBeGreaterThanOrEqual(3);
      expect(st.currentStep).toBeTruthy();
      EM.machines[id].toggleControl('AI');
    }

    // Drive checkpoint completion for loa
    EM.machines.loa.toggleControl('PLAYER');
    core.setMode('Operating');
    const st0 = routesApi.startForMachine('loa');
    const p = EM.machines.loa.getRig().root.position;
    p.x = st0.currentStep.x;
    p.z = st0.currentStep.z;
    routesApi.step(0.016);
    expect(routesApi.getState().stepIdx).toBe(1);
    routesApi.clear();
    EM.machines.loa.toggleControl('AI');
    core.setMode('Sandbox');
  });

  it('3. Pro card diagrams & labs render cleanly across all 8 machines x 3 kinds', () => {
    const cv = mkEl('canvas');
    cv.width = 320;
    cv.height = 176;
    for (const mId of ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp']) {
      for (const kind of ['principle', 'structure', 'process']) {
        ctxCalls.length = 0;
        const d = startProCardDiagram(cv, mId, kind);
        expect(ctxCalls.length).toBeGreaterThan(2);
        d.dispose();
      }
      ctxCalls.length = 0;
      drawProLabWithDiagram(cv, mId, 10);
      expect(ctxCalls.length).toBeGreaterThan(2);
    }
  });

  it('4. Exploded view Chinese part labels & studio focus API work cleanly', () => {
    expect(getPartLabelZh('EXC_BUCKET')).toBe('耐磨切削铲斗');
    expect(getPartLabelZh('CRN_OUTRIGGER_FL')).toBe('液压支撑支腿');
    expect(getPartLabelZh('MIX_CHUTE')).toBe('旋转混凝土溜槽');
    expect(typeof studioDrawer.focusPart).toBe('function');
    expect(typeof studioDrawer.resetView).toBe('function');
  });

  it('5. Mobile touchControls renders quick view bar (pan/orbit, zoom, overview, lead)', () => {
    const ctrl = createTouchControls({ getEM: () => EM });
    ctrl.init();
    expect(elMap.get('hud-mob-quick')).toBeTruthy();
    expect(elMap.get('mob-q-mode')).toBeTruthy();
    expect(elMap.get('mob-q-zoom_in')).toBeTruthy();
    expect(elMap.get('mob-q-zoom_out')).toBeTruthy();
    expect(elMap.get('mob-q-overview')).toBeTruthy();
    expect(elMap.get('mob-q-lead')).toBeTruthy();
  });

  it('6. Inspect cab dashboard supports mix and dmp natively', () => {
    const cv = mkEl('canvas', 'cab-cv');
    cv.width = 768;
    cv.height = 220;
    expect(inspectApi.getStats()).toBeTruthy();
    EM.machines.mix.toggleControl('PLAYER');
    core.setMode('Operating');
    EM.selectedId = 'mix';
    expect(inspectApi.toggleCab(true)).toBe(true);
    expect(inspectApi.toggleCab(false)).toBe(false);
    EM.machines.mix.toggleControl('AI');
    core.setMode('Sandbox');
  });
});
