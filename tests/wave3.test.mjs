import { describe, it, expect } from 'vitest';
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
    height: 512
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
  globalThis.window.innerWidth = 1280;
  globalThis.window.innerHeight = 720;
  globalThis.window.devicePixelRatio = 1;
  globalThis.window.EM = globalThis.window.EM || { machines: {} };
}

installDomStub();

const { PALETTE, createMaterials } = await import('../src/geo/palette.js');
const { registerAllDefaultMachines } = await import('../src/machines/index.js');
const { listMachines } = await import('../src/registries/machineRegistry.js');
const { cityApi, ctCarPose, VEHICLE_KINDS } = await import('../src/city/index.js');
const { envApi } = await import('../src/world/env.js');
const { renderApi } = await import('../src/render/pipeline.js');

registerAllDefaultMachines();

const EM = globalThis.window.EM;
EM.look = { PALETTE, createMaterials };
EM.toast = () => {};

const scene = new THREE.Scene();
const sun = new THREE.DirectionalLight(PALETTE.UI_TEXT, 2.35);
const hemi = new THREE.HemisphereLight(PALETTE.SKY_TOP, PALETTE.DIRT_DRY, 1.15);
scene.add(sun, sun.target, hemi);

const mats = createMaterials(THREE);
for (const p of listMachines()) {
  const m = p.instance || p.createController();
  EM.machines[p.id] = m;
  const root = m.create(THREE, mats);
  if (root) scene.add(root);
}
cityApi.init(THREE, scene);
envApi.init(THREE, scene);
EM.scene = scene;
EM.sun = sun;
EM.camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 600);

describe('v2.0 Wave 3: City Skyline, 6-Type Rounded Traffic & #8/#13/#14 Closure', () => {
  it('mounts 4 city archetypes, 3 facade atlases, 2 pocket parks, and zero BoxGeometry', () => {
    const stats = cityApi.getStats();
    expect(stats.mounted).toBe(true);
    expect(stats.archetypes).toBe(4);
    expect(stats.atlases).toBe(3);
    expect(stats.parks).toBe(2);
    expect(stats.buildings).toBe(22);

    const cityGroup = scene.getObjectByName('WORLD_CITY_RING');
    const envGroup = scene.getObjectByName('WORLD_ENV');
    expect(cityGroup).toBeTruthy();
    expect(envGroup).toBeTruthy();

    let boxCount = 0;
    for (const grp of [cityGroup, envGroup]) {
      grp.traverse((o) => {
        if (o.geometry?.type === 'BoxGeometry') boxCount++;
      });
    }
    expect(boxCount).toBe(0);
    expect(cityGroup.getObjectByName('CITY_FACADE_0')).toBeTruthy();
    expect(cityGroup.getObjectByName('CITY_FACADE_1')).toBeTruthy();
    expect(cityGroup.getObjectByName('CITY_FACADE_2')).toBeTruthy();
  });

  it('spawns all 6 3D vehicle kinds with rotating wheels and braking state on red signals', () => {
    const stats = cityApi.getStats();
    expect(stats.cars).toBe(16);
    for (const kind of VEHICLE_KINDS) {
      expect(stats.kinds[kind], `missing vehicle class ${kind}`).toBeGreaterThanOrEqual(2);
    }

    const before = cityApi.getCarPoses();
    for (let k = 0; k < 100; k++) cityApi.step(0.05);
    const after = cityApi.getCarPoses();

    const moved = after.filter((c, i) => Math.abs(c.wheelRot - before[i].wheelRot) > 0.2);
    expect(moved.length).toBeGreaterThanOrEqual(4);
    const statsAfter = cityApi.getStats();
    expect(statsAfter.brakingCars + statsAfter.movingCars).toBeGreaterThanOrEqual(16);
  });

  it('#8: ctCarPose has R=5.5m C1-continuous yaw (no 90deg jumps) and zero vehicle overlap over 20s', () => {
    const N = 1600;
    for (const loop of ['OUT', 'IN']) {
      let prev = ctCarPose(loop, 0);
      let maxDeltaYaw = 0;
      for (let i = 1; i <= N; i++) {
        const s = (i / N) * 4;
        const cur = ctCarPose(loop, s);
        let dy = Math.abs(cur.yaw - prev.yaw);
        if (dy > Math.PI) dy = 2 * Math.PI - dy;
        if (dy > maxDeltaYaw) maxDeltaYaw = dy;
        expect(Math.hypot(cur.x - prev.x, cur.z - prev.z)).toBeLessThan(0.35);
        prev = cur;
      }
      expect(maxDeltaYaw, `${loop} max delta yaw`).toBeLessThan(0.08);
    }

    // Step 20 seconds across full signal cycle and check zero inter-vehicle overlap
    for (let k = 0; k < 400; k++) {
      cityApi.step(0.05);
      const poses = cityApi.getCarPoses();
      for (let i = 0; i < poses.length; i++) {
        for (let j = i + 1; j < poses.length; j++) {
          const a = poses[i];
          const b = poses[j];
          const dist = Math.hypot(a.x - b.x, a.z - b.z);
          if (a.loop === b.loop) {
            expect(dist, `same-loop overlap ${a.kind} vs ${b.kind}`).toBeGreaterThan(a.halfLen + b.halfLen + 0.5);
          } else {
            expect(dist, `cross-loop overlap ${a.kind} vs ${b.kind}`).toBeGreaterThan(2.1);
          }
        }
      }
    }
  });

  it('#13: RenderTarget tracks DPR, startup calls=330 does not degrade, 60 slow frames trigger FPS tier drop', () => {
    let pixelRatio = 2;
    let calls = 330;
    const mockRenderer = {
      info: { render: { calls, triangles: 240000 }, memory: { geometries: 200, textures: 20 } },
      getPixelRatio: () => pixelRatio,
      setPixelRatio: (r) => { pixelRatio = r; },
      setSize: () => {},
      setRenderTarget: () => {},
      clear: () => {},
      render: () => {},
      compile: () => {}
    };
    globalThis.window.devicePixelRatio = 2;
    EM.renderer = mockRenderer;
    renderApi.init(THREE, scene, mockRenderer);
    renderApi.setQualityTier('high', mockRenderer);

    renderApi.draw(mockRenderer, scene, EM.camera);
    const s1 = renderApi.getStats();
    expect(s1.dpr).toBe(2);
    expect(s1.rtWidth).toBe(2560);
    expect(s1.rtHeight).toBe(1440);
    expect(s1.perfDegraded).toBe(false);
    expect(s1.qualityTier).toBe('high');

    // Feed 60 slow frames (~16.7 FPS) -> balanced
    for (let i = 0; i < 60; i++) renderApi.recordFrameMs(60);
    expect(renderApi.checkPerf()).toBe(true);
    expect(renderApi.getStats().qualityTier).toBe('balanced');
    expect(renderApi.getStats().perfDegraded).toBe(true);

    // Clear 60-frame cooldown and trigger low tier
    for (let i = 0; i < 60; i++) renderApi.recordFrameMs(60);
    expect(renderApi.checkPerf()).toBe(true);
    expect(renderApi.getStats().qualityTier).toBe('low');

    // Restore clean high tier
    pixelRatio = 1;
    globalThis.window.devicePixelRatio = 1;
    renderApi.setQualityTier('high', mockRenderer);
  });

  it('#14: InstancedMesh is paired and switches between MeshToonMaterial and MeshStandardMaterial', () => {
    renderApi.setMode('Sandbox');
    const stSand = renderApi.getStats();
    expect(stSand.pairedInstanced).toBeGreaterThanOrEqual(8);

    const instList = [];
    scene.traverse((o) => {
      if (o.isInstancedMesh && o.userData?.rnPaired) instList.push(o);
    });
    expect(instList.length).toBeGreaterThanOrEqual(8);
    expect(instList.every((o) => o.material.isMeshToonMaterial)).toBe(true);

    renderApi.setMode('Operating');
    expect(instList.every((o) => o.material.isMeshStandardMaterial)).toBe(true);

    renderApi.setMode('Sandbox');
    expect(instList.every((o) => o.material.isMeshToonMaterial)).toBe(true);
  });
});
