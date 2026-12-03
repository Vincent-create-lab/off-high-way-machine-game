import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';

function installDomStub() {
  const noop = () => {};
  const ctx2d = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 20 }) : noop) });
  const mkEl = (tag = 'div') => ({
    tagName: tag.toUpperCase(),
    id: '',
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
  });
  const hudMach = mkEl('div');
  globalThis.document = {
    hidden: false,
    documentElement: { style: { setProperty: noop } },
    head: mkEl('head'),
    body: mkEl('body'),
    createElement: (tag) => mkEl(tag),
    getElementById: (id) => (id === 'hud-mach' ? hudMach : null),
    querySelector: () => null,
    addEventListener: noop,
    removeEventListener: noop
  };
  globalThis.window = globalThis.window || globalThis;
  globalThis.window.EM = globalThis.window.EM || { machines: {} };
  globalThis.window.addEventListener = globalThis.window.addEventListener || noop;
}

installDomStub();

const { PALETTE, createMaterials } = await import('../src/geo/palette.js');
const { registerSupermarketProject, supermarketProject, SUPERMARKET_OBSTACLES, SUPERMARKET_ZONES, SUPERMARKET_JOURNEYS } = await import('../src/projects/supermarket/index.js');
const { SUPERMARKET_FOOTPRINT } = await import('../src/projects/supermarket/building.js');
const { registerAllDefaultMachines } = await import('../src/machines/index.js');
const { listMachines } = await import('../src/registries/machineRegistry.js');
const { worldApi } = await import('../src/world/terrain.js');
const { propsApi } = await import('../src/world/props.js');
const { physApi } = await import('../src/phys/physics.js');
const { aiApi, aiFindPath, aiIsCellBlocked, initAiEvents } = await import('../src/ai/scheduler.js');

registerSupermarketProject();
registerAllDefaultMachines();

const EM = globalThis.window.EM;
EM.look = { PALETTE, createMaterials };
EM.core = { state: { paused: false, mode: 'Sandbox', timeScale: 1 }, setMode: () => {}, on: () => {}, off: () => {}, emit: () => {}, showToast: () => {}, stepHeat: () => false };
EM.world = worldApi;
EM.props = propsApi;
EM.phys = physApi;
EM.ai = aiApi;

const mats = createMaterials(THREE);
const scene = new THREE.Scene();
worldApi.init(THREE, scene);

for (const p of listMachines()) {
  const m = p.instance || p.createController();
  EM.machines[p.id] = m;
  const root = m.create(THREE, mats);
  if (root) scene.add(root);
}
propsApi.init(THREE, scene);
physApi.syncMachinesFromRegistry();
initAiEvents();

function aabbOverlap(a, b, pad = 0) {
  return Math.abs(a.cx - b.cx) < (a.hx + b.hx - pad) && Math.abs(a.cz - b.cz) < (a.hz + b.hz - pad);
}

describe('v2.0 Wave 2: 76x72m Flagship Supermarket, #2/#3/#4/#6/#7 Closure', () => {
  beforeEach(() => {
    worldApi.resetTerrain();
    for (const [id, z] of Object.entries(SUPERMARKET_ZONES)) {
      const m = EM.machines[id];
      const r = m?.getRig?.()?.root;
      if (r) {
        r.position.set(z.hx, worldApi.sampleHeight(z.hx, z.hz), z.hz);
        r.rotation.set(0, 0, 0);
      }
      m?.toggleControl?.('AI');
      m?.setSpeed?.(0);
    }
    for (const h of Object.values(physApi.getHealth())) {
      h.hp = 100; h.repairT = 0; h.degraded = false; h.smoking = false; h.stopped = false;
    }
  });

  it('76x72m site dimensions, ~45%-52% effective complex ratio, zero interior AABB overlap', () => {
    const s = supermarketProject.siteSize;
    expect(s.width).toBe(76);
    expect(s.depth).toBe(72);
    expect(s.halfW).toBe(38);
    expect(s.halfD).toBe(36);
    expect(s.roadOffset).toBe(43.5);

    const { hall, dock, plaza } = SUPERMARKET_FOOTPRINT;
    expect(hall).toMatchObject({ w: 38, d: 22, h: 8.5 });
    expect(dock).toMatchObject({ w: 8, d: 14 });
    expect(plaza).toMatchObject({ w: 38, d: 14 });

    const builtArea = hall.w * hall.d + dock.w * dock.d + plaza.w * plaza.d; // 1480 m²
    expect(builtArea).toBe(1480);
    // Effective complex envelope incl. 3m fire-lane setbacks vs usable interior site (70x66m)
    const complexWithSetback = (hall.w + dock.w + 6) * (hall.d + plaza.d + 6); // 52 * 42 = 2184 m²
    const usableSite = (s.width - 6) * (s.depth - 6); // 70 * 66 = 4620 m²
    const ratio = complexWithSetback / usableSite;
    expect(ratio).toBeGreaterThanOrEqual(0.45);
    expect(ratio).toBeLessThanOrEqual(0.52);

    // Check zero unintended overlap among interior buildings/facilities
    // (canopy attaches directly to hall south wall and dock attaches to hall east wall)
    const attachedPairs = new Set(['canopy:hall', 'dock:hall']);
    const interiors = SUPERMARKET_OBSTACLES.filter((o) => o.kind !== 'fence');
    for (let i = 0; i < interiors.length; i++) {
      for (let j = i + 1; j < interiors.length; j++) {
        const pairKey = [interiors[i].id, interiors[j].id].sort().join(':');
        if (attachedPairs.has(pairKey)) continue;
        expect(
          aabbOverlap(interiors[i], interiors[j], 0.05),
          `overlap between ${interiors[i].id} and ${interiors[j].id}`
        ).toBe(false);
      }
    }
  });

  it('#2: Single Source of Truth statics cover all structures + dynamic gate blocks/unblocks OBB', () => {
    const required = [
      'hall', 'canopy', 'dock', 'office', 'rebar', 'plant', 'crane',
      'tower', 'wash', 'flagpole', 'yard', 'park'
    ];
    const obsById = new Map(supermarketProject.obstacles.map((o) => [o.id, o]));
    for (const id of required) {
      expect(obsById.has(id), `missing obstacle ${id}`).toBe(true);
    }
    // Office bounding box covers external east staircase (x around -27.15, hx >= 4.4)
    expect(obsById.get('office').hx).toBeGreaterThanOrEqual(4.4);

    const closedStatics = supermarketProject.getInteriorStatics({ facilities: { gate: false } });
    const openStatics = supermarketProject.getInteriorStatics({ facilities: { gate: true } });
    expect(closedStatics.length).toBe(openStatics.length + 1);

    // Every interior static blocks a machine OBB centered inside it
    const hull = physApi.getHulls().exc;
    for (const [cx, cz, hx, hz] of closedStatics) {
      const hit = physApi.obbSat(cx, cz, 0, hull, cx, cz, 0, { hx, hz });
      expect(hit).not.toBeNull();
    }

    // Dynamic gate blocks machine at (-37.1, 7.0) when closed, passes when open
    const dynClosed = supermarketProject.getDynamicStatics({ facilities: { gate: false } });
    const dynOpen = supermarketProject.getDynamicStatics({ facilities: { gate: true } });
    expect(dynClosed.length).toBe(1);
    expect(dynOpen.length).toBe(0);
    const [gx, gz, ghx, ghz] = dynClosed[0];
    expect(physApi.obbSat(gx, gz, 0, hull, gx, gz, 0, { hx: ghx, hz: ghz })).not.toBeNull();
  });

  it('#3: multi-wheel grounding tilts on slopes without sinking and physApi.step preserves pitch/roll', () => {
    // Carve a steep local slope + ramp in open Zone E area
    worldApi.dig(12, 22, 4.0, 1.5, -1.4);
    worldApi.deposit(16, 22, 3.0, 6.0);

    const testIds = ['loa', 'gar', 'rol', 'drl', 'crn'];
    for (const id of testIds) {
      const m = EM.machines[id];
      const r = m.getRig().root;
      // Place astride the slope transition (x=14, z=22) facing +X (yaw = -PI/2)
      r.position.set(14.0, 0, 22.0);
      r.rotation.set(0, -Math.PI / 2, 0);

      for (let k = 0; k < 12; k++) {
        physApi.step(0.05);
      }

      const slopeTilt = Math.hypot(r.rotation.x, r.rotation.z);
      expect(slopeTilt, `${id} slope pitch/roll should be non-zero`).toBeGreaterThan(0.02);

      // Center belly must not sink below ground
      const centerH = worldApi.sampleHeight(r.position.x, r.position.z);
      expect(r.position.y, `${id} y must not sink below terrain`).toBeGreaterThanOrEqual(centerH - 0.06);

      // Re-running physApi.step must preserve slope pitch/roll (not wipe to 0)
      const prevTilt = Math.hypot(r.rotation.x, r.rotation.z);
      physApi.step(0.05);
      expect(Math.hypot(r.rotation.x, r.rotation.z)).toBeGreaterThan(prevTilt * 0.5);

      // Return machine to its own zone so it doesn't collide with the next test machine on the slope
      const zHome = SUPERMARKET_ZONES[id];
      r.position.set(zHome.hx, worldApi.sampleHeight(zHome.hx, zHome.hz), zHome.hz);
      r.rotation.set(0, 0, 0);
    }
  });

  it('#4: props knocked strongly toward supermarket/office/plant are pushed cleanly outside statics', () => {
    const statics = supermarketProject.getInteriorStatics(propsApi.getStats());
    const hall = supermarketProject.obstacles.find((o) => o.id === 'hall');

    // Find a prop and launch it strongly toward the hall north/south wall
    const before = propsApi.getProps();
    expect(before.length).toBeGreaterThanOrEqual(10);

    // Pick a prop closest to the supermarket south wall
    let bestIdx = 0;
    let bestD = Infinity;
    before.forEach((p, idx) => {
      const d = Math.hypot(p.x - hall.cx, p.z - (hall.cz + hall.hz));
      if (d < bestD) { bestD = d; bestIdx = idx; }
    });

    const p0 = before[bestIdx];
    const dx = hall.cx - p0.x;
    const dz = hall.cz - p0.z;
    const len = Math.hypot(dx, dz) || 1;
    // Strong impulse straight toward the building interior
    propsApi.nudgeProp(bestIdx, (dx / len) * 28, 0.5, (dz / len) * 28);
    for (let k = 0; k < 40; k++) {
      propsApi.step(0.05);
    }

    const after = propsApi.getProps();
    for (const p of after) {
      for (const [cx, cz, hx, hz] of statics) {
        const inside = Math.abs(p.x - cx) < (hx - 0.05) && Math.abs(p.z - cz) < (hz - 0.05);
        expect(inside, `prop ${p.id} penetrated static at (${cx},${cz})`).toBe(false);
      }
    }
  });

  it('#6: aiApi.step is intent-only (no position teleport) and respects drl/crn immobileDuringWork', () => {
    // Move exc slightly away from its zone and step AI — aiApi.step must NOT mutate root.position directly
    const excRoot = EM.machines.exc.getRig().root;
    excRoot.position.set(14.0, 0, 18.0);
    const xBefore = excRoot.position.x;
    const zBefore = excRoot.position.z;
    const yawBefore = excRoot.rotation.y;

    aiApi.assignIntent('dig', 2.0, 14.0, 'exc');
    aiApi.step(0.05);
    expect(excRoot.position.x).toBe(xBefore);
    expect(excRoot.position.z).toBe(zBefore);
    expect(excRoot.rotation.y).toBe(yawBefore);
    expect(aiApi.getIntent('exc')).not.toBeNull();

    // Crane with deployed outriggers reports immobileDuringWork === true and is not dragged by aiApi.step
    const crn = EM.machines.crn;
    crn.setOutriggers(1);
    crn.update(0.016, {});
    expect(crn.isImmobileDuringWork()).toBe(true);
    expect(crn.getState().immobileDuringWork).toBe(true);

    const crnRoot = crn.getRig().root;
    const cx0 = crnRoot.position.x;
    const cz0 = crnRoot.position.z;
    aiApi.assignIntent('haul', 24.0, 12.0, 'crn');
    aiApi.step(0.05);
    expect(crnRoot.position.x).toBe(cx0);
    expect(crnRoot.position.z).toBe(cz0);
    const crnIntent = aiApi.getIntent('crn');
    expect(crnIntent?.requiresRetract).toBe(true);

    // Driller while drilling (holeDepth > 0.05) reports immobileDuringWork === true
    const drl = EM.machines.drl;
    drl.toggleControl('PLAYER');
    // Spin up rpm (KeyE) and apply crowd pressure (KeyW) to drill into ground
    for (let k = 0; k < 40; k++) drl.update(0.05, { KeyW: true, KeyE: true });
    expect(drl.isImmobileDuringWork()).toBe(true);
    expect(drl.getState().immobileDuringWork).toBe(true);
    drl.toggleControl('AI');
  });

  it('#7: all 8 zone homes & 64 journey waypoints are clear; A* avoids 38x22m building/pit & never cuts walls on unreachable goal', () => {
    const pit = supermarketProject.pitSpec;
    const statics = supermarketProject.getInteriorStatics({ facilities: { gate: false } });

    const assertClear = (x, z, label) => {
      expect(Math.abs(x), `${label} x in site`).toBeLessThanOrEqual(34);
      expect(Math.abs(z), `${label} z in site`).toBeLessThanOrEqual(32);
      const inPit = Math.abs(x - pit.center[0]) <= pit.hx + 1.0 && Math.abs(z - pit.center[1]) <= pit.hz + 1.0;
      expect(inPit, `${label} (${x},${z}) inside pit`).toBe(false);
      for (const [cx, cz, hx, hz] of statics) {
        const hit = Math.abs(x - cx) <= hx + 0.5 && Math.abs(z - cz) <= hz + 0.5;
        expect(hit, `${label} (${x},${z}) clips static (${cx},${cz})`).toBe(false);
      }
    };

    for (const [id, z] of Object.entries(SUPERMARKET_ZONES)) {
      assertClear(z.hx, z.hz, `zone:${id}`);
    }
    let wpCount = 0;
    SUPERMARKET_JOURNEYS.forEach((ph, pi) => {
      for (const [id, spec] of Object.entries(ph)) {
        wpCount++;
        assertClear(spec.wp[0], spec.wp[1], `P${pi}:${id}`);
      }
    });
    expect(wpCount).toBe(64);

    // A* around the 38x22m supermarket from west corridor (-23, -10) to east yard (30, -2)
    const pathAround = aiFindPath(-23, -10, 30, -2);
    expect(pathAround.length).toBeGreaterThanOrEqual(2);
    for (const pt of pathAround) {
      expect(aiIsCellBlocked(Math.round(pt.x), Math.round(pt.z)), `A* waypoint (${pt.x},${pt.z}) blocked`).toBe(false);
    }

    // Unreachable goal deep inside the 38x22m supermarket hall (3, -17) must NEVER return a straight line through walls
    const pathBlocked = aiFindPath(3, 14, 3, -17);
    expect(pathBlocked.length).toBeGreaterThanOrEqual(1);
    const last = pathBlocked[pathBlocked.length - 1];
    const lastInsideHall = Math.abs(last.x - 3) < 19 && Math.abs(last.z - (-17)) < 11;
    expect(lastInsideHall, 'unreachable goal must not end inside hall').toBe(false);
    for (const pt of pathBlocked) {
      expect(aiIsCellBlocked(Math.round(pt.x), Math.round(pt.z)), `fallback waypoint (${pt.x},${pt.z}) blocked`).toBe(false);
    }
  });
});
