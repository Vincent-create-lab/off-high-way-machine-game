import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';

function installDomStub() {
  const noop = () => {};
  const ctx2d = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 20 }) : noop) });
  const mkEl = (tag = 'div') => {
    const el = {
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
    };
    return el;
  };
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

const { createMaterials } = await import('../src/geo/palette.js');
const { registerAllDefaultMachines } = await import('../src/machines/index.js');
const { listMachines, getMachine } = await import('../src/registries/machineRegistry.js');
const { physApi } = await import('../src/phys/physics.js');
const { studioDrawer } = await import('../src/studio/studioDrawer.js');

registerAllDefaultMachines();

describe('v2.0 Wave 1: Six-Machine Remodel, #1 & #5 Closure, 3D Studio Drawer', () => {
  it('all 6 machines pass geometry budget, pivot chain, >=3 cylinders, and transparent glass', () => {
    const mats = createMaterials(THREE);
    const ids = ['exc', 'loa', 'drl', 'gar', 'rol', 'crn'];
    expect(listMachines().map((m) => m.id)).toEqual(expect.arrayContaining(ids));

    for (const id of ids) {
      const plugin = getMachine(id);
      expect(typeof plugin.buildStudioRig).toBe('function');
      const rig = plugin.buildStudioRig(THREE, mats);
      expect(rig?.root).toBeTruthy();

      const pre = `${id.toUpperCase()}_`;
      let nodes = 0;
      let calls = 0;
      let tris = 0;
      let boxParts = 0;
      let cylCount = 0;
      const glassMeshes = [];

      rig.root.traverse((o) => {
        const nm = o.name || '';
        if (nm.startsWith(pre)) nodes++;
        if (nm.startsWith(`${pre}CYL_`)) cylCount++;
        if (o.isMesh && o.geometry) {
          calls++;
          if (o.geometry.type === 'BoxGeometry') boxParts++;
          const idxCount = o.geometry.index ? o.geometry.index.count : (o.geometry.attributes.position?.count || 0);
          tris += (idxCount / 3) * (o.isInstancedMesh ? o.count : 1);
          if (nm.endsWith('_GLASS')) glassMeshes.push(o);
        }
      });

      expect(nodes, `${id} nodes`).toBeGreaterThanOrEqual(14);
      expect(boxParts, `${id} BoxGeometry`).toBe(0);
      expect(calls, `${id} draw calls`).toBeLessThanOrEqual(35);
      expect(tris, `${id} tris`).toBeLessThanOrEqual(45000);
      expect(cylCount, `${id} cylinders`).toBeGreaterThanOrEqual(3);
      expect(glassMeshes.length, `${id} glass meshes`).toBeGreaterThanOrEqual(1);
      for (const gm of glassMeshes) {
        expect(gm.material.transparent, `${id} ${gm.name} transparent`).toBe(true);
      }

      // Articulated chain turret -> BOOM_PIVOT -> STICK_PIVOT -> BUCKET_PIVOT
      const boom = rig.root.getObjectByName(`${pre}BOOM_PIVOT`);
      const stick = boom?.getObjectByName(`${pre}STICK_PIVOT`);
      const bucket = stick?.getObjectByName(`${pre}BUCKET_PIVOT`);
      expect(boom, `${id} BOOM_PIVOT`).toBeTruthy();
      expect(stick, `${id} STICK_PIVOT`).toBeTruthy();
      expect(bucket, `${id} BUCKET_PIVOT`).toBeTruthy();
    }
  });

  it('#1: gar has hollow cab glass+interior and crn has BOTH lower & upper transparent cabs', () => {
    const mats = createMaterials(THREE);
    const garRig = getMachine('gar').buildStudioRig(THREE, mats);
    expect(garRig.root.getObjectByName('GAR_CAB_GLASS')).toBeTruthy();
    expect(garRig.root.getObjectByName('GAR_CAB_INTERIOR')).toBeTruthy();
    expect(garRig.root.getObjectByName('GAR_CAB_GLASS').material.transparent).toBe(true);

    const crnRig = getMachine('crn').buildStudioRig(THREE, mats);
    const lowGlass = crnRig.root.getObjectByName('CRN_CAB_GLASS');
    const upGlass = crnRig.root.getObjectByName('CRN_UCAB_GLASS');
    expect(lowGlass).toBeTruthy();
    expect(upGlass).toBeTruthy();
    expect(crnRig.root.getObjectByName('CRN_CAB_INTERIOR')).toBeTruthy();
    expect(crnRig.root.getObjectByName('CRN_UCAB_INTERIOR')).toBeTruthy();
    expect(lowGlass.material.transparent).toBe(true);
    expect(upGlass.material.transparent).toBe(true);
  });

  it('#5: crn outriggers translate rigidly (scale.x===1) and expand phys HULLS.crn.hx dynamically', () => {
    const mats = createMaterials(THREE);
    const crn = getMachine('crn').createController();
    window.EM.phys = physApi;
    crn.create(THREE, mats);

    crn.setOutriggers(0);
    crn.update(0.016, {});
    const hxStowed = physApi.getHulls().crn.hx;
    expect(hxStowed).toBeLessThanOrEqual(1.5);

    crn.setOutriggers(1);
    crn.update(0.016, {});
    const hxDeployed = physApi.getHulls().crn.hx;
    expect(hxDeployed).toBeGreaterThanOrEqual(2.5);

    const rig = crn.getRig();
    const m = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    for (const im of [rig.outBeams, rig.outJacks]) {
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m);
        m.decompose(pos, quat, scl);
        expect(scl.x).toBeCloseTo(1, 5);
        expect(scl.y).toBeCloseTo(1, 5);
        expect(scl.z).toBeCloseTo(1, 5);
      }
    }
  });

  it('in-app 3D Studio Drawer replaces all window.open(machines/) calls and exposes drawer API', () => {
    const srcDir = path.join(process.cwd(), 'src');
    const hits = [];
    const walk = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(js|mjs)$/.test(e.name)) {
          const txt = fs.readFileSync(p, 'utf8');
          if (/window\.open\(\s*[`'"]machines\//.test(txt)) hits.push(p);
        }
      }
    };
    walk(srcDir);
    expect(hits).toEqual([]);
    expect(typeof studioDrawer.open).toBe('function');
    expect(typeof studioDrawer.close).toBe('function');
    expect(typeof studioDrawer.setExplode).toBe('function');
    expect(typeof studioDrawer.isOpen).toBe('function');
    expect(typeof studioDrawer.getStats).toBe('function');
  });
});
