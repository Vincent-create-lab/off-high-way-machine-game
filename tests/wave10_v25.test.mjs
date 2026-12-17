import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

function setupMockEnv() {
  const noop = () => {};
  const canvases = [];
  const ctx2d = new Proxy({}, {
    get(_, prop) {
      if (prop === 'measureText') return (txt) => ({ width: String(txt || '').length * 8 });
      if (prop === 'createRadialGradient' || prop === 'createLinearGradient') {
        return () => ({ addColorStop: noop });
      }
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
    if (tag === 'canvas') canvases.push(el);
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
  globalThis.window.innerHeight = 800;
  globalThis.window.devicePixelRatio = 1;
  globalThis.window.addEventListener = noop;
  globalThis.window.EM = globalThis.window.EM || { machines: {} };
  return { canvases, elMap };
}

const { canvases } = setupMockEnv();

const { PALETTE, MACHINE_LIVERIES, createSharedGradientMap, createMaterials, createMachineMaterials } = await import('../src/geo/palette.js');
const { registerAllDefaultMachines } = await import('../src/machines/index.js');
const { listMachines } = await import('../src/registries/machineRegistry.js');
const {
  registerSupermarketProject,
  ROAD_LEGAL_MACHINES,
  isInOffSiteRoadNetwork,
  clampToOffSiteCorridor
} = await import('../src/projects/supermarket/index.js');
const { createCore } = await import('../src/core/index.js');
const { GAME_DATA, registerDefaultEdu } = await import('../src/ui/data.js');
const { QUALITY_TIERS, createQualityManager } = await import('../src/core/quality.js');
const { renderApi } = await import('../src/render/pipeline.js');
const { worldApi } = await import('../src/world/terrain.js');
const { propsApi } = await import('../src/world/props.js');
const { destructiblesApi } = await import('../src/world/destructibles.js');
const { cityApi, CITY_LANDMARKS } = await import('../src/city/index.js');
const { envApi } = await import('../src/world/env.js');
const { physApi } = await import('../src/phys/physics.js');
const { aiApi, initAiEvents } = await import('../src/ai/scheduler.js');
const { scoreApi, recordPropDamage } = await import('../src/ui/score.js');

const EM = globalThis.window.EM;
EM.look = { PALETTE, MACHINE_LIVERIES, createMaterials, createMachineMaterials };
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
EM.destructibles = destructiblesApi;
EM.city = cityApi;
EM.env = envApi;
EM.phys = physApi;
EM.ai = aiApi;
EM.score = scoreApi;
EM.render = renderApi;
core.loadData();
initAiEvents();
core.on('phase:done', () => destructiblesApi.restoreAll({ silent: false }));

for (const p of listMachines()) {
  EM.machines[p.id] = p.instance || p.createController();
}

function registerExternalDestructibles() {
  const parkedRef = envApi.getParkedCarsRef?.();
  if (parkedRef?.im && Array.isArray(parkedRef.bays)) {
    parkedRef.bays.forEach(([bx, bz, ry], idx) => {
      destructiblesApi.register({
        id: `env_parked_${idx}`,
        kind: 'parkedCar',
        x: bx, y: 0.02, z: bz, ry, r: 1.75,
        im: parkedRef.im,
        idx
      });
    });
  }
  const lampsRef = cityApi.getLampsRef?.();
  if (lampsRef?.lpIm && Array.isArray(lampsRef.lamps)) {
    lampsRef.lamps.forEach(([lx, lz, ry], idx) => {
      destructiblesApi.register({
        id: `city_lamp_${idx}`,
        kind: 'lamp',
        x: lx, y: 0, z: lz, ry, r: 0.42,
        im: lampsRef.lpIm,
        idx,
        bulbIm: lampsRef.lbIm || null,
        bulbIdx: idx
      });
    });
  }
}

describe('v2.5 Optimization Suite: Smooth Cel Pipeline, Vibrant Liveries, Dual Gates & Ring Road, Destructible Props', () => {
  let scene;

  beforeAll(() => {
    destructiblesApi.clear();
    scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight(PALETTE.UI_TEXT, 2.35);
    scene.add(sun);
    scene.add(new THREE.HemisphereLight(PALETTE.SKY_TOP, PALETTE.DIRT_DRY, 1.15));
    EM.scene = scene;
    EM.sun = sun;
    EM.camera = new THREE.PerspectiveCamera(30, 16 / 10, 0.5, 600);

    const mats = createMaterials(THREE);
    worldApi.init(THREE, scene, mats.grad || null);
    for (const p of listMachines()) {
      const mMats = createMachineMaterials(THREE, p.id, mats);
      if (!EM.machines[p.id].getRig()) EM.machines[p.id].create(THREE, mMats);
      EM.machines[p.id].toggleControl('AI');
    }
    propsApi.init(THREE, scene);
    cityApi.init(THREE, scene);
    envApi.init(THREE, scene);
    registerExternalDestructibles();
    physApi.syncMachinesFromRegistry();
    physApi.initFX(THREE, scene);
  });

  beforeEach(() => {
    worldApi.resetTerrain();
    destructiblesApi.restoreAll({ silent: true });
    for (const p of listMachines()) {
      EM.machines[p.id].toggleControl('AI');
    }
    scoreApi.resetAll();
  });

  it('1. Smooth cel pipeline uses WebGL2 MSAA, normal/depth Sobel edges without luminance noise, & terrain uses 1024x1024 painterly texture', () => {
    const rtSamplesSeen = [];
    const OrigRT = THREE.WebGLRenderTarget;
    const SpyTHREE = {
      ...THREE,
      WebGLRenderTarget: class extends OrigRT {
        constructor(w, h, opts = {}) {
          super(w, h, opts);
          rtSamplesSeen.push(opts.samples ?? 0);
        }
      }
    };

    const overrideSeen = [];
    let currentTarget = null;
    const targetsUsed = [];
    const clearCol = new THREE.Color(PALETTE.SKY_LOW);
    const mockWebGL2 = {
      capabilities: { isWebGL2: true },
      info: { render: { calls: 120, triangles: 45000 }, memory: { geometries: 40, textures: 6 } },
      getPixelRatio: () => 1,
      setPixelRatio: () => {},
      setSize: () => {},
      getClearColor: (out) => out.copy(clearCol),
      setClearColor: () => {},
      getClearAlpha: () => 1,
      setRenderTarget: (rt) => { currentTarget = rt; targetsUsed.push(rt ? (rt.samples ? 'msaa' : 'norm') : 'screen'); },
      clear: () => {},
      render: (sc) => {
        if (sc === scene) overrideSeen.push(!!sc.overrideMaterial);
      },
      compile: () => {}
    };

    EM.renderer = mockWebGL2;
    renderApi.init(SpyTHREE, scene, mockWebGL2);
    const qm = createQualityManager({ getEM: () => EM });
    qm.setTier('high', { renderer: mockWebGL2 });

    renderApi.draw(mockWebGL2, scene, EM.camera);
    expect(rtSamplesSeen).toEqual([4, 0]);
    expect(overrideSeen).toEqual([true, false]);
    expect(scene.overrideMaterial).toBeNull();
    expect(targetsUsed).toEqual(['norm', 'msaa', 'screen']);

    // QUALITY_TIERS & outlineMode preservation
    expect(QUALITY_TIERS.high.postOutline).toBe(true);
    expect(renderApi.getStats().outlineMode).toBe('full');
    qm.setTier('balanced', { renderer: mockWebGL2 });
    expect(renderApi.getStats().outlineMode).toBe('half');
    qm.setTier('low', { renderer: mockWebGL2 });
    expect(renderApi.getStats().outlineMode).toBe('off');
    qm.setTier('high', { renderer: mockWebGL2 });

    // Verify shader structure in pipeline.js (Sobel normal/depth, zero luminance edge detection)
    const pipelineSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/render/pipeline.js'), 'utf8');
    expect(pipelineSrc).toContain('renderer?.capabilities?.isWebGL2 ? 4 : 0');
    expect(pipelineSrc).toContain('#include <beginnormal_vertex>');
    expect(pipelineSrc).toContain('normDiff');
    expect(pipelineSrc).toContain('depthLap');
    expect(pipelineSrc).not.toMatch(/lum\s*\(\s*sample/);

    // Terrain 1024x1024 painterly canvas texture & smooth vertex color continuity
    expect(worldApi.getStats().hasTex).toBe(true);
    const terrainCv = canvases.find((c) => c.width === 1024 && c.height === 1024);
    expect(terrainCv).toBeTruthy();

    const chunk0 = scene.getObjectByName('TERRAIN_CHUNK_0');
    expect(chunk0).toBeTruthy();
    const colAttr = chunk0.geometry.getAttribute('color');
    let maxAdjDiff = 0;
    for (let i = 0; i < 60; i++) {
      const dR = Math.abs(colAttr.getX(i) - colAttr.getX(i + 1));
      const dG = Math.abs(colAttr.getY(i) - colAttr.getY(i + 1));
      const dB = Math.abs(colAttr.getZ(i) - colAttr.getZ(i + 1));
      maxAdjDiff = Math.max(maxAdjDiff, dR, dG, dB);
    }
    expect(maxAdjDiff).toBeLessThan(0.03);
  });

  it('2. Vibrant PALETTE tokens exist and createMachineMaterials assigns distinct body liveries across all 8 machines', () => {
    const requiredTokens = [
      'CORAL', 'ORANGE', 'TEAL', 'SKY_BLUE', 'ROYAL_BLUE', 'PURPLE', 'PINK',
      'BLOSSOM', 'LEAF_AUTUMN', 'GREEN_LT', 'MINT', 'CREAM', 'TERRACOTTA',
      'GOLD', 'SIGNAL_RED', 'SIGNAL_GRN'
    ];
    for (const tok of requiredTokens) {
      expect(typeof PALETTE[tok]).toBe('string');
      expect(PALETTE[tok].length).toBeGreaterThanOrEqual(4);
    }

    const grad = createSharedGradientMap(THREE);
    expect(grad.image.width).toBe(16);
    expect(grad.minFilter).toBe(THREE.LinearFilter);
    expect(grad.magFilter).toBe(THREE.LinearFilter);

    const base = createMaterials(THREE);
    const ids = ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp'];
    const bodyColors = new Set();
    const comboColors = new Set();
    for (const id of ids) {
      const m = createMachineMaterials(THREE, id, base);
      const bodyHex = m.body.color.getHex();
      const dkHex = m.bodyDk.color.getHex();
      bodyColors.add(bodyHex);
      comboColors.add(`${bodyHex}:${dkHex}`);
    }
    expect(bodyColors.size).toBeGreaterThanOrEqual(7);
    expect(comboColors.size).toBe(8);
  });

  it('3. Dual gates, East Supply Depot, 4-side ring road clamping, site-only violations, car braking & red-light check', () => {
    expect(scene.getObjectByName('SITE_GATE')).toBeTruthy();
    expect(scene.getObjectByName('SITE_GATE_EAST')).toBeTruthy();
    expect(scene.getObjectByName('CITY_SUPPLY_DEPOT')).toBeTruthy();
    expect(scene.getObjectByName('CITY_TL_POLES')).toBeTruthy();
    expect(CITY_LANDMARKS.length).toBeGreaterThanOrEqual(3);
    expect([...ROAD_LEGAL_MACHINES].sort()).toEqual(['crn', 'dmp', 'gar', 'mix']);

    // Ring road 4 sides + both external hubs + gates
    for (const [x, z] of [
      [-37.1, 7.0],   // West gate
      [37.1, 4.5],    // East gate
      [0, -43.5],     // North ring
      [0, 43.5],      // South ring
      [-43.5, 0],     // West ring
      [43.5, 0],      // East ring
      [-53.5, 1.5],   // West City Waste Station
      [55.0, 1.5]     // East City Supply Depot
    ]) {
      expect(isInOffSiteRoadNetwork(x, z), `(${x}, ${z}) should be in off-site road network`).toBe(true);
    }

    const clampedOut = clampToOffSiteCorridor({ x: 85, z: 85 });
    expect(isInOffSiteRoadNetwork(clampedOut.x, clampedOut.z)).toBe(true);

    // Gate toggle opens East Gate and allows road-legal dmp off-site without violation
    const violations = [];
    core.on('violation', (ev) => violations.push(ev));

    if (!propsApi.getStats().facilities.gateEast) propsApi.toggleFacility('gateEast');
    expect(propsApi.getStats().facilities.gateEast).toBe(true);

    const dmpRoot = EM.machines.dmp.getRig().root;
    dmpRoot.position.set(43.5, 0, 4.5);
    physApi.step(0.05);
    expect(dmpRoot.position.x).toBeGreaterThan(39);
    expect(violations.filter((v) => v.id === 'dmp')).toHaveLength(0);

    // Site-only machine (exc) trying to exit East Gate or West Gate triggers violation & stays inside site
    const excRoot = EM.machines.exc.getRig().root;
    EM.machines.exc.toggleControl('PLAYER');
    excRoot.position.set(36.2, 0, 4.5);
    physApi.step(0.05);
    expect(excRoot.position.x).toBeLessThanOrEqual(35.51);
    expect(violations.some((v) => v.id === 'exc' && v.kind === 'offsite_restricted')).toBe(true);
    EM.machines.exc.toggleControl('AI');

    // City cars brake for off-site machines ahead
    const poses0 = cityApi.getCarPoses();
    const targetCar = poses0.find((c) => c.loop === 'OUT' && !c.wait) || poses0[0];
    // Place gar 4.5m ahead along car's direction on ring road
    const garRoot = EM.machines.gar.getRig().root;
    garRoot.position.set(targetCar.x, 0, targetCar.z);
    // Advance traffic a couple of frames so forward-sector braking triggers
    for (let i = 0; i < 6; i++) cityApi.step(0.05);
    const poses1 = cityApi.getCarPoses();
    const brakingAny = poses1.some((c) => c.braking || c.wait);
    expect(brakingAny).toBe(true);
    garRoot.position.set(-23.5, 0, 6.0);

    // Signal toggling switches NS/EW phases
    const sig0 = cityApi.getStats().nsPhase;
    const toggled = cityApi.toggleSignals();
    expect(toggled.nsPhase).not.toBe(sig0);

    // Red-light violation detection for PLAYER-controlled road-legal machine
    EM.machines.gar.toggleControl('PLAYER');
    // Ensure NS phase is red (if green/yellow, toggle until red)
    if (cityApi.getStats().nsPhase !== 'red') cityApi.toggleSignals();
    expect(cityApi.getStats().nsPhase).toBe('red');
    const caught = cityApi.checkRedLightViolation('gar', [43.5, 36.5], [43.5, 39.2]);
    expect(caught).toBe(true);
    expect(violations.some((v) => v.kind === 'redLight' && v.machine === 'gar')).toBe(true);
    EM.machines.gar.toggleControl('AI');
  });

  it('4. Destructibles physically react, player hits deduct cumulative safety score while AI hits do not, and phase:done restores props/bulbs while preserving deductions', () => {
    const stats0 = destructiblesApi.getStats();
    expect(stats0.total).toBeGreaterThanOrEqual(70);
    expect(stats0.byKind.parkedCar).toBeGreaterThanOrEqual(4);
    expect(stats0.byKind.lamp).toBeGreaterThanOrEqual(8);
    expect(stats0.byKind.tower).toBe(1);
    expect(stats0.byKind.powerPole).toBeGreaterThanOrEqual(3);
    expect(stats0.byKind.gateArm).toBe(2);
    expect(stats0.byKind.sign).toBeGreaterThanOrEqual(4);
    expect(stats0.byKind.brickPallet).toBeGreaterThanOrEqual(4);

    // Verify gate arms are positioned right at their gates (localPos honored, not 37m off-site)
    const gateW = scene.getObjectByName('SITE_GATE');
    const gateE = scene.getObjectByName('SITE_GATE_EAST');
    const armWPos = new THREE.Vector3();
    const armEPos = new THREE.Vector3();
    gateW.children[0].getWorldPosition(armWPos);
    gateE.children[0].getWorldPosition(armEPos);
    expect(Math.hypot(armWPos.x - (-37.1), armWPos.z - 7.0)).toBeLessThan(3.0);
    expect(Math.hypot(armEPos.x - 37.1, armEPos.z - 4.5)).toBeLessThan(3.0);

    const items = destructiblesApi.getItems();
    const parked = items.find((i) => i.id === 'site_park_car_0');
    const lamp = items.find((i) => i.kind === 'lamp');
    const tower = items.find((i) => i.id === 'site_tower');
    const powerPole = items.find((i) => i.kind === 'powerPole');
    const gateArmW = items.find((i) => i.id === 'gate_arm_west');
    const sign = items.find((i) => i.kind === 'sign');
    const cone = items.find((i) => i.kind === 'cone');
    const pallet = items.find((i) => i.kind === 'brickPallet');
    expect(parked && lamp && tower && powerPole && gateArmW && sign && cone && pallet).toBeTruthy();

    // 4a. AI hit moves/topples props WITHOUT deducting safety score
    const dmpRoot = EM.machines.dmp.getRig().root;
    EM.machines.dmp.toggleControl('AI');
    dmpRoot.position.set(parked.x0 - 0.5, 0, parked.z0);
    destructiblesApi.step(0.05);
    dmpRoot.position.set(parked.x0 + 0.1, 0, parked.z0);
    destructiblesApi.step(0.05);
    for (let i = 0; i < 10; i++) destructiblesApi.step(0.05);

    expect(parked.damaged).toBe(true);
    expect(Math.hypot(parked.x - parked.x0, parked.z - parked.z0)).toBeGreaterThan(0.1);
    expect(scoreApi.getGrade().propPenalty).toBe(0);
    expect(scoreApi.getGrade().propHits).toBe(0);

    // 4b. PLAYER hits topple lamp (bulb -> IRON), tower (beam hidden), power pole (wire hidden), gateArm, sign, cone & pallet, AND deduct score
    const excRoot = EM.machines.exc.getRig().root;
    EM.machines.exc.toggleControl('PLAYER');
    const propEvents = [];
    core.on('prop:damaged', (ev) => propEvents.push(ev));

    const hitPropWithPlayer = (target) => {
      excRoot.position.set(target.x0 - 2.0, 0, target.z0);
      destructiblesApi.step(0.05);
      excRoot.position.set(target.x0, 0, target.z0);
      for (let i = 0; i < 20; i++) destructiblesApi.step(0.05);
    };

    hitPropWithPlayer(lamp);
    hitPropWithPlayer(tower);
    hitPropWithPlayer(powerPole);
    hitPropWithPlayer(gateArmW);
    hitPropWithPlayer(sign);
    hitPropWithPlayer(cone);
    hitPropWithPlayer(pallet);

    expect(lamp.knocked).toBe(true);
    expect(lamp.tilt).toBeGreaterThan(0.8);
    const bulbCol = new THREE.Color();
    lamp.bulbIm.getColorAt(lamp.bulbIdx, bulbCol);
    expect(bulbCol.getHex()).toBe(new THREE.Color(PALETTE.IRON).getHex());

    expect(tower.knocked).toBe(true);
    expect(tower.beam.visible).toBe(false);
    expect(powerPole.knocked).toBe(true);
    expect(powerPole.wireObj.visible).toBe(false);
    expect(gateArmW.knocked).toBe(true);
    expect(sign.knocked).toBe(true);
    expect(Math.hypot(cone.x - cone.x0, cone.z - cone.z0)).toBeGreaterThan(0.05);
    expect(Math.hypot(pallet.x - pallet.x0, pallet.z - pallet.z0)).toBeGreaterThan(0.05);

    const gBeforeRestore = scoreApi.getGrade();
    expect(propEvents.length).toBeGreaterThanOrEqual(5);
    expect(gBeforeRestore.propPenalty).toBeGreaterThan(0);
    expect(gBeforeRestore.propHits).toBeGreaterThanOrEqual(5);
    expect(gBeforeRestore.safety).toBeLessThan(100);

    // Move machines clear so restoration doesn't immediately re-collide
    excRoot.position.set(-12, 0, -2.5);
    dmpRoot.position.set(-14.5, 0, 13.5);
    EM.machines.exc.toggleControl('AI');

    // 4c. Emitting phase:done restores ALL props, bulbs, beam, wire while preserving cumulative safety score deductions
    core.emit('phase:done', { from: 0, to: 1 });
    expect(parked.damaged).toBe(false);
    expect(parked.x).toBe(parked.x0);
    expect(parked.z).toBe(parked.z0);
    expect(lamp.knocked).toBe(false);
    expect(lamp.tilt).toBe(0);
    lamp.bulbIm.getColorAt(lamp.bulbIdx, bulbCol);
    expect(bulbCol.getHex()).toBe(new THREE.Color(PALETTE.YELLOW_LT).getHex());
    expect(tower.beam.visible).toBe(true);
    expect(powerPole.wireObj.visible).toBe(true);
    expect(gateArmW.knocked).toBe(false);
    expect(sign.knocked).toBe(false);
    expect(cone.x).toBe(cone.x0);
    expect(pallet.x).toBe(pallet.x0);

    const gAfterRestore = scoreApi.getGrade();
    expect(gAfterRestore.propPenalty).toBe(gBeforeRestore.propPenalty);
    expect(gAfterRestore.propHits).toBe(gBeforeRestore.propHits);
    expect(gAfterRestore.safety).toBe(gBeforeRestore.safety);

    // Only resetAll clears cumulative prop penalty
    const gManual = recordPropDamage(5, '测试道具', 'cone');
    expect(gManual.propPenalty).toBe(gBeforeRestore.propPenalty + 5);
    scoreApi.resetAll();
    expect(scoreApi.getGrade().propPenalty).toBe(0);
  });
});
