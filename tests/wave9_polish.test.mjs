import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';

function setupMockEnv() {
  const noop = () => {};
  const ctx2d = new Proxy({}, {
    get(_, prop) {
      if (prop === 'measureText') return (txt) => ({ width: String(txt || '').length * 8 });
      return noop;
    }
  });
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
        if (sel.startsWith('#')) return elMap.get(sel.slice(1)) || null;
        return null;
      },
      querySelectorAll: () => [],
      addEventListener: noop,
      removeEventListener: noop,
      innerHTML: '',
      textContent: '',
      width: 512,
      height: 256
    };
    if (id) elMap.set(id, el);
    return el;
  };
  const hudMach = mkEl('div', 'hud-mach');
  globalThis.document = {
    hidden: false,
    head: mkEl('head'),
    body: mkEl('body'),
    documentElement: { style: { setProperty: noop } },
    createElement: (tag) => mkEl(tag),
    getElementById: (id) => elMap.get(id) || (id === 'hud-mach' ? hudMach : null),
    querySelector: () => null,
    addEventListener: noop,
    removeEventListener: noop
  };
  globalThis.window = globalThis.window || globalThis;
  globalThis.window.innerWidth = 1280;
  globalThis.window.innerHeight = 720;
  globalThis.window.addEventListener = noop;
  globalThis.window.EM = globalThis.window.EM || { machines: {} };
}

setupMockEnv();

const { PALETTE, createMaterials } = await import('../src/geo/palette.js');
const { registerAllDefaultMachines } = await import('../src/machines/index.js');
const { listMachines } = await import('../src/registries/machineRegistry.js');
const { registerSupermarketProject, supermarketProject, SUPERMARKET_OBSTACLES } = await import('../src/projects/supermarket/index.js');
const { createCore } = await import('../src/core/index.js');
const { GAME_DATA, registerDefaultEdu } = await import('../src/ui/data.js');
const { createAudioSystem, AU_TIMBRE } = await import('../src/core/audio.js');
const { worldApi } = await import('../src/world/terrain.js');
const { propsApi } = await import('../src/world/props.js');
const { physApi } = await import('../src/phys/physics.js');
const { aiApi, initAiEvents } = await import('../src/ai/scheduler.js');
const { GARAGE_SLOTS, PARADE_SLOTS } = await import('../src/ai/avoidance.js');
const { workflowApi } = await import('../src/ai/workflow.js');
const { scoreApi } = await import('../src/ui/score.js');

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
const audioSys = createAudioSystem({ storage: () => null, onSyncDom: () => {} });
EM.audio = audioSys.api;
EM.world = worldApi;
EM.props = propsApi;
EM.phys = physApi;
EM.ai = aiApi;
EM.workflow = workflowApi;
EM.score = scoreApi;
core.loadData();
initAiEvents();

for (const p of listMachines()) {
  EM.machines[p.id] = p.instance || p.createController();
}

describe('v2.4 Site Polish: Garage Standby, Smooth Crane/Drill, Zero Air Walls, Material Props & Natural Voice', () => {
  let scene;

  beforeEach(() => {
    scene = new THREE.Scene();
    const mats = createMaterials(THREE);
    worldApi.init(THREE, scene, mats.body?.gradientMap || null);
    worldApi.resetTerrain();
    for (const p of listMachines()) {
      if (!EM.machines[p.id].getRig()) EM.machines[p.id].create(THREE, mats);
    }
    physApi.syncMachinesFromRegistry();
    workflowApi.reset();
    aiApi.setPhase(0);
  });

  it('1. GARAGE_SLOTS provides 8 obstacle-free bays distinct from PARADE_SLOTS & standby machines park there cleanly', () => {
    const entries = Object.entries(GARAGE_SLOTS);
    expect(entries).toHaveLength(8);
    const interiorObs = SUPERMARKET_OBSTACLES.filter((o) => o.kind !== 'fence');

    for (let i = 0; i < entries.length; i++) {
      const [idA, a] = entries[i];
      for (const ob of interiorObs) {
        const hit = Math.abs(a.x - ob.cx) < ob.hx + 0.8 && Math.abs(a.z - ob.cz) < ob.hz + 0.8;
        expect(hit, `${idA} garage bay hits ${ob.id}`).toBe(false);
      }
      for (let j = i + 1; j < entries.length; j++) {
        const [idB, b] = entries[j];
        expect(Math.hypot(a.x - b.x, a.z - b.z), `${idA}-${idB} garage spacing`).toBeGreaterThanOrEqual(4.5);
      }
      for (const [pid, pSlot] of Object.entries(PARADE_SLOTS)) {
        expect(Math.hypot(a.x - pSlot.x, a.z - pSlot.z), `${idA} garage vs ${pid} parade`).toBeGreaterThan(2.5);
      }
    }

    aiApi.snapStandbyToGarage();
    aiApi.step(0.05);
    for (const id of ['drl', 'crn', 'mix']) {
      const st = EM.machines[id].getState();
      const pos = EM.machines[id].getRig().root.position;
      expect(st.stage, `${id} should be in GARAGE_STANDBY`).toBe('GARAGE_STANDBY');
      expect(Math.hypot(pos.x - GARAGE_SLOTS[id].x, pos.z - GARAGE_SLOTS[id].z)).toBeLessThan(0.5);
    }
  });

  it('2. Phase-aware statics eliminate early-phase air walls (canopy before P4, dock before P3, wash pad clear)', () => {
    const p0Statics = supermarketProject.getMachineStatics('exc', { facilities: { gate: false } }, 0);
    const p4Statics = supermarketProject.getMachineStatics('crn', { facilities: { gate: false } }, 4);

    // Entrance canopy center (3.0, -3.6) and dock (26.0, -17.0) must NOT block in P0
    const hull = physApi.getHulls().exc;
    const hitCanopyP0 = p0Statics.some(([cx, cz, hx, hz]) => physApi.obbSat(3.0, -3.6, 0, hull, cx, cz, 0, { hx, hz }));
    const hitDockP0 = p0Statics.some(([cx, cz, hx, hz]) => physApi.obbSat(26.0, -17.0, 0, hull, cx, cz, 0, { hx, hz }));
    const hitWashP0 = p0Statics.some(([cx, cz, hx, hz]) => physApi.obbSat(-30.5, 7.0, 0, hull, cx, cz, 0, { hx, hz }));
    expect(hitCanopyP0).toBe(false);
    expect(hitDockP0).toBe(false);
    expect(hitWashP0).toBe(false);

    // By P4 dock is built and canopy pillars are active
    const hitDockP4 = p4Statics.some(([cx, cz, hx, hz]) => physApi.obbSat(26.0, -17.0, 0, hull, cx, cz, 0, { hx, hz }));
    expect(hitDockP4).toBe(true);
  });

  it('3. Crane and Drill Rig run multi-frame AI + physics without yaw sign-flipping twitch or collision storms', () => {
    aiApi.setPhase(4);
    EM.machines.crn.toggleControl('AI');
    EM.machines.drl.toggleControl('AI');
    const crnR = EM.machines.crn.getRig().root;
    const drlR = EM.machines.drl.getRig().root;
    crnR.position.set(26.8, 0, -2.2);
    drlR.position.set(29.8, 0, 9.0); // parked in East Wing garage (drl is standby in P4)

    let prevCrnYaw = crnR.rotation.y;
    let prevSign = 0;
    let signFlips = 0;
    const hits0 = physApi.getFXStats().collisions;

    for (let i = 0; i < 180; i++) {
      aiApi.step(0.05);
      for (const p of listMachines()) EM.machines[p.id].update(0.05, {});
      physApi.step(0.05);
      const dy = crnR.rotation.y - prevCrnYaw;
      prevCrnYaw = crnR.rotation.y;
      if (Math.abs(dy) > 0.015) {
        const s = Math.sign(dy);
        if (prevSign !== 0 && s !== prevSign) signFlips++;
        prevSign = s;
      }
    }
    const hitsDelta = physApi.getFXStats().collisions - hits0;
    expect(signFlips).toBeLessThanOrEqual(3);
    expect(hitsDelta).toBeLessThanOrEqual(2);
    expect(EM.machines.crn.getGeoStats().calls).toBeLessThanOrEqual(35);
    expect(EM.machines.crn.getGeoStats().boxParts).toBe(0);
  });

  it('4. Garage & tangible 3D construction material hubs mount cleanly with zero BoxGeometry and respond to workflow state', () => {
    const group = propsApi.init(THREE, scene);
    expect(group.getObjectByName('SITE_GARAGE')).toBeTruthy();
    expect(group.getObjectByName('WF_STEEL_STACK')).toBeTruthy();
    expect(group.getObjectByName('WF_BRICK_PALLETS')).toBeTruthy();
    expect(group.getObjectByName('WF_DEBRIS_WEST')).toBeTruthy();
    expect(group.getObjectByName('WF_DEBRIS_EAST')).toBeTruthy();
    expect(group.getObjectByName('WF_CONCRETE_POURS')).toBeTruthy();
    expect(group.getObjectByName('WF_INSTALLED_BEAMS')).toBeTruthy();

    let boxCount = 0;
    group.traverse((o) => {
      if (o.geometry?.type === 'BoxGeometry') boxCount++;
    });
    expect(boxCount).toBe(0);

    workflowApi.recordConcretePoured(3.5, 19.5, -2.5);
    workflowApi.recordBeamInstalled('东南工位', 26.8, -2.2);
    propsApi.step(0.1);
    const wfSt = workflowApi.getState();
    expect(wfSt.concretePours.length).toBeGreaterThanOrEqual(1);
    expect(wfSt.installedBeams.length).toBeGreaterThanOrEqual(1);
  });

  it('5. Natural voice cleaner formats controls/phases conversationally & AU_TIMBRE covers all 8 machines', () => {
    const cleaned = EM.audio.cleanSpeechText('P0→P1：W/S前进，A/D转向，按Esc返回');
    expect(cleaned).not.toContain('P0');
    expect(cleaned).not.toContain('Esc');
    expect(cleaned).toContain('第零阶段');
    expect(cleaned).toContain('第一阶段');
    expect(cleaned).toContain('返回自动');

    for (const id of ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp']) {
      expect(AU_TIMBRE[id], `missing AU_TIMBRE for ${id}`).toBeTruthy();
    }
  });
});
