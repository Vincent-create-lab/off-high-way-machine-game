import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';

// Lightweight DOM + window stub for pure Node vitest runs
function installDomStub() {
  const noop = () => {};
  const ctx2d = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 20 }) : noop) });
  const mkEl = (tag = 'div') => {
    const el = {
      tagName: tag.toUpperCase(),
      style: {},
      dataset: {},
      children: [],
      classList: { add: noop, remove: noop, toggle: noop },
      setAttribute: noop,
      getContext: () => ctx2d,
      appendChild(c) { this.children.push(c); return c; },
      insertBefore(c) { this.children.unshift(c); return c; },
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: noop,
      removeEventListener: noop,
      innerHTML: '',
      textContent: '',
      width: 512,
      height: 256
    };
    return el;
  };
  const machBarHost = mkEl('div');
  const hudMach = mkEl('div');
  globalThis.document = {
    hidden: false,
    documentElement: { style: { setProperty: noop } },
    body: mkEl('body'),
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
  globalThis.window.EM = globalThis.window.EM || { machines: {} };
  return { machBarHost, lsMap };
}

const { machBarHost, lsMap } = installDomStub();

const { PALETTE, createMaterials } = await import('../src/geo/palette.js');
const { registerMachine, unregisterMachine, listMachines, listMachineIds } = await import('../src/registries/machineRegistry.js');
const { registerSupermarketProject } = await import('../src/projects/supermarket/index.js');
const { registerAllDefaultMachines } = await import('../src/machines/index.js');
const { createCore } = await import('../src/core/index.js');
const { GAME_DATA, registerDefaultEdu } = await import('../src/ui/data.js');
const { worldApi } = await import('../src/world/terrain.js');
const { physApi, physStepHealth } = await import('../src/phys/physics.js');
const { aiApi, initAiEvents } = await import('../src/ai/scheduler.js');
const { inspectApi, refreshCabMask } = await import('../src/render/inspect.js');
const { scoreApi } = await import('../src/ui/score.js');
const { uiRebuildMachBar } = await import('../src/ui/hud.js');

registerDefaultEdu();
registerSupermarketProject();
registerAllDefaultMachines();

const EM = globalThis.window.EM;
EM.look = { PALETTE, createMaterials };
const core = createCore({ getEM: () => EM, getData: () => GAME_DATA });
EM.core = {
  state: core.state, on: core.on, off: core.off, emit: core.emit,
  setMode: core.setMode, loadData: core.loadData,
  saveSlot: core.save.saveSlot, loadSlot: core.save.loadSlot,
  listSlots: core.save.listSlots, stepHeat: core.stepHeat
};
EM.world = worldApi;
EM.phys = physApi;
EM.ai = aiApi;
EM.inspect = inspectApi;
EM.score = scoreApi;
EM.selectMachine = (id) => { EM.selectedId = id; };

for (const p of listMachines()) {
  EM.machines[p.id] = p.instance || p.createController();
}
core.loadData();
initAiEvents();

describe('v2.0 Wave 0 Architecture & 7 Bug Fixes', () => {
  beforeEach(() => {
    lsMap.clear();
    physApi.syncMachinesFromRegistry();
    for (const h of Object.values(physApi.getHealth())) {
      h.hp = 100; h.repairT = 0; h.degraded = false; h.smoking = false; h.stopped = false;
    }
  });

  it('mounts a Mock machine plugin with zero core engine changes', () => {
    const mockDozer = {
      id: 'mock_dozer',
      meta: { zh: '推土机', short: '推土', kidZh: '推土机', en: 'Dozer', code: 'DZ-1', verb: '推', massT: 24, powerKw: 165 },
      bounds: { halfW: 1.8, halfL: 2.9, height: 3.1, turnRadius: 4.0 },
      controlSchema: [],
      buildModel: (T) => new T.Group(),
      createController: () => ({
        getRig: () => ({ root: new THREE.Group() }),
        update: () => {},
        onWallHit: () => {},
        getState: () => ({ ctrlMode: 'AI', stage: 'IDLE' })
      })
    };

    registerMachine(mockDozer);
    expect(listMachineIds()).toContain('mock_dozer');

    physApi.syncMachinesFromRegistry();
    expect(physApi.getHealth().mock_dozer.hp).toBe(100);
    expect(physApi.getHulls().mock_dozer).toEqual({ hx: 1.8, hz: 2.9, m: 24 });

    const hit = physApi.obbSat(0, 0, 0, physApi.getHulls().mock_dozer, 1, 0, 0, physApi.getHulls().exc);
    expect(hit).not.toBeNull();

    const bar = uiRebuildMachBar();
    expect(bar.children.some((b) => b.dataset.mach === 'mock_dozer')).toBe(true);

    let picked = null;
    const input = core.createInputManager({ isBusy: () => false, onSelectDigit: (id) => { picked = id; } });
    const idx = listMachineIds().indexOf('mock_dozer') + 1;
    input.onKeyDown({ code: `Digit${idx}`, preventDefault: () => {}, stopImmediatePropagation: () => {} });
    expect(picked).toBe('mock_dozer');

    unregisterMachine('mock_dozer');
  });

  it('#9: enforces stopped (hp<=0 + 30s repair) and degraded (hp<60) across machines', () => {
    const mats = createMaterials(THREE);
    const exc = EM.machines.exc;
    exc.create(THREE, mats);
    const root = exc.getRig().root;
    const x0 = root.position.x;
    const z0 = root.position.z;

    physApi.getHealth().exc.hp = 0;
    const st0 = physApi.getHealthState('exc');
    expect(st0.stopped).toBe(true);
    expect(st0.speedScale).toBe(0);

    exc.setSpeed(1.5);
    exc.toggleControl('PLAYER');
    exc.update(0.1, { KeyW: true });
    expect(exc.getSpeed()).toBe(0);
    expect(root.position.x).toBe(x0);
    expect(root.position.z).toBe(z0);

    physStepHealth(15);
    expect(physApi.getHealth().exc.stopped).toBe(true);
    physStepHealth(15);
    expect(physApi.getHealth().exc.hp).toBe(100);
    expect(physApi.getHealth().exc.stopped).toBe(false);

    physApi.getHealth().exc.hp = 40;
    const stLow = physApi.getHealthState('exc');
    expect(stLow.degraded).toBe(true);
    expect(stLow.speedScale).toBe(0.6);
    exc.toggleControl('AI');
  });

  it('#10: all 6 machines damp/zero velocity onWallHit', () => {
    const mats = createMaterials(THREE);
    for (const id of ['exc', 'loa', 'drl', 'gar', 'rol', 'crn']) {
      const m = EM.machines[id];
      m.create(THREE, mats);
      const r = m.getRig().root;
      r.rotation.y = 0; // moving along -z when v > 0
      m.setSpeed(2.4);
      m.onWallHit(0, 1, 0.25); // wall normal pushes +z (opposite to -z travel)
      expect(Math.abs(m.getSpeed())).toBeLessThan(0.01);
    }
  });

  it('#11: InputManager blocks Digit1-6 during modal and clears keys on blur/switch', () => {
    let busy = true;
    let selected = null;
    let stoppedProp = false;
    const mgr = core.createInputManager({
      isBusy: () => busy,
      onSelectDigit: (id) => { selected = id; }
    });

    mgr.onKeyDown({
      code: 'Digit1',
      preventDefault: () => {},
      stopImmediatePropagation: () => { stoppedProp = true; }
    });
    expect(selected).toBeNull();
    expect(stoppedProp).toBe(true);

    busy = false;
    mgr.onKeyDown({ code: 'KeyW', preventDefault: () => {}, stopImmediatePropagation: () => {} });
    expect(mgr.keys.KeyW).toBe(true);
    mgr.onBlur();
    expect(mgr.keys.KeyW).toBe(false);
  });

  it('#12: refreshCabMask un-hides previous machine and hides new machine cab in cabOn mode', () => {
    const mats = createMaterials(THREE);
    EM.machines.exc.create(THREE, mats);
    EM.machines.loa.create(THREE, mats);
    EM.machines.exc.toggleControl('PLAYER');
    core.setMode('Operating');

    inspectApi.toggleCab(true);
    refreshCabMask('exc');
    const excGlass = EM.machines.exc.getRig().root.getObjectByName('EXC_CAB_GLASS');
    const loaGlass = EM.machines.loa.getRig().root.getObjectByName('LOA_CAB_GLASS');
    expect(excGlass.visible).toBe(false);
    expect(loaGlass.visible).toBe(true);

    refreshCabMask('loa');
    expect(excGlass.visible).toBe(true);
    expect(loaGlass.visible).toBe(false);

    inspectApi.toggleCab(false);
    expect(loaGlass.visible).toBe(true);
    EM.machines.exc.toggleControl('AI');
    core.setMode('Sandbox');
  });

  it('#15: saveSlot/loadSlot restores terrain delta, journey quotas, and machine speed', () => {
    worldApi.resetTerrain();
    const hBefore = worldApi.sampleHeight(0, 0);
    worldApi.dig(0, 0, 1.8, 0.9, -1.2);
    const hDug = worldApi.sampleHeight(0, 0);
    expect(hDug).toBeLessThan(hBefore - 0.1);

    aiApi.setPhase(1);
    aiApi.creditJourney('exc', 2, 'ai-metric');
    const jBefore = aiApi.getMachineTask('exc', 1).done;
    expect(jBefore).toBeGreaterThanOrEqual(2);

    if (!EM.machines.exc.getRig()) EM.machines.exc.create(THREE, createMaterials(THREE));
    EM.machines.exc.setSpeed(1.35);
    const saved = core.save.saveSlot(1);
    expect(saved.ok).toBe(true);
    expect(saved.data.terrainDelta.length).toBeGreaterThan(0);

    // Mutate state completely
    worldApi.resetTerrain();
    expect(worldApi.sampleHeight(0, 0)).toBeCloseTo(hBefore, 2);
    aiApi.setPhase(0);
    EM.machines.exc.setSpeed(0);

    const loaded = core.save.loadSlot(1);
    expect(loaded.ok).toBe(true);
    expect(worldApi.sampleHeight(0, 0)).toBeCloseTo(hDug, 2);
    expect(aiApi.getPhase().idx).toBe(1);
    expect(aiApi.getMachineTask('exc', 1).done).toBeCloseTo(jBefore, 2);
    expect(EM.machines.exc.getSpeed()).toBeCloseTo(1.35, 2);
  });

  it('#16 & #17: zero startLoop patches in src/ and world.init keeps external PlaneGeometry', () => {
    const srcRoot = path.resolve('src');
    let patchCount = 0;
    const walk = (d) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith('.js')) {
          const txt = fs.readFileSync(p, 'utf8');
          if (/startLoop\s*=/.test(txt)) patchCount++;
        }
      }
    };
    walk(srcRoot);
    expect(patchCount).toBe(0);

    const scene = new THREE.Scene();
    const extPlane = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial());
    extPlane.name = 'EXTERNAL_MARKER_PLANE';
    scene.add(extPlane);
    worldApi.init(THREE, scene);
    expect(scene.getObjectByName('EXTERNAL_MARKER_PLANE')).toBe(extPlane);
  });
});
