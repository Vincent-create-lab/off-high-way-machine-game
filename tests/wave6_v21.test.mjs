import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

import { PALETTE, createMaterials } from '../src/geo/palette.js';
import { registerAllDefaultMachines } from '../src/machines/index.js';
import { listMachines, getMachine } from '../src/registries/machineRegistry.js';
import { registerSupermarketProject, SUPERMARKET_OBSTACLES, SUPERMARKET_ZONES, SUPERMARKET_JOURNEYS } from '../src/projects/supermarket/index.js';
import { createCore } from '../src/core/index.js';
import { GAME_DATA, registerDefaultEdu } from '../src/ui/data.js';
import { registerDefaultLabs, labsApi } from '../src/ui/labs.js';
import { evalKidLab } from '../src/ui/kidLabs.js';
import { worldApi } from '../src/world/terrain.js';
import { physApi } from '../src/phys/physics.js';
import { detectDeviceLayout } from '../src/mobile/touchControls.js';

describe('v2.1: Concrete Mixer (mix), Sand Dump Truck (dmp), Sand Yard & Tablet Support', () => {
  beforeEach(() => {
    if (!globalThis.window) globalThis.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 };
    if (!globalThis.EM) globalThis.EM = { machines: {} };
    globalThis.EM.look = { PALETTE };
    globalThis.window.EM = globalThis.EM;
    registerDefaultEdu();
    registerDefaultLabs();
    registerSupermarketProject();
    registerAllDefaultMachines();
  });

  it('registers all 8 machines including mix and dmp with 4-button controlSchema & <=35 draw calls', () => {
    const ids = listMachines().map((m) => m.id);
    expect(ids).toEqual(['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp']);

    const mats = createMaterials(THREE);
    for (const id of ['mix', 'dmp']) {
      const plugin = getMachine(id);
      expect(plugin.controlSchema).toHaveLength(4);
      const rig = plugin.buildStudioRig(THREE, mats);
      expect(rig.root).toBeTruthy();
      expect(rig.boomPivot).toBeTruthy();
      expect(rig.stickPivot).toBeTruthy();
      expect(rig.bucketPivot).toBeTruthy();

      let boxCount = 0;
      let calls = 0;
      let prefixed = 0;
      const pre = id.toUpperCase() + '_';
      rig.root.traverse((o) => {
        if (o.name?.startsWith(pre)) prefixed++;
        if (o.isMesh && o.geometry) {
          calls++;
          if (o.geometry.type === 'BoxGeometry') boxCount++;
        }
      });
      expect(boxCount).toBe(0);
      expect(prefixed).toBeGreaterThanOrEqual(14);
      expect(calls).toBeLessThanOrEqual(35);
    }
  });

  it('mix spins & pours concrete and dmp lifts bed & deposits sand', () => {
    const core = createCore({ getEM: () => globalThis.EM, getData: () => GAME_DATA });
    globalThis.EM.core = core;
    globalThis.EM.world = worldApi;
    globalThis.EM.phys = physApi;
    physApi.syncMachinesFromRegistry();

    const mats = createMaterials(THREE);
    const mixCtrl = getMachine('mix').createController();
    const dmpCtrl = getMachine('dmp').createController();
    mixCtrl.create(THREE, mats);
    dmpCtrl.create(THREE, mats);

    mixCtrl.toggleControl('PLAYER');
    const a0 = mixCtrl.getDebug().drumAngle;
    const load0 = mixCtrl.getState().loadM3;
    mixCtrl.update(0.2, { Space: true });
    expect(mixCtrl.getDebug().drumAngle).toBeLessThan(a0);
    expect(mixCtrl.getState().loadM3).toBeLessThan(load0);

    dmpCtrl.toggleControl('PLAYER');
    const bed0 = dmpCtrl.getDebug().bedAngle;
    dmpCtrl.update(0.4, { KeyR: true });
    expect(dmpCtrl.getDebug().bedAngle).toBeGreaterThan(bed0);
    const sLoad0 = dmpCtrl.getState().loadM3;
    dmpCtrl.update(0.4, { Space: true });
    expect(dmpCtrl.getState().loadM3).toBeLessThan(sLoad0);
  });

  it('supermarket project includes sand_yard obstacle and 8-machine collision-free phase waypoints', () => {
    const sandYard = SUPERMARKET_OBSTACLES.find((o) => o.id === 'sand_yard');
    expect(sandYard).toBeTruthy();
    expect(SUPERMARKET_ZONES.mix).toBeTruthy();
    expect(SUPERMARKET_ZONES.dmp).toBeTruthy();
    expect(SUPERMARKET_JOURNEYS).toHaveLength(8);

    const interiorObs = SUPERMARKET_OBSTACLES.filter((o) => o.kind !== 'fence');
    for (let pi = 0; pi < SUPERMARKET_JOURNEYS.length; pi++) {
      const ph = SUPERMARKET_JOURNEYS[pi];
      for (const id of ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp']) {
        expect(ph[id], `phase ${pi} missing ${id}`).toBeTruthy();
        const [wx, wz] = ph[id].wp;
        for (const ob of interiorObs) {
          const hit = Math.abs(wx - ob.cx) < ob.hx + 0.5 && Math.abs(wz - ob.cz) < ob.hz + 0.5;
          expect(hit, `phase ${pi} ${id} wp [${wx},${wz}] hits ${ob.id}`).toBe(false);
        }
      }
    }
  });

  it('registers 8 labs including mixDrum and dmpTip with valid kid evaluations', () => {
    expect(labsApi.listLabs()).toEqual(expect.arrayContaining(['mixDrum', 'dmpTip']));
    const mixSafe = evalKidLab('mix', 8);
    const mixDanger = evalKidLab('mix', 50);
    expect(mixSafe.tier).toBe('safe');
    expect(mixDanger.tier).toBe('danger');

    const dmpSafe = evalKidLab('dmp', 24);
    const dmpDanger = evalKidLab('dmp', 52);
    expect(dmpSafe.tier).toBe('safe');
    expect(dmpDanger.tier).toBe('danger');
  });

  it('detectDeviceLayout distinguishes phone, tablet (iPad portrait/landscape), and desktop accurately', () => {
    expect(detectDeviceLayout({ width: 1280, height: 720, coarsePointer: false, maxTouchPoints: 0, userAgent: 'Mozilla/5.0' })).toMatchObject({
      mobileUi: false,
      tabletUi: false,
      deviceClass: 'desktop'
    });
    expect(detectDeviceLayout({ width: 1024, height: 768, coarsePointer: true, maxTouchPoints: 5, userAgent: 'iPad' })).toMatchObject({
      mobileUi: false,
      tabletUi: true,
      deviceClass: 'tablet',
      landscape: true
    });
    expect(detectDeviceLayout({ width: 768, height: 1024, coarsePointer: true, maxTouchPoints: 5, userAgent: 'iPad' })).toMatchObject({
      mobileUi: false,
      tabletUi: true,
      deviceClass: 'tablet',
      landscape: false
    });
    expect(detectDeviceLayout({ width: 844, height: 390, coarsePointer: true, maxTouchPoints: 5, userAgent: 'iPhone' })).toMatchObject({
      mobileUi: true,
      tabletUi: false,
      deviceClass: 'phone',
      landscape: true
    });
  });

  it('includes GitHub Pages auto-deploy workflow targeting dist/', () => {
    const wf = path.resolve(process.cwd(), '.github/workflows/deploy-pages.yml');
    expect(fs.existsSync(wf)).toBe(true);
    const txt = fs.readFileSync(wf, 'utf8');
    expect(txt).toContain('npm run build');
    expect(txt).toContain('path: dist');
    expect(txt).toContain('actions/deploy-pages');
  });
});
