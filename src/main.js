import * as THREE from 'three';
import { PALETTE, SANDBOX_CFG, applyHudSkin, createMaterials, createMachineMaterials } from './geo/palette.js';
import { listMachines, getMachine, listMachineIds, onMachineRegistered } from './registries/machineRegistry.js';
import { registerSupermarketProject, SUPERMARKET_ZONES } from './projects/supermarket/index.js';
import { registerAllDefaultMachines } from './machines/index.js';
import { GAME_DATA, registerDefaultEdu } from './ui/data.js';
import {
  getAgeMode,
  setAgeMode,
  listStickers,
  unlockSticker,
  hasSticker,
  getStickerCount,
  getCards,
  exportStickers,
  importStickers
} from './registries/eduRegistry.js';
import { createCore } from './core/index.js';
import { worldApi } from './world/terrain.js';
import { propsApi, handlePropKey } from './world/props.js';
import { destructiblesApi } from './world/destructibles.js';
import { envApi } from './world/env.js';
import { cityApi } from './city/index.js';
import { physApi } from './phys/physics.js';
import { detailApi } from './machines/detail.js';
import { labsApi, registerDefaultLabs } from './ui/labs.js';
import { aiApi, initAiEvents } from './ai/scheduler.js';
import { workflowApi } from './ai/workflow.js';
import { routesApi } from './ai/routes.js';
import { renderApi, handleRenderKey } from './render/pipeline.js';
import { inspectApi, refreshCabMask, handleInspectKey, clearInspectKeys } from './render/inspect.js';
import { scoreApi, initScoreSync } from './ui/score.js';
import { polishApi, initPolishBindings } from './ui/polish.js';
import { uiApi, initUiEvents } from './ui/hud.js';
import { startScreenApi } from './ui/startScreen.js';
import { studioDrawer } from './studio/studioDrawer.js';
import { touchControlsApi } from './mobile/touchControls.js';
import { qualityApi } from './core/quality.js';

const EM = (window.EM = window.EM || { machines: {} });
EM.look = { PALETTE, SANDBOX_CFG, applyHudSkin, createMaterials };

registerDefaultEdu();
registerDefaultLabs();
registerSupermarketProject();
registerAllDefaultMachines();

const core = createCore({ getEM: () => EM, getData: () => GAME_DATA });
EM.core = {
  state: core.state,
  on: core.on,
  off: core.off,
  emit: core.emit,
  setMode: core.setMode,
  loadData: core.loadData,
  saveSlot: core.save.saveSlot,
  loadSlot: core.save.loadSlot,
  listSlots: core.save.listSlots,
  loadLatestSave: core.save.loadLatestSave,
  stepHeat: core.stepHeat
};
EM.toast = core.showToast;
EM.audio = core.audio;
EM.world = worldApi;
EM.props = propsApi;
EM.destructibles = destructiblesApi;
EM.env = envApi;
EM.city = cityApi;
EM.phys = physApi;
EM.detail = detailApi;
EM.labs = labsApi;
EM.ai = aiApi;
EM.workflow = workflowApi;
EM.routes = routesApi;
EM.render = renderApi;
EM.inspect = inspectApi;
EM.score = scoreApi;
EM.polish = polishApi;
EM.ui = uiApi;
EM.startScreen = startScreenApi;
EM.studio = studioDrawer;
EM.quality = qualityApi;
EM.edu = {
  getAgeMode,
  setAgeMode,
  listStickers,
  unlockSticker,
  hasSticker,
  getStickerCount,
  getCards,
  exportStickers,
  importStickers
};

for (const plugin of listMachines()) {
  EM.machines[plugin.id] = plugin.instance || plugin.createController();
}
onMachineRegistered((plugin) => {
  EM.machines[plugin.id] = plugin.instance || plugin.createController();
});
physApi.syncMachinesFromRegistry();

const CAM_DEF = { yaw: 0.46, pitch: 0.70, dist: 116.0, panX: -3, panZ: -15 };
const OP_CAM_PRESETS = {
  exc: { dist: 19, pitch: 0.56 },
  loa: { dist: 19, pitch: 0.54 },
  gar: { dist: 21, pitch: 0.54 },
  rol: { dist: 19, pitch: 0.54 },
  mix: { dist: 22, pitch: 0.54 },
  dmp: { dist: 22, pitch: 0.54 },
  drl: { dist: 26, pitch: 0.52 },
  crn: { dist: 28, pitch: 0.52 }
};
const camCtrl = Object.assign({}, CAM_DEF);
let savedSandboxCam = null;
let camUserOrbitCool = 0;
let camDragMode = (typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)')?.matches || navigator?.maxTouchPoints > 0)) ? 'pan' : 'orbit';
let btPinching = false;
let btSel = 'exc';
let btCtrl = null;

function normCamYaw(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function btPanCam(dx, dz) {
  if (core.state.mode === 'Operating') return Object.assign({}, camCtrl);
  const cy = Math.cos(camCtrl.yaw);
  const sy = Math.sin(camCtrl.yaw);
  camCtrl.panX = Math.max(-80, Math.min(80, camCtrl.panX + dx * cy + dz * sy));
  camCtrl.panZ = Math.max(-80, Math.min(80, camCtrl.panZ - dx * sy + dz * cy));
  return Object.assign({}, camCtrl);
}

function btOrbitCam(dyaw, dpitch) {
  camCtrl.yaw += dyaw;
  camCtrl.pitch = Math.max(0.20, Math.min(1.32, camCtrl.pitch + dpitch));
  if (core.state.mode === 'Operating') camUserOrbitCool = 4.0;
  return Object.assign({}, camCtrl);
}

function btZoomCam(k) {
  const minD = core.state.mode === 'Operating' ? 10 : 8;
  const maxD = core.state.mode === 'Operating' ? 46 : 280;
  camCtrl.dist = Math.min(maxD, Math.max(minD, camCtrl.dist * k));
  return camCtrl.dist;
}

function btResetCam() {
  Object.assign(camCtrl, CAM_DEF);
  return Object.assign({}, camCtrl);
}

function btFocusMachine(id, dist) {
  const targetId = getMachine(id) ? id : btSel;
  const m = EM.machines[targetId];
  const selPos = (EM.machines[btSel] || EM.machines.exc)?.getRig?.()?.root?.position;
  const p = m?.getRig?.()?.root?.position;
  btSel = targetId;
  EM.selectedId = targetId;
  if (core.state.mode !== 'Operating') {
    if (p) {
      camCtrl.panX = 0;
      camCtrl.panZ = 0;
    }
    camCtrl.dist = Math.min(90, Math.max(16, dist || 38));
    camCtrl.pitch = 0.62;
  } else if (selPos && p) {
    camCtrl.panX = 0;
    camCtrl.panZ = 0;
  }
  EM.ui?.syncUi?.(true);
  return Object.assign({}, camCtrl);
}

function btSetDragMode(mode) {
  camDragMode = mode === 'pan' ? 'pan' : 'orbit';
  EM.mobile?.sync?.();
  return camDragMode;
}

EM.cameraCtrl = {
  pan: btPanCam,
  orbit: btOrbitCam,
  zoom: btZoomCam,
  reset: btResetCam,
  focusMachine: btFocusMachine,
  setDragMode: btSetDragMode,
  getDragMode: () => camDragMode,
  getState: () => Object.assign({}, camCtrl, { dragMode: camDragMode })
};

function showError(msg) {
  console.error(msg);
  const el = document.getElementById('err-banner');
  if (el) {
    el.textContent = String(msg);
    el.style.display = 'block';
  }
}

const inputMgr = core.createInputManager({
  isBusy: () => EM.ui?.isBusy?.(),
  onSelectDigit: (id) => btTakeover(id),
  onEscape: () => {
    const anyPlayer = listMachineIds().some((id) => EM.machines[id]?.getState?.()?.ctrlMode === 'PLAYER');
    if (btCtrl || anyPlayer) {
      btRelease();
      return true;
    }
    return false;
  },
  onHome: () => {
    btResetCam();
    core.showToast('视角已归位');
  },
  onHorn: () => {
    EM.audio?.playSfx?.('horn');
    core.showToast('嘀嘀！安全警示鸣笛');
  },
  onAudioKey: (e) => {
    core.handleAudioKey(e);
    if (!EM.ui?.isBusy?.()) {
      handlePropKey(e);
      handleRenderKey(e);
    }
    handleInspectKey(e);
  }
});

function btSelect(id) {
  const m = getMachine(id);
  if (!m) return btSel;
  btSel = id;
  EM.selectedId = id;
  inputMgr.clearKeys();
  clearInspectKeys();
  refreshCabMask(id);
  EM.detail?.setQualityTier?.(EM.quality?.getTier?.() || 'high');
  EM.ui?.hideQuickMenu?.();
  if (core.state.mode !== 'Operating' && EM.mobile?.isTouchPadOn?.()) {
    camCtrl.panX = 0;
    camCtrl.panZ = 0;
    camCtrl.dist = Math.min(camCtrl.dist, 56);
  }
  EM.ui?.syncUi?.(true);
  EM.mobile?.sync?.();
  return btSel;
}

function btTakeover(id) {
  if (startScreenApi.isOpen()) startScreenApi.enter({ silent: true });
  const target = getMachine(id) ? id : btSel;
  const wasOperating = core.state.mode === 'Operating';
  if (!wasOperating) {
    savedSandboxCam = { yaw: camCtrl.yaw, pitch: camCtrl.pitch, dist: camCtrl.dist, panX: camCtrl.panX, panZ: camCtrl.panZ };
  }
  for (const k of listMachineIds()) {
    EM.machines[k]?.toggleControl?.(k === target ? 'PLAYER' : 'AI');
  }
  btSel = target;
  btCtrl = target;
  EM.selectedId = target;
  EM.activeCtrl = target;
  inputMgr.clearKeys();
  clearInspectKeys();
  refreshCabMask(target);
  EM.detail?.setQualityTier?.(EM.quality?.getTier?.() || 'high');
  core.setMode('Operating');
  const preset = OP_CAM_PRESETS[target] || { dist: 20, pitch: 0.55 };
  const rigRoot = EM.machines[target]?.getRig?.()?.root;
  camCtrl.panX = 0;
  camCtrl.panZ = 0;
  camCtrl.dist = preset.dist;
  camCtrl.pitch = preset.pitch;
  if (rigRoot) camCtrl.yaw = rigRoot.rotation.y + 0.16;
  camUserOrbitCool = 0;
  routesApi.startForMachine(target);
  EM.ui?.hideQuickMenu?.();
  EM.ui?.syncUi?.(true);
  EM.mobile?.sync?.(true);
  const zh = getMachine(target)?.meta?.zh || target;
  core.showToast(`你已接管${zh} · 沿着地面发光路线作业`);
  return target;
}

function btRelease() {
  for (const k of listMachineIds()) {
    EM.machines[k]?.toggleControl?.('AI');
  }
  btCtrl = null;
  EM.activeCtrl = null;
  inputMgr.clearKeys();
  clearInspectKeys();
  refreshCabMask(btSel);
  routesApi.clear();
  core.setMode('Sandbox');
  if (savedSandboxCam) {
    Object.assign(camCtrl, savedSandboxCam);
    savedSandboxCam = null;
  }
  EM.ui?.hideQuickMenu?.();
  EM.ui?.syncUi?.(true);
  EM.mobile?.sync?.();
  core.showToast('已交回 AI 自主作业');
}

EM.selectedId = 'exc';
EM.activeCtrl = null;
EM.selectMachine = btSelect;
EM.takeoverMachine = btTakeover;
EM.releaseControl = btRelease;
EM.input = inputMgr;
EM.mobile = touchControlsApi;

function setupScene() {
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('stage'), antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.SKY_LOW);
  scene.fog = new THREE.Fog(PALETTE.SKY_LOW, SANDBOX_CFG.fogNear, SANDBOX_CFG.fogFar);

  const camera = new THREE.PerspectiveCamera(SANDBOX_CFG.fov, window.innerWidth / window.innerHeight, 0.5, 600);
  camera.position.set(16, 18, 20);
  camera.lookAt(0, 1.4, 0);

  // 主场景严格 2 光源：1 平行光 + 1 半球光
  const sun = new THREE.DirectionalLight(PALETTE.UI_TEXT, SANDBOX_CFG.sunInt);
  sun.position.set(-28, 44, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -56, right: 56, top: 56, bottom: -56 });
  const hemi = new THREE.HemisphereLight(PALETTE.SKY_TOP, PALETTE.DIRT_DRY, SANDBOX_CFG.hemiInt);
  scene.add(sun, sun.target, hemi);

  const mats = createMaterials(THREE);
  const gradMap = mats.grad || mats.body?.gradientMap || null;

  worldApi.init(THREE, scene, gradMap);
  for (const plugin of listMachines()) {
    const machMats = createMachineMaterials(THREE, plugin.id, mats);
    const obj = plugin.buildModel(THREE, machMats);
    if (obj) {
      const z = SUPERMARKET_ZONES[plugin.id];
      if (z) obj.position.set(z.hx, worldApi.sampleHeight(z.hx, z.hz), z.hz);
      scene.add(obj);
    }
  }
  propsApi.init(THREE, scene);
  cityApi.init(THREE, scene);
  envApi.init(THREE, scene);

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

  physApi.initFX(THREE, scene);
  detailApi.init(THREE);
  aiApi.mountSprites(THREE, scene);
  routesApi.init(THREE, scene);
  renderApi.init(THREE, scene, renderer);
  inspectApi.initCab3D(THREE, scene);

  return { renderer, scene, camera, sun };
}

function btBindPick(renderer, camera, scene) {
  const ray = new THREE.Raycaster();
  const ndc = { x: 0, y: 0 };
  let downX = 0, downY = 0, lastX = 0, lastY = 0, dragBtn = -1;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.7, 30),
    new THREE.MeshBasicMaterial({ color: PALETTE.YELLOW_LT, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  scene.add(ring);

  const tip = document.getElementById('hud-hover') || document.createElement('div');
  tip.id = 'hud-hover';
  tip.style.cssText = 'position:fixed;z-index:46;display:none;padding:4px 8px;background:var(--ui-ink-65);border:1px solid var(--yellow-lt);color:var(--ui-text);font-size:12px;pointer-events:none;white-space:nowrap';
  if (!tip.parentNode) document.body.appendChild(tip);

  const FAC_META = {
    SITE_TOWER: { kind: 'tower', hover: '塔吊预警灯 · 点击切换', msg: (s) => (s.tower ? '塔吊预警灯已开启' : '塔吊预警灯已关闭') },
    SITE_GATE: { kind: 'gate', hover: '西道闸 · 点击抬杆', msg: (s) => (s.gate ? '西侧工地道闸已抬杆放行' : '西侧工地道闸已落杆闭合') },
    SITE_GATE_EAST: { kind: 'gateEast', hover: '东材料道闸 · 点击抬杆', msg: (s) => (s.gateEast ? '东材料道闸已抬杆放行' : '东材料道闸已落杆闭合') },
    SITE_WASH: { kind: 'wash', hover: '洗车槽 · 点击喷雾', msg: (s) => (s.wash ? '洗车槽高压喷雾已开启' : '洗车槽喷雾已停止') }
  };
  let hov = '';
  let hovT = 0;

  const setRay = (cx, cy) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.x = ((cx - r.left) / r.width) * 2 - 1;
    ndc.y = -((cy - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ndc, camera);
  };

  const pickFac = (cx, cy) => {
    setRay(cx, cy);
    const facs = ['SITE_TOWER', 'SITE_GATE', 'SITE_GATE_EAST', 'SITE_WASH'].map((n) => scene.getObjectByName(n)).filter(Boolean);
    const hits = facs.length ? ray.intersectObjects(facs, true) : [];
    if (!hits.length) return null;
    let cur = hits[0].object;
    while (cur && !FAC_META[cur.name]) cur = cur.parent;
    return cur ? { obj: cur, name: cur.name, meta: FAC_META[cur.name] } : null;
  };

  const pickSignal = (cx, cy) => {
    setRay(cx, cy);
    const objs = ['CITY_TL_POLES', 'CITY_TL_BULBS'].map((n) => scene.getObjectByName(n)).filter(Boolean);
    if (!objs.length) return null;
    const hits = ray.intersectObjects(objs, false);
    if (!hits.length) return null;
    return hits[0].point;
  };

  const pickLandmark = (cx, cy) => {
    const lms = cityApi.getLandmarks?.();
    if (!Array.isArray(lms) || !lms.length) return null;
    setRay(cx, cy);
    const targets = ['WORLD_CITY_RING', 'WORLD_TERRAIN'].map((n) => scene.getObjectByName(n)).filter(Boolean);
    const hits = targets.length ? ray.intersectObjects(targets, true) : [];
    if (!hits.length) return null;
    const pt = hits[0].point;
    for (const lm of lms) {
      if (Math.hypot(pt.x - lm.x, pt.z - lm.z) <= (lm.r || 6.5)) return lm;
    }
    return null;
  };

  const pickMach = (cx, cy) => {
    setRay(cx, cy);
    const roots = [];
    const map = new Map();
    for (const id of listMachineIds()) {
      const rt = EM.machines[id]?.getRig?.()?.root;
      if (rt) { roots.push(rt); map.set(rt, id); }
    }
    const hits = ray.intersectObjects(roots, true);
    if (!hits.length) return '';
    let cur = hits[0].object;
    while (cur && !map.has(cur)) cur = cur.parent;
    return cur ? map.get(cur) : '';
  };

  const setHov = (key, cx, cy, facObj, sigPt) => {
    hov = key;
    ring.visible = !!key;
    renderer.domElement.style.cursor = key ? 'pointer' : '';
    if (!key) { tip.style.display = 'none'; return; }
    if (facObj) {
      ring.position.set(facObj.obj.position.x, facObj.obj.position.y + 0.08, facObj.obj.position.z);
      tip.textContent = facObj.meta.hover;
    } else if (sigPt) {
      ring.position.set(sigPt.x, 0.08, sigPt.z);
      tip.textContent = '交通信号灯 · 点击切换相位';
    } else {
      const rt = EM.machines[key].getRig().root;
      const sh = worldApi.sampleHeight(rt.position.x, rt.position.z);
      ring.position.set(rt.position.x, sh + 0.06, rt.position.z);
      const isLead = key === (scoreApi.phaseCfg()?.lead || 'exc');
      const zh = getMachine(key)?.meta?.zh || key;
      tip.textContent = `${zh}${isLead ? ' ★主力' : ''} · 单击菜单 / 双击接管`;
    }
    tip.style.display = 'block';
    tip.style.left = (cx + 16) + 'px';
    tip.style.top = (cy + 18) + 'px';
  };

  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.target !== renderer.domElement) return;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    dragBtn = e.button;
    setHov('', 0, 0);
  });
  renderer.domElement.addEventListener('dblclick', (e) => {
    if (EM.ui?.isBusy?.()) return;
    const id = pickMach(e.clientX, e.clientY);
    if (!id) return;
    EM.ui?.hideQuickMenu?.();
    btSelect(id);
    btTakeover(id);
  });
  window.addEventListener('pointermove', (e) => {
    if (dragBtn < 0 && e.target === renderer.domElement) {
      const now = performance.now();
      if (now - hovT > 80) {
        hovT = now;
        const fac = pickFac(e.clientX, e.clientY);
        const sigPt = !fac ? pickSignal(e.clientX, e.clientY) : null;
        const key = fac ? `fac:${fac.name}` : (sigPt ? 'sig:tl' : pickMach(e.clientX, e.clientY));
        if (key !== hov) setHov(key, e.clientX, e.clientY, fac, sigPt);
        else if (key) { tip.style.left = (e.clientX + 16) + 'px'; tip.style.top = (e.clientY + 18) + 'px'; }
      }
    }
    if (btPinching || dragBtn < 0 || EM.inspect?.isCab?.()) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    const tapTol = e.pointerType === 'touch' ? 12 : 5;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) <= tapTol) return;
    if (e.shiftKey || dragBtn === 1) {
      btPanCam(-dx * 0.06, -dy * 0.06);
    } else if (e.pointerType === 'touch' && core.state.mode !== 'Operating' && camDragMode === 'pan') {
      const panScale = Math.max(0.035, camCtrl.dist * 0.0014);
      btPanCam(-dx * panScale, -dy * panScale);
    } else {
      btOrbitCam(-dx * 0.006, dy * 0.005);
    }
  });
  window.addEventListener('pointerup', () => { dragBtn = -1; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    const tapTol = e.pointerType === 'touch' ? 12 : 5;
    if (btPinching || e.button !== 0 || Math.hypot(e.clientX - downX, e.clientY - downY) > tapTol || EM.ui?.isBusy?.()) return;
    const fac = pickFac(e.clientX, e.clientY);
    if (fac) {
      const st = propsApi.prToggleFacility(fac.meta.kind);
      const msg = fac.meta.msg(st || {});
      core.showToast(msg);
      EM.audio?.speak?.(msg, { priority: 1 });
      EM.ui?.hideQuickMenu?.();
      return;
    }
    const sigPt = pickSignal(e.clientX, e.clientY);
    if (sigPt) {
      const sig = cityApi.toggleSignals?.();
      const zh = (p) => (p === 'green' ? '绿灯' : (p === 'yellow' ? '黄灯' : '红灯'));
      const msg = `🚦 信号灯已切换：南北${zh(sig?.nsPhase)} / 东西${zh(sig?.ewPhase)}`;
      core.showToast(msg, 2600);
      EM.audio?.playClick?.();
      EM.ui?.hideQuickMenu?.();
      return;
    }
    const id = pickMach(e.clientX, e.clientY);
    if (id) {
      btSelect(id);
      EM.ui?.showQuickMenu?.({ type: 'machine', id }, e.clientX, e.clientY);
      return;
    }
    if (core.state.mode === 'Sandbox') {
      const lm = pickLandmark(e.clientX, e.clientY);
      if (lm) {
        core.showToast(`🏙 ${lm.labelZh} · ${lm.descZh}`, 3400);
        EM.audio?.playClick?.();
        EM.ui?.hideQuickMenu?.();
        return;
      }
    }
    const ter = scene.getObjectByName('WORLD_TERRAIN');
    if (ter && core.state.mode === 'Sandbox') {
      setRay(e.clientX, e.clientY);
      const gh = ray.intersectObject(ter, true);
      if (gh.length) {
        EM.ui?.showQuickMenu?.({ type: 'ground', x: gh[0].point.x, z: gh[0].point.z }, e.clientX, e.clientY);
        return;
      }
    }
    EM.ui?.hideQuickMenu?.();
  });
}

function bindEvents(renderer, camera, scene) {
  inputMgr.bind(window);
  const unlockAudio = () => EM.audio?.init?.();
  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
  window.addEventListener('click', unlockAudio, { once: true });
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    core.showToast('图形上下文恢复中，请稍候...');
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    renderApi.scanPairs(scene, renderer);
    core.showToast('画面已恢复');
  });
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  window.addEventListener('wheel', (e) => {
    if (EM.startScreen?.isOpen?.()) return;
    btZoomCam(1 + e.deltaY * 0.001);
  }, { passive: true });

  const activePointers = new Map();
  let pinchDist0 = 0;
  let pinchCam0 = camCtrl.dist;
  let pinchAng0 = 0;
  let pinchYaw0 = camCtrl.yaw;
  const pinchSpan = () => {
    const p = [...activePointers.values()];
    return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  };
  const pinchAng = () => {
    const p = [...activePointers.values()];
    return Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x);
  };
  const onPinchDown = (e) => {
    if (e.target !== renderer.domElement || activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      btPinching = true;
      pinchDist0 = pinchSpan();
      pinchCam0 = camCtrl.dist;
      pinchAng0 = pinchAng();
      pinchYaw0 = camCtrl.yaw;
    }
  };
  const onPinchMove = (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2 && pinchDist0 > 4) {
      const cur = pinchSpan();
      const minD = core.state.mode === 'Operating' ? 10 : 12;
      const maxD = core.state.mode === 'Operating' ? 46 : 280;
      if (cur > 4) camCtrl.dist = Math.max(minD, Math.min(maxD, pinchCam0 * (pinchDist0 / cur)));
      const dAng = normCamYaw(pinchAng() - pinchAng0);
      camCtrl.yaw = pinchYaw0 + dAng * 0.85;
      if (core.state.mode === 'Operating') camUserOrbitCool = 4.0;
    }
  };
  const onPinchUp = (e) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) pinchDist0 = 0;
    if (!activePointers.size) btPinching = false;
  };
  renderer.domElement.addEventListener('pointerdown', onPinchDown);
  window.addEventListener('pointermove', onPinchMove);
  window.addEventListener('pointerup', onPinchUp);
  window.addEventListener('pointercancel', onPinchUp);

  document.getElementById('btn-takeover').onclick = () => {
    const isPl = btCtrl === btSel || EM.machines[btSel]?.getState?.()?.ctrlMode === 'PLAYER';
    return isPl ? btRelease() : btTakeover(btSel);
  };
  document.getElementById('btn-cards').onclick = () => {
    try { EM.ui.openCards(); } catch (e) { core.showToast(e.message); }
  };
}

function main() {
  window.addEventListener('error', (e) => showError(e.message || e.error));
  window.addEventListener('unhandledrejection', (e) => showError(e.reason));

  applyHudSkin();
  const data = core.loadData();
  document.getElementById('hud-title').textContent = data.strings.zh.title;
  document.getElementById('hud-phase').textContent = `${data.phases[0].id} ${data.phases[0].nameZh} 0%`;

  core.on('soil:change', (ev) => physApi.fxSoilBurst(ev));
  core.on('phase:done', () => destructiblesApi.restoreAll({ silent: false }));
  core.on('mode', (m) => {
    renderApi.setMode(m === 'Operating' ? 'Operating' : 'Sandbox');
    touchControlsApi.sync();
  });

  initAiEvents();
  initScoreSync();
  initUiEvents();
  initPolishBindings();

  const { renderer, scene, camera, sun } = setupScene();
  EM.scene = scene;
  EM.camera = camera;
  EM.renderer = renderer;
  EM.sun = sun;

  bindEvents(renderer, camera, scene);
  btBindPick(renderer, camera, scene);

  core.setMode('Sandbox');
  const loadedSave = core.save.loadLatestSave();
  if (!loadedSave?.ok) aiApi.snapStandbyToGarage();
  qualityApi.init();
  EM.ui.rebuildMachBar();
  touchControlsApi.init();
  EM.ui.syncUi(true);

  const qPhase = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('phase') : null;
  if (qPhase !== null && qPhase !== '' && !Number.isNaN(Number(qPhase))) {
    propsApi.setPhaseOverride(Number(qPhase));
  }

  const p0 = EM.machines.exc?.getRig?.()?.root?.position || new THREE.Vector3();
  const r0 = camCtrl.dist * Math.cos(camCtrl.pitch);
  const h0 = camCtrl.dist * Math.sin(camCtrl.pitch);
  const camLook = p0.clone().set(p0.x + camCtrl.panX, p0.y + 1.4, p0.z + camCtrl.panZ);
  const camGoal = camLook.clone();
  const lookGoal = camLook.clone();
  camera.position.set(camLook.x + Math.sin(camCtrl.yaw) * r0, p0.y + 1.4 + h0, camLook.z + Math.cos(camCtrl.yaw) * r0);
  camera.lookAt(camLook);

  // 统一固定步长管线（清零 #16：零 startLoop 猴子补丁）
  core.scheduler.setFixedStages([
    (dt) => scoreApi.tick(dt),
    (dt) => {
      for (const id of listMachineIds()) {
        const m = EM.machines[id];
        if (!m?.update) continue;
        const isPl = m.getState?.()?.ctrlMode === 'PLAYER';
        m.update(dt, isPl ? inputMgr.keys : {});
      }
    },
    (dt) => propsApi.step(dt),
    (dt) => cityApi.step(dt),
    (dt) => envApi.step(dt),
    (dt) => aiApi.step(dt),
    (dt) => physApi.step(dt)
  ]);

  core.scheduler.setRenderStages([
    (dt) => detailApi.step(dt),
    (dt) => renderApi.step(dt),
    (dt) => inspectApi.step(dt),
    (dt) => polishApi.step(dt),
    (dt) => uiApi.step(dt),
    (dt) => routesApi.step(dt),
    (dt) => {
      if (camUserOrbitCool > 0) camUserOrbitCool = Math.max(0, camUserOrbitCool - dt);
      if (inspectApi.isCab()) {
        inspectApi.applyCabCamera(camera, dt);
      } else if (!polishApi.applyVictoryCamera?.(camera, dt)) {
        const activeId = core.state.mode === 'Operating' ? (btCtrl || btSel) : btSel;
        const activeMach = EM.machines[activeId] || EM.machines.exc;
        const p = activeMach?.getRig?.()?.root?.position;
        if (p) {
          const isOp = core.state.mode === 'Operating';
          if (isOp) {
            camCtrl.panX = 0;
            camCtrl.panZ = 0;
            const dbg = activeMach?.getDebug?.();
            const rootRotY = activeMach?.getRig?.()?.root?.rotation?.y || 0;
            if (camUserOrbitCool <= 0 && Math.abs(dbg?.v || 0) > 0.25) {
              const targetYaw = rootRotY + (activeMach?.getRig?.()?.turret?.rotation?.y || 0);
              const dy = normCamYaw(targetYaw - camCtrl.yaw);
              camCtrl.yaw += dy * (1 - Math.exp(-dt * 2.1));
            }
          }
          const ap = 1 - Math.exp(-dt / (isOp ? 0.14 : 0.25));
          const al = 1 - Math.exp(-dt / (isOp ? 0.10 : 0.2));
          const rH = camCtrl.dist * Math.cos(camCtrl.pitch);
          const rV = camCtrl.dist * Math.sin(camCtrl.pitch);
          lookGoal.set(p.x + (isOp ? 0 : camCtrl.panX), p.y + (isOp ? 1.55 : 1.4), p.z + (isOp ? 0 : camCtrl.panZ));
          camGoal.set(lookGoal.x + Math.sin(camCtrl.yaw) * rH, p.y + (isOp ? 1.55 : 1.4) + rV, lookGoal.z + Math.cos(camCtrl.yaw) * rH);
          camera.position.lerp(camGoal, ap);
          camLook.lerp(lookGoal, al);
          camera.lookAt(camLook);
          sun.position.set(p.x - 28, p.y + 44, p.z + 24);
          sun.target.position.copy(p);
        }
      }
      polishApi.applyTourCamera(camera, 0.016);
      if (!studioDrawer.isOpen()) {
        renderApi.draw(renderer, scene, camera);
      }
    }
  ]);

  startScreenApi.init();
  core.scheduler.start();
}

main();
