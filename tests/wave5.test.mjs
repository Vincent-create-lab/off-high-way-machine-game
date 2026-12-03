import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

import { createInputManager } from '../src/core/input.js';
import { computeJoystickKeys } from '../src/mobile/touchControls.js';
import { registerAllDefaultMachines } from '../src/machines/index.js';
import { listMachines } from '../src/registries/machineRegistry.js';
import { QUALITY_TIERS, detectDefaultTier, createQualityManager } from '../src/core/quality.js';
import { renderApi } from '../src/render/pipeline.js';
import { cityApi } from '../src/city/index.js';
import { physApi } from '../src/phys/physics.js';
import { envApi } from '../src/world/env.js';
import { PALETTE, createMaterials } from '../src/geo/palette.js';

describe('v2.0 Wave 5: Mobile Controls, 3-Tier Quality & PWA Packaging', () => {
  beforeEach(() => {
    if (!globalThis.window) globalThis.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 };
    if (!globalThis.EM) globalThis.EM = {};
    globalThis.EM.look = { PALETTE };
    globalThis.window.EM = globalThis.EM;
  });

  it('InputManager merges physical & virtual keys and clears virtual keys on busy/blur', () => {
    let busy = false;
    const im = createInputManager({ isBusy: () => busy });

    im.setVirtualKey('KeyW', true);
    expect(im.keys.KeyW).toBe(true);

    im.setVirtualKeys({ KeyA: true, Space: true });
    expect(im.keys.KeyA).toBe(true);
    expect(im.keys.Space).toBe(true);

    // Physical KeyW released does not cancel virtual KeyW while held
    im.onKeyUp({ code: 'KeyW' });
    expect(im.keys.KeyW).toBe(true);

    im.clearVirtualKeys();
    expect(im.keys.KeyW).toBe(false);
    expect(im.keys.KeyA).toBe(false);
    expect(im.keys.Space).toBe(false);

    // Busy blocks new virtual keys and clears existing
    im.setVirtualKey('KeyW', true);
    busy = true;
    expect(im.setVirtualKey('Space', true)).toBe(false);
    expect(im.keys.KeyW).toBe(false);
    expect(im.keys.Space).toBe(false);

    busy = false;
    im.setVirtualKey('KeyD', true);
    im.onBlur();
    expect(im.keys.KeyD).toBe(false);
  });

  it('computeJoystickKeys applies 0.22 deadzone and maps all 4 directions cleanly', () => {
    expect(computeJoystickKeys(0.1, -0.15)).toEqual({ KeyW: false, KeyS: false, KeyA: false, KeyD: false });
    expect(computeJoystickKeys(0, -0.9)).toEqual({ KeyW: true, KeyS: false, KeyA: false, KeyD: false });
    expect(computeJoystickKeys(0, 0.85)).toEqual({ KeyW: false, KeyS: true, KeyA: false, KeyD: false });
    expect(computeJoystickKeys(-0.7, 0)).toEqual({ KeyW: false, KeyS: false, KeyA: true, KeyD: false });
    expect(computeJoystickKeys(0.7, 0)).toEqual({ KeyW: false, KeyS: false, KeyA: false, KeyD: true });
    expect(computeJoystickKeys(0.7, -0.7)).toEqual({ KeyW: true, KeyS: false, KeyA: false, KeyD: true });
  });

  it('all 6 machines declare valid 3-4 action controlSchema entries', () => {
    registerAllDefaultMachines();
    const list = listMachines();
    const ids = list.map((m) => m.id);
    expect(ids).toEqual(expect.arrayContaining(['exc', 'loa', 'drl', 'gar', 'rol', 'crn']));
    for (const id of ['exc', 'loa', 'drl', 'gar', 'rol', 'crn']) {
      const m = list.find((x) => x.id === id);
      expect(Array.isArray(m.controlSchema)).toBe(true);
      expect(m.controlSchema.length).toBeGreaterThanOrEqual(3);
      expect(m.controlSchema.length).toBeLessThanOrEqual(4);
      for (const act of m.controlSchema) {
        expect(typeof act.id).toBe('string');
        expect(typeof act.label).toBe('string');
        expect(act.key || act.action).toBeTruthy();
      }
    }
  });

  it('detectDefaultTier & QUALITY_TIERS match desktop, mobile balanced, low-spec, and override rules', () => {
    expect(QUALITY_TIERS.high).toMatchObject({ dprCap: 2.0, shadowSize: 2048, postOutline: true, maxVehicles: 18, maxParticles: 220 });
    expect(QUALITY_TIERS.balanced).toMatchObject({ dprCap: 1.5, shadowSize: 1024, postOutline: true, postScale: 0.5, maxVehicles: 12, maxParticles: 120 });
    expect(QUALITY_TIERS.low).toMatchObject({ dprCap: 1.25, shadowSize: 512, postOutline: false, maxVehicles: 8, maxParticles: 60 });

    expect(detectDefaultTier({ width: 1280, height: 720, coarsePointer: false, query: null, stored: null })).toBe('high');
    expect(detectDefaultTier({ width: 844, height: 390, coarsePointer: true, deviceMemory: 8, hardwareConcurrency: 8, query: null, stored: null })).toBe('balanced');
    expect(detectDefaultTier({ width: 390, height: 844, coarsePointer: true, deviceMemory: 2, hardwareConcurrency: 4, query: null, stored: null })).toBe('low');
    expect(detectDefaultTier({ width: 1280, height: 720, query: 'low', stored: 'high' })).toBe('low');
    expect(detectDefaultTier({ width: 844, height: 390, query: null, stored: 'high' })).toBe('high');
  });

  it('qualityManager coordinates renderApi, cityApi, physApi, and envApi across all 3 tiers', () => {
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight(PALETTE.UI_TEXT, 2.35);
    scene.add(sun);
    scene.add(new THREE.HemisphereLight(PALETTE.SKY_TOP, PALETTE.DIRT_DRY, 1.15));
    const mockRenderer = {
      info: { render: { calls: 200, triangles: 100000 }, memory: { geometries: 50, textures: 5 } },
      getPixelRatio: () => 2,
      setPixelRatio: () => {},
      setSize: () => {},
      setRenderTarget: () => {},
      clear: () => {},
      render: () => {},
      compile: () => {}
    };
    const cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 600);
    globalThis.EM.scene = scene;
    globalThis.EM.camera = cam;
    globalThis.EM.renderer = mockRenderer;
    globalThis.EM.sun = sun;
    globalThis.EM.render = renderApi;
    globalThis.EM.city = cityApi;
    globalThis.EM.phys = physApi;
    globalThis.EM.env = envApi;

    cityApi.init(THREE, scene);
    envApi.init(THREE, scene);
    physApi.initFX(THREE, scene);
    renderApi.init(THREE, scene, mockRenderer);

    const qm = createQualityManager({ getEM: () => globalThis.EM });
    qm.setTier('high');
    expect(cityApi.getStats().cars).toBe(18);
    expect(physApi.getMaxParticles()).toBe(220);
    expect(renderApi.getStats().shadowSize).toBe(2048);
    expect(renderApi.getStats().outlineMode).toBe('full');

    qm.setTier('balanced');
    expect(cityApi.getStats().cars).toBe(12);
    expect(physApi.getMaxParticles()).toBe(120);
    expect(renderApi.getStats().shadowSize).toBe(1024);
    expect(renderApi.getStats().outlineMode).toBe('half');
    expect(scene.getObjectByName('ENV_BIRDS')?.visible).toBe(false);

    qm.setTier('low');
    expect(cityApi.getStats().cars).toBe(8);
    expect(physApi.getMaxParticles()).toBe(60);
    expect(renderApi.getStats().shadowSize).toBe(512);
    expect(renderApi.getStats().outlineMode).toBe('off');
    expect(scene.getObjectByName('ENV_HILLS')?.visible).toBe(false);

    // Restore clean high state
    qm.setTier('high');
    expect(scene.getObjectByName('ENV_HILLS')?.visible).toBe(true);
    createMaterials(THREE);
  });

  it('procedural PWA icons exist as valid PNG files', () => {
    const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    for (const f of ['public/icon-192.png', 'public/icon-512.png', 'public/apple-touch-icon.png']) {
      const full = path.resolve(process.cwd(), f);
      expect(fs.existsSync(full)).toBe(true);
      const head = fs.readFileSync(full).subarray(0, 8);
      expect(head.equals(pngSig)).toBe(true);
    }
  });
});
