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
        if (sel.startsWith('#')) {
          const hit = elMap.get(sel.slice(1));
          if (hit) return hit;
        }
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
  const body = mkEl('body');
  const hudMach = mkEl('div', 'hud-mach');
  globalThis.document = {
    hidden: false,
    head: mkEl('head'),
    body,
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
const { registerSupermarketProject, SUPERMARKET_OBSTACLES, SUPERMARKET_ZONES, SUPERMARKET_JOURNEYS } = await import('../src/projects/supermarket/index.js');
const { createCore } = await import('../src/core/index.js');
const { GAME_DATA, registerDefaultEdu } = await import('../src/ui/data.js');
const { worldApi } = await import('../src/world/terrain.js');
const { propsApi } = await import('../src/world/props.js');
const { cityApi } = await import('../src/city/index.js');
const { physApi } = await import('../src/phys/physics.js');
const { aiApi, aiFindPath, initAiEvents } = await import('../src/ai/scheduler.js');
const { workflowApi, SITE_HUBS } = await import('../src/ai/workflow.js');
const { routesApi } = await import('../src/ai/routes.js');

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
EM.props = propsApi;
EM.city = cityApi;
EM.phys = physApi;
EM.ai = aiApi;
EM.workflow = workflowApi;
EM.routes = routesApi;
core.loadData();
initAiEvents();

for (const p of listMachines()) {
  EM.machines[p.id] = p.instance || p.createController();
}

describe('v2.3 Supermarket-Coupled Workflow & Multi-Machine Relay Suite', () => {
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

  it('1. Zones and P0-P6 journeys couple machines to supermarket building, material yards & waste hub', () => {
    // Primary earthwork & building crews anchor near supermarket perimeter (z <= 7) or raw material yards
    expect(SUPERMARKET_ZONES.exc.hz).toBeLessThan(0);
    expect(SUPERMARKET_ZONES.drl.hz).toBeLessThan(0);
    expect(SUPERMARKET_ZONES.crn.hz).toBeLessThan(0);
    expect(SUPERMARKET_ZONES.mix.hz).toBeLessThan(-25); // NE batching plant
    expect(SUPERMARKET_JOURNEYS[0].exc.wp[1]).toBeLessThan(0);
    expect(SUPERMARKET_JOURNEYS[0].gar.wp).toEqual([-25.5, 15.5]);
    expect(SUPERMARKET_JOURNEYS[3].dmp.wp[1]).toBeGreaterThan(20); // Sand intake in P3
    expect(SUPERMARKET_JOURNEYS[4].crn.wp[1]).toBeLessThan(0);

    // Zero obstacle or pit clipping across all 8 phases
    const interiorObs = SUPERMARKET_OBSTACLES.filter((o) => o.kind !== 'fence');
    for (let pi = 0; pi < SUPERMARKET_JOURNEYS.length; pi++) {
      for (const id of ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp']) {
        const [wx, wz] = SUPERMARKET_JOURNEYS[pi][id].wp;
        for (const ob of interiorObs) {
          const hit = Math.abs(wx - ob.cx) < ob.hx + 0.5 && Math.abs(wz - ob.cz) < ob.hz + 0.5;
          expect(hit, `P${pi} ${id} clips ${ob.id}`).toBe(false);
        }
      }
    }
  });

  it('2. Interconnected material relay: exc pit dig -> loa -> dmp -> waste -> gar city station + rol/mix/crn hooks', () => {
    const hPit0 = worldApi.sampleHeight(3, -17);
    workflowApi.produceSpoil(18.0, -13.0, 2.5);
    const hPit1 = worldApi.sampleHeight(3, -17);
    expect(hPit1).toBeLessThan(hPit0);

    const wfAfterSpoil = workflowApi.getStats();
    expect(wfAfterSpoil.pitSpoil).toBeGreaterThan(20);

    // Load dump truck at bay via loader relay
    const dmp = EM.machines.dmp;
    const dmpRoot = dmp.getRig().root;
    dmpRoot.position.set(SITE_HUBS.SPOIL_LOAD_BAY.x, 0, SITE_HUBS.SPOIL_LOAD_BAY.z);
    dmp.setSpeed(0);
    const beforeLoad = dmp.getState().loadM3;
    workflowApi.consumeSpoil(3.0);
    workflowApi.loadDumpTruck(3.0);
    expect(dmp.getState().loadM3).toBeGreaterThan(beforeLoad);

    // Dump truck adds waste -> Garbage truck packs -> dumps at City Station
    workflowApi.addWaste(5.0, 'dmp', -25.5, 15.5);
    expect(workflowApi.getStats().wastePile).toBeGreaterThanOrEqual(9.5);
    workflowApi.consumeWaste(4.0);
    workflowApi.recordCityDisposal(5.2);
    expect(workflowApi.getStats().cityDisposed).toBe(5.2);

    // Sand delivery + roller compaction + concrete + crane beams
    workflowApi.deliverSand(6.0, 3.0, 4.2);
    expect(workflowApi.getStats().roadWear).toBeGreaterThan(0);
    workflowApi.recordCompaction(3.0, 4.2, 75);
    expect(workflowApi.getStats().sandDelivered).toBe(6.0);
    workflowApi.recordPileDrilled(19.5, -5.45);
    expect(workflowApi.getState().drilledPiles).toHaveLength(1);
    workflowApi.recordConcretePoured(4.5, 19.5, -2.5);
    workflowApi.recordBeamInstalled('东南工位', 25.5, -4.5);
    expect(workflowApi.getStats().beamsInstalled).toBe(1);
    expect(workflowApi.getStats().relayCount).toBeGreaterThan(5);
  });

  it('3. West gate corridor allows gar to exit site to City Waste Station (-53.5, 1.5) while keeping east fence solid', () => {
    const garRoot = EM.machines.gar.getRig().root;
    // Place gar inside west gate corridor & open gate
    garRoot.position.set(-37.5, 0, 7.0);
    garRoot.rotation.y = Math.PI * 0.5;
    propsApi.init(THREE, scene);
    propsApi.step(0.05);
    expect(propsApi.getStats().facilities.gate).toBe(true);

    // Step physics at City Waste Station: gar must NOT be clamped back to -35.5
    garRoot.position.set(-53.5, 0, 1.5);
    for (let i = 0; i < 5; i++) physApi.step(0.03);
    expect(garRoot.position.x).toBeLessThan(-48.0);
    expect(Math.abs(garRoot.position.z - 1.5)).toBeLessThan(1.5);

    // East boundary remains solid for all machines
    const rolRoot = EM.machines.rol.getRig().root;
    rolRoot.position.set(45.0, 0, 10.0);
    physApi.step(0.03);
    expect(rolRoot.position.x).toBeLessThanOrEqual(35.6);

    // A* path from Waste Transfer (-25.5, 15.5) to City Waste Station (-53.5, 1.5) routes through West Gate
    const path = aiFindPath(-25.5, 15.5, -53.5, 1.5, { allowWestGate: true });
    expect(path.length).toBeGreaterThanOrEqual(3);
    expect(path[path.length - 1].x).toBeCloseTo(-53.5, 0);
  });

  it('4. Crane and Drill Rig relocate across multiple supermarket building bays/piles (not stationary)', () => {
    // Drill rig advances across building piles and updates drilledPiles
    aiApi.setPhase(2);
    const drl = EM.machines.drl;
    const drlRoot = drl.getRig().root;
    drl.toggleControl('AI');
    const drlPos0 = { x: drlRoot.position.x, z: drlRoot.position.z };
    for (let i = 0; i < 420; i++) {
      drl.update(0.05, {});
      if (drl.getState().pilesDone >= 1 && Math.hypot(drlRoot.position.x - drlPos0.x, drlRoot.position.z - drlPos0.z) > 1.5) {
        break;
      }
    }
    expect(drl.getState().pilesDone).toBeGreaterThanOrEqual(1);
    expect(Math.hypot(drlRoot.position.x - drlPos0.x, drlRoot.position.z - drlPos0.z)).toBeGreaterThan(1.5);

    // Crane places beams at first pad, retracts outriggers, and travels to next supermarket pad
    aiApi.setPhase(4);
    const crn = EM.machines.crn;
    const crnRoot = crn.getRig().root;
    crn.toggleControl('AI');
    const crnPos0 = { x: crnRoot.position.x, z: crnRoot.position.z };
    for (let i = 0; i < 650; i++) {
      crn.update(0.05, {});
      if (crn.getState().beamsPlaced >= 2 && Math.hypot(crnRoot.position.x - crnPos0.x, crnRoot.position.z - crnPos0.z) > 2.0) {
        break;
      }
    }
    expect(crn.getState().beamsPlaced).toBeGreaterThanOrEqual(2);
    expect(Math.hypot(crnRoot.position.x - crnPos0.x, crnRoot.position.z - crnPos0.z)).toBeGreaterThan(2.0);
  });

  it('5. City-Edge Waste Transfer Station mounts cleanly in WORLD_CITY_RING with zero BoxGeometry and preserves 22 buildings', () => {
    cityApi.init(THREE, scene);
    const cityGroup = scene.getObjectByName('WORLD_CITY_RING');
    expect(cityGroup).toBeTruthy();
    expect(cityGroup.getObjectByName('CITY_WASTE_STATION_SIGN')).toBeTruthy();
    expect(cityApi.getStats().buildings).toBe(22);

    let boxCount = 0;
    cityGroup.traverse((o) => {
      if (o.geometry?.type === 'BoxGeometry') boxCount++;
    });
    expect(boxCount).toBe(0);
  });

  it('6. Player routes cover raw material hubs, supermarket building, and city-edge waste station', () => {
    routesApi.init(THREE, scene);

    EM.machines.gar.toggleControl('PLAYER');
    core.setMode('Operating');
    const garRt = routesApi.startForMachine('gar');
    expect(garRt.steps.some((s) => s.x < -45)).toBe(true);
    EM.machines.gar.toggleControl('AI');

    EM.machines.mix.toggleControl('PLAYER');
    const mixRt = routesApi.startForMachine('mix');
    expect(mixRt.steps.some((s) => s.z < -25)).toBe(true);
    expect(mixRt.steps.some((s) => s.z > -10 && s.z < 5)).toBe(true);
    EM.machines.mix.toggleControl('AI');

    aiApi.setPhase(3);
    EM.machines.dmp.toggleControl('PLAYER');
    const dmpRt = routesApi.startForMachine('dmp');
    expect(dmpRt.steps.some((s) => s.z > 20)).toBe(true);
    expect(dmpRt.steps.some((s) => s.z < 8)).toBe(true);
    EM.machines.dmp.toggleControl('AI');

    routesApi.clear();
    core.setMode('Sandbox');
  });
});
