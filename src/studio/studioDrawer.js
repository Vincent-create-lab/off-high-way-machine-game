import * as THREE from 'three';
import { PALETTE, createMaterials, createMachineMaterials } from '../geo/palette.js';
import { listMachines, getMachine } from '../registries/machineRegistry.js';
import {
  getCards,
  listLabs,
  getAgeMode,
  setAgeMode,
  onAgeModeChange,
  unlockSticker,
  hasSticker,
  getStickerCount
} from '../registries/eduRegistry.js';
import { KID_TOTAL_STICKERS } from '../ui/kidCardsData.js';
import { startKidIllustration } from '../ui/kidIllustrations.js';
import { renderKidLab } from '../ui/kidLabs.js';
import { renderStickerBook } from '../ui/stickerBook.js';
import { startProCardDiagram, drawProLabWithDiagram } from '../ui/proIllustrations.js';
import { getPartLabelZh, getExplodeLayerScale } from './partMeta.js';

const ORDER = ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp'];
const LAB_META = {
  exc: { id: 'excLever', title: '动臂斗杆杠杆力学', label: '作业半径 (m)', min: 2.0, max: 5.5, step: 0.1, def: 3.6 },
  loa: { id: 'loaSteer', title: '铰接转向与动臂举升稳度', label: '动臂举升高度 (m)', min: 0.4, max: 3.4, step: 0.1, def: 1.4 },
  drl: { id: 'drlCollapse', title: '砂层防塌孔临界进尺', label: '钻头转速 (rpm)', min: 6, max: 36, step: 1, def: 16 },
  gar: { id: 'garCompact', title: '2:1 推板压缩与制动距离', label: '压缩装载量 (m³)', min: 0, max: 12, step: 0.5, def: 6.0 },
  rol: { id: 'rolCompact', title: '振动碾压遍数与过压边界', label: '碾压遍数 (遍)', min: 1, max: 10, step: 1, def: 4 },
  crn: { id: 'crnMoment', title: '起重机力矩曲线与倾覆线', label: '作业幅度 (m)', min: 8, max: 32, step: 1, def: 15 },
  mix: { id: 'mixDrum', title: '搅拌车防初凝与坍落度曲线', label: '停转时间 (min)', min: 0, max: 60, step: 2, def: 12 },
  dmp: { id: 'dmpTip', title: '运沙车举斗倾角与防侧翻稳度', label: '举斗倾角 (°)', min: 5, max: 55, step: 1, def: 32 }
};

const st = {
  open: false,
  machId: 'exc',
  tab: 'exploded',
  cardIdx: 0,
  explode: 0,
  xray: false,
  autoSpin: true,
  yaw: 0.68,
  pitch: 0.34,
  dist: 8.6,
  distGoal: 8.6,
  modelSpan: 6,
  target: new THREE.Vector3(0, 2.0, 0),
  targetGoal: new THREE.Vector3(0, 2.0, 0),
  guideLines: null,
  prevPaused: false,
  rootEl: null,
  canvasEl: null,
  panelEl: null,
  renderer: null,
  scene: null,
  camera: null,
  rigGroup: null,
  activeRig: null,
  parts: [],
  selPart: '',
  rafId: 0,
  lastT: 0,
  labVals: { exc: 3.6, loa: 1.4, drl: 16, gar: 6.0, rol: 4, crn: 15, mix: 12, dmp: 32 },
  keyBound: false,
  kidDispose: null,
  proDispose: null,
  ageSub: null
};

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById('studio-drawer-css')) return;
  const s = document.createElement('style');
  s.id = 'studio-drawer-css';
  s.textContent = `
#studio-drawer{position:fixed;inset:0;height:100vh;height:100dvh;z-index:90;display:none;flex-direction:column;background:var(--ui-ink);color:var(--ui-text);font-family:system-ui,-apple-system,sans-serif}
#studio-drawer.is-open{display:flex}
.sd-top{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:calc(8px + env(safe-area-inset-top, 0px)) calc(14px + env(safe-area-inset-right, 0px)) 8px calc(14px + env(safe-area-inset-left, 0px));background:var(--ui-plate);border-bottom:2px solid var(--yellow);flex-wrap:wrap}
.sd-machs,.sd-tabs{display:flex;gap:6px;flex-wrap:wrap}
.sd-btn{background:var(--ui-ink);color:var(--ui-text);border:1px solid var(--steel);border-radius:4px;padding:5px 10px;font-size:12px;font-weight:700;cursor:pointer}
.sd-btn.is-active{background:var(--yellow);color:var(--ui-ink);border-color:var(--yellow-lt)}
.sd-btn.is-close{background:var(--ui-warn);color:var(--ui-ink);border-color:var(--yellow-lt)}
.sd-body{flex:1;display:flex;min-height:0;overflow:hidden}
.sd-view{flex:1;position:relative;min-width:0;background:var(--ui-ink)}
#studio-cv{width:100%;height:100%;display:block;touch-action:none;cursor:grab}
.sd-overlay{position:absolute;left:12px;bottom:12px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;background:var(--ui-ink-65);border:1px solid var(--steel);border-radius:4px;padding:5px 8px;font-size:12px}
.sd-pro-cv{width:100%;height:auto;border-radius:6px;border:1.5px solid var(--steel);display:block;background:var(--ui-ink)}
.sd-pro-fact{font-size:12px;line-height:1.45;padding:6px 8px;border-radius:4px;background:var(--ui-plate);border-left:3px solid var(--yellow);color:var(--yellow-lt)}
.sd-side{width:340px;max-width:44vw;background:var(--ui-plate);border-left:2px solid var(--yellow);display:flex;flex-direction:column;overflow-y:auto;padding:10px;gap:8px}
.sd-card{background:var(--ui-ink);border:1px solid var(--steel);border-radius:4px;padding:10px;display:flex;flex-direction:column;gap:6px}
.sd-card.is-active{border-color:var(--yellow)}
.sd-tag{display:inline-block;padding:2px 6px;border-radius:3px;font-size:11px;font-weight:700;background:var(--yellow);color:var(--ui-ink)}
.sd-part{display:flex;justify-content:space-between;align-items:center;padding:5px 8px;border-radius:3px;background:var(--ui-ink);border:1px solid var(--steel);font-size:12px;cursor:pointer;color:var(--ui-text)}
.sd-part.is-sel{border-color:var(--yellow-lt);color:var(--yellow-lt)}
.sd-row{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px}
.sd-range{width:100%;accent-color:var(--yellow)}
.sd-kid-card{background:var(--ui-ink);border:2px solid var(--yellow);border-radius:10px;padding:8px 10px;display:flex;flex-direction:column;gap:5px;position:relative;overflow:hidden}
.sd-kid-pills{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
.sd-kid-pills .sd-btn{padding:4px 4px;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}
.sd-kid-cv{width:262px;max-width:100%;height:144px;align-self:center;border-radius:8px;border:2px solid var(--steel);cursor:pointer;display:block}
.sd-kid-bubble{font-size:12px;line-height:1.35;padding:4px 8px;border-radius:8px;background:var(--ui-plate);border:1px solid var(--yellow);color:var(--yellow-lt)}
.sd-kid-quiz-btn{text-align:left;padding:6px 9px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;background:var(--ui-plate);color:var(--ui-text);border:2px solid var(--steel);transition:transform .12s,border-color .15s}
.sd-kid-quiz-btn:hover{border-color:var(--yellow)}
.sd-kid-quiz-btn.is-ok{background:var(--green);color:var(--ui-ink);border-color:var(--yellow-lt)}
.sd-kid-quiz-btn.is-bad{border-color:var(--ui-warn);color:var(--yellow-lt)}
.sd-kid-range{width:100%;height:26px;appearance:none;-webkit-appearance:none;background:var(--ui-ink);border:2px solid var(--steel);border-radius:14px;outline:none;cursor:pointer}
.sd-kid-range::-webkit-slider-thumb{-webkit-appearance:none;width:30px;height:30px;border-radius:50%;background:var(--yellow-lt);border:3px solid var(--ink-brown);cursor:pointer}
.sd-kid-range::-moz-range-thumb{width:30px;height:30px;border-radius:50%;background:var(--yellow-lt);border:3px solid var(--ink-brown);cursor:pointer}
.sd-kid-confetti{position:absolute;inset:0;pointer-events:none;z-index:5}
@keyframes sdStarBurst{0%{opacity:1;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(var(--tx),var(--ty)) scale(0.4) rotate(160deg)}}
.sd-star-dot{position:absolute;width:10px;height:10px;border-radius:2px;background:var(--yellow-lt);pointer-events:none;animation:sdStarBurst .75s ease-out forwards}
@media (min-width:641px){.sd-tabs{margin-left:auto}}
@media (max-width:760px){.sd-body{flex-direction:column}.sd-side{width:100%;max-width:none;height:44%;border-left:none;border-top:2px solid var(--yellow)}}
@media (max-width:640px){
  .sd-top{padding:calc(6px + env(safe-area-inset-top, 0px)) calc(8px + env(safe-area-inset-right, 0px)) 6px calc(8px + env(safe-area-inset-left, 0px));gap:5px;flex-wrap:wrap;max-width:100vw;box-sizing:border-box}
  .sd-machs{flex:1 0 100%;min-width:0;width:100%;flex-wrap:nowrap;overflow-x:auto;max-width:100%;-webkit-overflow-scrolling:touch;scrollbar-width:none;gap:4px}
  .sd-tabs{flex:1 1 0%;min-width:0;flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;gap:4px}
  .sd-machs .sd-btn,.sd-tabs .sd-btn{flex:0 0 auto;padding:5px 7px;min-height:30px;font-size:11px}
  .sd-btn.is-close{padding:5px 8px;min-height:30px;font-size:11px;flex-shrink:0}
  .sd-view{flex:0 0 35%;min-height:172px}
  .sd-overlay{left:6px;bottom:6px;padding:3px 5px;gap:4px}
  .sd-overlay span{display:none}
  .sd-overlay .sd-btn{padding:3px 6px;font-size:11px}
  .sd-side{flex:1;min-width:0;max-width:100%;height:auto;overflow-x:hidden;padding:8px 10px calc(14px + env(safe-area-inset-bottom, 0px))}
  .sd-kid-card,.sd-card{max-width:100%;box-sizing:border-box}
  .sd-kid-quiz-btn{word-break:break-word}
}
@media (max-height:480px) and (min-width:560px){
  .sd-top{padding:4px calc(10px + env(safe-area-inset-right, 0px)) 4px calc(10px + env(safe-area-inset-left, 0px));gap:4px}
  .sd-btn{padding:3px 7px;font-size:11px}
  .sd-body{flex-direction:row}
  .sd-view{flex:1;min-height:0}
  .sd-side{width:320px;max-width:46vw;height:auto;border-top:none;border-left:2px solid var(--yellow);padding:8px 10px calc(10px + env(safe-area-inset-bottom, 0px))}
}
`;
  document.head?.appendChild(s);
}

function makeTurntableTex() {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const c = cv.getContext('2d');
  c.fillStyle = PALETTE.UI_INK;
  c.fillRect(0, 0, 512, 512);
  c.strokeStyle = PALETTE.STEEL;
  c.lineWidth = 2;
  for (let i = 0; i <= 512; i += 32) {
    c.globalAlpha = i % 128 === 0 ? 0.35 : 0.14;
    c.beginPath();
    c.moveTo(i, 0);
    c.lineTo(i, 512);
    c.stroke();
    c.beginPath();
    c.moveTo(0, i);
    c.lineTo(512, i);
    c.stroke();
  }
  c.globalAlpha = 0.8;
  c.strokeStyle = PALETTE.YELLOW;
  c.fillStyle = PALETTE.YELLOW_LT;
  c.font = 'bold 16px monospace';
  c.textAlign = 'center';
  for (const [m, r] of [[1, 60], [2, 120], [3, 180], [4, 240]]) {
    c.lineWidth = m % 2 === 0 ? 2.5 : 1.5;
    c.beginPath();
    c.arc(256, 256, r, 0, Math.PI * 2);
    c.stroke();
    c.fillText(`${m}m`, 256, 256 - r + 14);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function initStudioScene() {
  if (st.scene) return;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.UI_INK);

  // 3-point studio lighting (2 DirectionalLight + 1 HemisphereLight)
  const keyLight = new THREE.DirectionalLight(PALETTE.UI_TEXT, 2.4);
  keyLight.position.set(6, 9, 7);
  const rimLight = new THREE.DirectionalLight(PALETTE.SKY_LOW, 1.35);
  rimLight.position.set(-7, 5, -6);
  const hemiLight = new THREE.HemisphereLight(PALETTE.SKY_TOP, PALETTE.UI_PLATE, 0.95);
  scene.add(keyLight, rimLight, hemiLight);

  const plinthMat = new THREE.MeshStandardMaterial({ color: PALETTE.UI_PLATE, roughness: 0.72, metalness: 0.25 });
  const topMat = new THREE.MeshStandardMaterial({ map: makeTurntableTex(), roughness: 0.8, metalness: 0.15 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 0.22, 48), plinthMat);
  plinth.position.y = -0.11;
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(4.25, 4.25, 0.02, 48), topMat);
  plate.position.y = 0.01;
  scene.add(plinth, plate);

  const rigGroup = new THREE.Group();
  rigGroup.name = 'STUDIO_RIG_GROUP';
  scene.add(rigGroup);

  const camera = new THREE.PerspectiveCamera(40, 1.4, 0.2, 120);
  st.scene = scene;
  st.camera = camera;
  st.rigGroup = rigGroup;
}

function ensureRenderer() {
  if (st.renderer || !st.canvasEl) return;
  const renderer = new THREE.WebGLRenderer({ canvas: st.canvasEl, antialias: true });
  renderer.setPixelRatio(Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2));
  st.renderer = renderer;
}

function loadStudioModel(id) {
  initStudioScene();
  const plugin = getMachine(id) || listMachines()[0];
  if (!plugin) return;
  st.machId = plugin.id;

  while (st.rigGroup.children.length) {
    const ch = st.rigGroup.children.pop();
    st.rigGroup.remove(ch);
  }
  st.parts = [];
  st.selPart = '';

  const mats = createMachineMaterials(THREE, plugin.id, createMaterials(THREE));
  const built = plugin.buildStudioRig ? plugin.buildStudioRig(THREE, mats) : { root: plugin.buildModel(THREE, mats) };
  const root = built?.root || built;
  if (!root) return;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.updateMatrixWorld(true);

  // Convert toon materials to crisp studio PBR materials preserving transparency
  root.traverse((o) => {
    if (o.isMesh && o.material?.isMeshToonMaterial) {
      const m = o.material;
      o.material = new THREE.MeshStandardMaterial({
        color: m.color,
        vertexColors: !!m.vertexColors,
        map: m.map || null,
        transparent: !!m.transparent,
        opacity: m.opacity ?? 1,
        depthWrite: m.depthWrite !== false,
        side: m.side,
        metalness: m.transparent ? 0.42 : 0.28,
        roughness: m.transparent ? 0.14 : 0.56
      });
    }
  });

  // Rest cleanly on turntable y = 0.02 (all 6 rigs use local ground y = 0 and chassis centered near XZ=0)
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const minY = Math.min(0, box.min.y);
  root.position.set(0, 0.02 - minY, 0);
  st.rigGroup.add(root);
  st.activeRig = root;

  const span = Math.max(size.x, size.y, size.z, 4);
  st.modelSpan = span;
  st.dist = st.distGoal = Math.max(8.2, span * 1.38);
  st.target.set(0, 1.8, 0);
  st.targetGoal.set(0, 1.8, 0);

  // Compute true world bounding box center after placing on turntable
  root.updateMatrixWorld(true);
  const wBox = new THREE.Box3().setFromObject(root);
  const mCenter = wBox.getCenter(new THREE.Vector3());
  const pre = `${plugin.id.toUpperCase()}_`;
  const seen = new Set();
  const invQuatTmp = new THREE.Quaternion();
  let pIdx = 0;

  root.traverse((o) => {
    if (o === root || !o.name?.startsWith(pre) || seen.has(o.name)) return;
    if (!o.isMesh) return;
    seen.add(o.name);

    const wp = new THREE.Vector3();
    if (o.geometry && !o.isInstancedMesh) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      o.geometry.boundingBox.getCenter(wp);
      o.localToWorld(wp);
    } else {
      o.getWorldPosition(wp);
    }

    const dir = wp.clone().sub(mCenter);
    if (/WHEEL|TRACK|OUT_/.test(o.name)) {
      dir.y = Math.max(0.08, dir.y);
    } else {
      dir.y = Math.max(0.28, dir.y + 0.35);
    }
    if (dir.lengthSq() < 0.04) {
      const ang = (pIdx * 2.39996) % (Math.PI * 2);
      dir.set(Math.cos(ang), 0.55, Math.sin(ang));
    }
    dir.normalize();
    pIdx++;

    const parentQuat = new THREE.Quaternion();
    const parentScale = new THREE.Vector3(1, 1, 1);
    if (o.parent) {
      o.parent.getWorldQuaternion(invQuatTmp);
      parentQuat.copy(invQuatTmp).invert();
      o.parent.getWorldScale(parentScale);
    }

    // Clone material so individual selection highlighting never leaks across parts
    if (o.material && typeof o.material.clone === 'function') {
      o.material = o.material.clone();
    }

    st.parts.push({
      name: o.name,
      labelZh: getPartLabelZh(o.name),
      layerScale: getExplodeLayerScale(o.name),
      obj: o,
      origPos: o.position.clone(),
      origWorldPos: wp.clone(),
      origOpacity: o.material?.opacity ?? 1,
      origTransp: !!o.material?.transparent,
      origEmissive: o.material?.emissive ? o.material.emissive.clone() : null,
      worldDir: dir,
      invParentQuat: parentQuat,
      parentScale,
      radius: o.geometry?.boundingSphere ? o.geometry.boundingSphere.radius : 0.9
    });
  });

  if (!st.guideLines) {
    const lGeo = new THREE.BufferGeometry();
    const lMat = new THREE.LineBasicMaterial({ color: PALETTE.YELLOW_LT, transparent: true, opacity: 0.55 });
    st.guideLines = new THREE.LineSegments(lGeo, lMat);
    st.guideLines.name = 'STUDIO_EXPLODE_GUIDES';
    st.scene.add(st.guideLines);
  }

  applyExplodeAndXray();
}

function applyExplodeAndXray() {
  const k = st.explode;
  const linePts = [];
  const baseRadius = Math.max(1.85, (st.modelSpan || 5) * 0.30);

  for (const p of st.parts) {
    if (p.obj.isMesh) {
      const worldDisp = p.worldDir.clone().multiplyScalar(k * baseRadius * p.layerScale);
      const localDisp = worldDisp.clone().applyQuaternion(p.invParentQuat);
      localDisp.set(
        localDisp.x / (Math.abs(p.parentScale.x) > 0.01 ? p.parentScale.x : 1),
        localDisp.y / (Math.abs(p.parentScale.y) > 0.01 ? p.parentScale.y : 1),
        localDisp.z / (Math.abs(p.parentScale.z) > 0.01 ? p.parentScale.z : 1)
      );
      p.obj.position.copy(p.origPos).add(localDisp);

      if (k > 0.02) {
        const curW = p.origWorldPos.clone().add(worldDisp);
        linePts.push(p.origWorldPos.x, p.origWorldPos.y, p.origWorldPos.z, curW.x, curW.y, curW.z);
      }
    }
    if (p.obj.isMesh && p.obj.material && !/_GLASS$|_INTERIOR$|_FRAME$/.test(p.name)) {
      const isSel = !!(st.selPart && p.name === st.selPart);
      const dimOthers = !!(st.selPart && !isSel && !st.xray);
      const wantX = st.xray || dimOthers;
      p.obj.material.transparent = wantX ? true : p.origTransp;
      p.obj.material.opacity = st.xray ? (isSel ? 0.92 : 0.28) : (dimOthers ? 0.36 : p.origOpacity);
      if (p.obj.material.emissive) {
        if (isSel) p.obj.material.emissive.set(PALETTE.YELLOW);
        else if (p.origEmissive) p.obj.material.emissive.copy(p.origEmissive);
        if ('emissiveIntensity' in p.obj.material) p.obj.material.emissiveIntensity = isSel ? 0.45 : 0;
      }
      p.obj.material.needsUpdate = true;
    }
  }

  if (st.guideLines) {
    st.guideLines.visible = k > 0.02 && linePts.length >= 6;
    if (st.guideLines.visible) {
      st.guideLines.geometry.dispose();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
      st.guideLines.geometry = g;
    }
  }
}

function focusPartByName(partName) {
  const p = st.parts.find((item) => item.name === partName);
  if (!p || !p.obj) return false;
  st.selPart = partName;
  st.autoSpin = false;
  st.activeRig?.updateMatrixWorld?.(true);
  const wp = new THREE.Vector3();
  if (p.obj.geometry && !p.obj.isInstancedMesh) {
    if (!p.obj.geometry.boundingBox) p.obj.geometry.computeBoundingBox();
    p.obj.geometry.boundingBox.getCenter(wp);
    p.obj.localToWorld(wp);
  } else {
    p.obj.getWorldPosition(wp);
  }
  st.targetGoal.copy(wp);
  st.distGoal = Math.max(1.8, Math.min(7.5, (p.radius || 0.9) * 3.0));
  applyExplodeAndXray();
  return true;
}

function resetViewToWhole() {
  st.selPart = '';
  st.targetGoal.set(0, 1.8, 0);
  const box = st.activeRig ? new THREE.Box3().setFromObject(st.activeRig) : null;
  const size = box ? box.getSize(new THREE.Vector3()) : new THREE.Vector3(4, 4, 4);
  const span = Math.max(size.x, size.y, size.z, 4);
  st.distGoal = Math.max(8.2, span * 1.38);
  applyExplodeAndXray();
}

function disposeKidActive() {
  if (st.kidDispose) {
    try { st.kidDispose(); } catch (_) {}
    st.kidDispose = null;
  }
  if (st.proDispose) {
    try { st.proDispose(); } catch (_) {}
    st.proDispose = null;
  }
}

function stopVoice() {
  window.EM?.audio?.cancelVoice?.();
}

function launchStarBurst(host) {
  if (!host || typeof document === 'undefined') return;
  const box = document.createElement('div');
  box.className = 'sd-kid-confetti';
  const colors = [PALETTE.YELLOW_LT, PALETTE.YELLOW, PALETTE.GREEN, PALETTE.CLOUD];
  for (let i = 0; i < 16; i++) {
    const dot = document.createElement('span');
    dot.className = 'sd-star-dot';
    const ang = (i / 16) * Math.PI * 2;
    const dist = 46 + (i % 3) * 28;
    dot.style.left = '50%';
    dot.style.top = '58%';
    dot.style.background = colors[i % colors.length];
    dot.style.setProperty?.('--tx', `${Math.round(Math.cos(ang) * dist)}px`);
    dot.style.setProperty?.('--ty', `${Math.round(Math.sin(ang) * dist)}px`);
    box.appendChild(dot);
  }
  host.appendChild(box);
  setTimeout(() => {
    try { box.remove?.(); } catch (_) {}
  }, 820);
}

function openStickersTab() {
  window.EM?.audio?.playClick?.();
  disposeKidActive();
  stopVoice();
  st.tab = 'stickers';
  updateTopBar();
  renderPanel();
}

function renderKidCardsPanel(meta, { speakKid = false } = {}) {
  const kidCards = getCards({ machineId: st.machId, mode: 'kid' });
  if (!kidCards.length) {
    st.panelEl.innerHTML = `
      <div class="sd-kid-card">
        <div class="sd-row">
          <strong style="font-size:16px;color:var(--yellow-lt)">🌟 ${meta.zh}萌娃绘本准备中</strong>
          <button type="button" id="sd-kid-open-stickers" class="sd-tag" style="border:none;cursor:pointer">⭐ 贴纸册 ${getStickerCount()}/${KID_TOTAL_STICKERS}</button>
        </div>
        <div style="font-size:14px;line-height:1.6">这台机械的萌娃故事卡正在加紧绘制中！可以先体验做好的样板卡，或切到工程原理看全部卡片哦～</div>
        <div style="display:flex;flex-direction:column;gap:8px">
          <button id="sd-jump-exc" type="button" class="sd-btn is-active" style="padding:9px 10px;font-size:14px">🚜 看挖掘机样板卡（宽宽大铁鞋）</button>
          <button id="sd-jump-crn" type="button" class="sd-btn is-active" style="padding:9px 10px;font-size:14px">🏗️ 看汽车吊样板卡（拎瓜与大铁腿）</button>
          <button id="sd-jump-pro" type="button" class="sd-btn" style="padding:9px 10px;font-size:14px">🎓 切换到工程原理（进阶）</button>
        </div>
      </div>`;
    const stkBtn = st.panelEl.querySelector('#sd-kid-open-stickers');
    const bExc = st.panelEl.querySelector('#sd-jump-exc');
    const bCrn = st.panelEl.querySelector('#sd-jump-crn');
    const bPro = st.panelEl.querySelector('#sd-jump-pro');
    if (stkBtn) stkBtn.onclick = openStickersTab;
    if (bExc) bExc.onclick = () => { window.EM?.audio?.playClick?.(); selectMachine('exc'); };
    if (bCrn) bCrn.onclick = () => { window.EM?.audio?.playClick?.(); selectMachine('crn'); };
    if (bPro) bPro.onclick = () => { window.EM?.audio?.playClick?.(); setAgeMode('pro'); };
    return;
  }

  st.cardIdx = Math.max(0, Math.min(kidCards.length - 1, st.cardIdx));
  const mIdx = Math.max(0, ORDER.indexOf(st.machId));
  window.EM?.score?.markCard?.(mIdx * 3 + st.cardIdx);
  window.EM?.ui?.syncUi?.(true);

  const card = kidCards[st.cardIdx];
  const unlocked = hasSticker(card.sticker.id);
  const pillsHtml = kidCards.length > 1
    ? `<div class="sd-kid-pills">${kidCards
        .map((c, idx) => `<button type="button" class="sd-btn${idx === st.cardIdx ? ' is-active' : ''}" data-kid-cidx="${idx}">${c.title}</button>`)
        .join('')}</div>`
    : '';
  const quizBtnsHtml = (card.quiz?.options || [])
    .map((opt, i) => `<button type="button" class="sd-kid-quiz-btn${unlocked && opt.ok ? ' is-ok' : ''}" data-qidx="${i}">${opt.label}</button>`)
    .join('');

  st.panelEl.innerHTML = `
    <div class="sd-kid-card">
      <div class="sd-row">
        <strong style="font-size:16px;color:var(--yellow-lt)">${card.title}</strong>
        <button type="button" id="sd-kid-open-stickers" class="sd-tag" style="border:none;cursor:pointer">⭐ 贴纸册 <span id="sd-kid-stk-count">${getStickerCount()}/${KID_TOTAL_STICKERS}</span></button>
      </div>
      ${pillsHtml}
      <canvas id="sd-kid-cv" class="sd-kid-cv" width="320" height="176"></canvas>
      <div style="font-size:11px;color:var(--yellow-lt);text-align:center">👆 点一点画面动起来</div>
      <div id="sd-kid-bubble" class="sd-kid-bubble" style="display:none"></div>
      <div style="font-size:13px;line-height:1.4;font-weight:600">${card.body}</div>
      <button id="sd-kid-replay" type="button" class="sd-btn is-active" style="padding:5px 10px;font-size:12px;border-radius:8px">🔊 再听一遍</button>
      <div style="border-top:1px solid var(--steel);padding-top:5px;display:flex;flex-direction:column;gap:4px">
        <div style="font-size:12px;font-weight:800;color:var(--yellow-lt)">🧩 小工程师猜猜看</div>
        <div style="font-size:12px;line-height:1.35">${card.quiz?.question || ''}</div>
        ${quizBtnsHtml}
        <div id="sd-kid-quiz-hint" style="font-size:12px;line-height:1.3;display:${unlocked ? 'block' : 'none'};padding:5px 8px;border-radius:8px;background:var(--ui-plate);border:1px solid var(--green)">${unlocked ? `🎉 已获得贴纸：${card.sticker.icon} ${card.sticker.name}` : ''}</div>
        <div id="sd-kid-badge" style="font-size:12px;font-weight:700;color:var(--yellow-lt);display:${unlocked ? 'flex' : 'none'};align-items:center;justify-content:space-between;padding:5px 8px;border-radius:8px;background:var(--ui-plate);border:1px solid var(--yellow)">
          <span>${card.sticker.icon} ${card.sticker.name}</span>
          <span id="sd-kid-badge-cnt" style="cursor:pointer">⭐ 贴纸册 ${getStickerCount()}/${KID_TOTAL_STICKERS}</span>
        </div>
      </div>
    </div>`;

  const cardRoot = st.panelEl.querySelector('.sd-kid-card');
  const cv = st.panelEl.querySelector('#sd-kid-cv');
  const bubbleEl = st.panelEl.querySelector('#sd-kid-bubble');
  if (cv) {
    const illu = startKidIllustration(cv, card.illustrationId, {
      onInteract: (msg) => {
        if (bubbleEl && msg) {
          bubbleEl.textContent = msg;
          bubbleEl.style.display = 'block';
        }
      }
    });
    st.kidDispose = illu?.dispose || null;
  }

  const stkBtn = st.panelEl.querySelector('#sd-kid-open-stickers');
  if (stkBtn) stkBtn.onclick = openStickersTab;

  if (speakKid && card.voiceText) {
    window.EM?.audio?.speak?.(card.voiceText, { pri: 2, key: `kid:card:${card.id}` });
  }

  const replayBtn = st.panelEl.querySelector('#sd-kid-replay');
  if (replayBtn) {
    replayBtn.onclick = () => {
      stopVoice();
      window.EM?.audio?.speak?.(card.voiceText, { pri: 2, key: `kid:replay:${card.id}:${Date.now()}` });
    };
  }

  st.panelEl.querySelectorAll('[data-kid-cidx]').forEach((b) => {
    b.onclick = () => {
      st.cardIdx = Number(b.dataset.kidCidx) || 0;
      stopVoice();
      renderPanel({ speakKid: true });
    };
  });

  const hintEl = st.panelEl.querySelector('#sd-kid-quiz-hint');
  const badgeEl = st.panelEl.querySelector('#sd-kid-badge');
  const badgeCntEl = st.panelEl.querySelector('#sd-kid-badge-cnt');
  const stkCountEl = st.panelEl.querySelector('#sd-kid-stk-count');
  if (badgeCntEl) badgeCntEl.onclick = openStickersTab;

  st.panelEl.querySelectorAll('.sd-kid-quiz-btn').forEach((btn) => {
    btn.onclick = () => {
      const qi = Number(btn.dataset.qidx) || 0;
      const opt = card.quiz?.options?.[qi];
      if (!opt) return;
      window.EM?.audio?.playClick?.();
      if (opt.ok) {
        unlockSticker(card.sticker.id);
        st.panelEl.querySelectorAll('.sd-kid-quiz-btn').forEach((other, idx) => {
          other.classList.remove('is-bad');
          if (idx === qi) other.classList.add('is-ok');
        });
        if (hintEl) {
          hintEl.textContent = opt.hint;
          hintEl.style.borderColor = 'var(--green)';
          hintEl.style.display = 'block';
        }
        const totalTxt = `${getStickerCount()}/${KID_TOTAL_STICKERS}`;
        if (stkCountEl) stkCountEl.textContent = totalTxt;
        if (badgeCntEl) badgeCntEl.textContent = `⭐ 贴纸册 ${totalTxt}`;
        if (badgeEl) badgeEl.style.display = 'flex';
        launchStarBurst(cardRoot);
        window.EM?.audio?.playSfx?.('card');
        stopVoice();
        window.EM?.audio?.speak?.(opt.hint, { pri: 2, key: `kid:quiz:${card.id}:${Date.now()}` });
      } else {
        btn.classList.add('is-bad');
        if (hintEl) {
          hintEl.textContent = opt.hint;
          hintEl.style.borderColor = 'var(--ui-warn)';
          hintEl.style.display = 'block';
        }
        stopVoice();
        window.EM?.audio?.speak?.(opt.hint, { pri: 2, key: `kid:quiz:${card.id}:bad:${Date.now()}` });
      }
    };
  });
}

function renderPanel({ speakKid = false } = {}) {
  if (!st.panelEl) return;
  disposeKidActive();
  const plugin = getMachine(st.machId);
  const meta = plugin?.meta || { zh: st.machId, code: st.machId.toUpperCase(), massT: 0, powerKw: 0 };
  const mode = getAgeMode();
  const cards = getCards({ machineId: st.machId, mode: 'pro' });
  const lab = LAB_META[st.machId] || LAB_META.exc;

  if (st.tab === 'exploded') {
    const partHtml = st.parts
      .slice(0, 32)
      .map((p) => {
        const sel = p.name === st.selPart ? ' is-sel' : '';
        return `<button type="button" class="sd-part${sel}" data-part="${p.name}"><span>${p.labelZh}</span><span style="opacity:0.7;font-size:10px">${sel ? '🎯聚焦中' : '点选放大'}</span></button>`;
      })
      .join('');
    st.panelEl.innerHTML = `
      <div class="sd-card">
        <div class="sd-row"><strong>${meta.zh} (${meta.code})</strong><span class="sd-tag">${meta.massT}t · ${meta.powerKw}kW</span></div>
        <div class="sd-row"><span>3D 爆炸解剖</span><span id="sd-exp-val">${Math.round(st.explode * 100)}%</span></div>
        <input id="sd-exp-slider" class="sd-range" type="range" min="0" max="100" value="${Math.round(st.explode * 100)}" />
        <div class="sd-row">
          <button type="button" class="sd-btn sd-exp-preset" data-v="0">0% 组装</button>
          <button type="button" class="sd-btn sd-exp-preset" data-v="0.5">50% 半爆</button>
          <button type="button" class="sd-btn sd-exp-preset" data-v="1">100% 全爆</button>
        </div>
        <div class="sd-row">
          <button id="sd-xray-btn" type="button" class="sd-btn${st.xray ? ' is-active' : ''}">透视外壳</button>
          <button id="sd-spin-btn" type="button" class="sd-btn${st.autoSpin ? ' is-active' : ''}">自动旋转</button>
          <button id="sd-reset-btn" type="button" class="sd-btn">一键复位</button>
        </div>
      </div>
      <div class="sd-card">
        <div class="sd-row"><strong>总成零件 (${st.parts.length})</strong><span style="font-size:11px">点击零件或模型放大细节</span></div>
        ${partHtml}
      </div>`;
    st.panelEl.querySelector('#sd-exp-slider').oninput = (e) => setExplode(Number(e.target.value) / 100);
    st.panelEl.querySelectorAll('.sd-exp-preset').forEach((b) => {
      b.onclick = () => setExplode(Number(b.dataset.v));
    });
    st.panelEl.querySelector('#sd-xray-btn').onclick = () => {
      st.xray = !st.xray;
      applyExplodeAndXray();
      renderPanel();
    };
    st.panelEl.querySelector('#sd-spin-btn').onclick = () => {
      st.autoSpin = !st.autoSpin;
      renderPanel();
    };
    st.panelEl.querySelector('#sd-reset-btn').onclick = () => {
      st.explode = 0;
      st.xray = false;
      resetViewToWhole();
      renderPanel();
    };
    st.panelEl.querySelectorAll('.sd-part').forEach((btn) => {
      btn.onclick = () => {
        if (st.selPart === btn.dataset.part) resetViewToWhole();
        else focusPartByName(btn.dataset.part);
        renderPanel();
      };
    });
  } else if (st.tab === 'cards') {
    if (mode === 'kid') {
      renderKidCardsPanel(meta, { speakKid });
      return;
    }
    const mIdx = Math.max(0, ORDER.indexOf(st.machId));
    st.cardIdx = Math.max(0, Math.min(Math.max(0, cards.length - 1), st.cardIdx));
    window.EM?.score?.markCard?.(mIdx * 3 + st.cardIdx);
    window.EM?.ui?.syncUi?.(true);
    const kindZh = { principle: '原理', structure: '结构', process: '工序' };
    const card = cards[st.cardIdx] || cards[0];
    const pills = cards
      .map((c, idx) => `<button type="button" class="sd-btn${idx === st.cardIdx ? ' is-active' : ''}" data-cidx="${idx}">${kindZh[c.kind] || c.kind}</button>`)
      .join('');
    st.panelEl.innerHTML = card
      ? `<div class="sd-card is-active">
          <div class="sd-row"><strong>${meta.zh} · 工程图解</strong><span class="sd-tag">${kindZh[card.kind] || card.kind}</span></div>
          <div class="sd-kid-pills">${pills}</div>
          <canvas id="sd-pro-cv" class="sd-pro-cv" width="320" height="176"></canvas>
          <strong style="font-size:14px;color:var(--yellow-lt)">${card.title}</strong>
          <div style="font-size:12.5px;line-height:1.5">${card.body}</div>
          <div class="sd-pro-fact">💡 ${card.fact}</div>
          <div class="sd-row" style="margin-top:2px">
            <button id="sd-go-lab" type="button" class="sd-btn is-active" style="flex:1">🔬 做 2D 小实验</button>
            <button id="sd-go-exp" type="button" class="sd-btn" style="flex:1">🧩 看 3D 解剖</button>
          </div>
          <div style="font-size:10px;opacity:0.7">${card.src || '数值为教学简化'}</div>
        </div>`
      : '';
    const proCv = st.panelEl.querySelector('#sd-pro-cv');
    if (proCv && card) {
      const diag = startProCardDiagram(proCv, st.machId, card.kind || 'principle');
      st.proDispose = diag?.dispose || null;
    }
    st.panelEl.querySelectorAll('[data-cidx]').forEach((el) => {
      el.onclick = () => {
        st.cardIdx = Number(el.dataset.cidx) || 0;
        window.EM?.score?.markCard?.(mIdx * 3 + st.cardIdx);
        window.EM?.ui?.syncUi?.(true);
        renderPanel();
      };
    });
    const goLab = st.panelEl.querySelector('#sd-go-lab');
    if (goLab) goLab.onclick = () => { st.tab = 'lab'; updateTopBar(); renderPanel(); };
    const goExp = st.panelEl.querySelector('#sd-go-exp');
    if (goExp) goExp.onclick = () => { st.tab = 'exploded'; updateTopBar(); renderPanel(); };
  } else if (st.tab === 'stickers') {
    renderStickerBook(st.panelEl, {
      onSelectCard: (machId, cidx) => {
        disposeKidActive();
        stopVoice();
        st.machId = getMachine(machId) ? machId : st.machId;
        st.tab = 'cards';
        st.cardIdx = Math.max(0, Math.min(2, Number(cidx) || 0));
        st.explode = 0;
        if (st.open && st.rootEl) loadStudioModel(st.machId);
        if (getAgeMode() !== 'kid') {
          setAgeMode('kid');
        } else if (st.open && st.rootEl) {
          updateTopBar();
          renderPanel({ speakKid: true });
        }
      }
    });
  } else {
    if (mode === 'kid') {
      const kidCtrl = renderKidLab(st.panelEl, st.machId, {
        val: st.labVals[st.machId] ?? lab.def,
        onChange: (nv) => {
          st.labVals[st.machId] = nv;
        },
        onSpeak: (txt, opt) => window.EM?.audio?.speak?.(txt, opt)
      });
      if (kidCtrl && typeof kidCtrl.dispose === 'function') {
        st.kidDispose = kidCtrl.dispose;
        window.EM?.score?.recordLab?.(lab.id);
        return;
      }
    }
    const v = st.labVals[st.machId] ?? lab.def;
    window.EM?.score?.recordLab?.(lab.id);
    st.panelEl.innerHTML = `
      <div class="sd-card">
        <div class="sd-row"><strong>${lab.title}</strong><span class="sd-tag">图解 + 曲线</span></div>
        <canvas id="sd-lab-cv" width="360" height="280" style="width:100%;height:auto;border:1px solid var(--steel);border-radius:4px"></canvas>
        <div class="sd-row"><span>${lab.label}</span><strong id="sd-lab-val">${v}</strong></div>
        <input id="sd-lab-slider" class="sd-range" type="range" min="${lab.min}" max="${lab.max}" step="${lab.step}" value="${v}" />
        <div class="sd-row">
          <button id="sd-lab-reset" type="button" class="sd-btn">恢复默认参数</button>
          <button id="sd-lab-cards" type="button" class="sd-btn">返回原理卡</button>
        </div>
      </div>`;
    const cv = st.panelEl.querySelector('#sd-lab-cv');
    drawProLabWithDiagram(cv, st.machId, v);
    st.panelEl.querySelector('#sd-lab-slider').oninput = (e) => {
      const nv = Number(e.target.value);
      st.labVals[st.machId] = nv;
      const valEl = st.panelEl.querySelector('#sd-lab-val');
      if (valEl) valEl.textContent = String(nv);
      drawProLabWithDiagram(cv, st.machId, nv);
    };
    const rBtn = st.panelEl.querySelector('#sd-lab-reset');
    if (rBtn) rBtn.onclick = () => { st.labVals[st.machId] = lab.def; renderPanel(); };
    const cBtn = st.panelEl.querySelector('#sd-lab-cards');
    if (cBtn) cBtn.onclick = () => { st.tab = 'cards'; updateTopBar(); renderPanel(); };
  }
}

function updateTopBar() {
  if (!st.rootEl) return;
  const machHost = st.rootEl.querySelector('.sd-machs');
  if (machHost) {
    machHost.innerHTML = listMachines()
      .map(
        (m) =>
          `<button type="button" class="sd-btn${m.id === st.machId ? ' is-active' : ''}" data-id="${m.id}">${m.meta?.zh || m.id}</button>`
      )
      .join('');
    machHost.querySelectorAll('button').forEach((b) => {
      b.onclick = () => selectMachine(b.dataset.id);
    });
  }
  const ageBtn = st.rootEl.querySelector('#sd-age-btn');
  if (ageBtn) {
    const isKid = getAgeMode() === 'kid';
    ageBtn.textContent = isKid ? '👶 萌娃启蒙 (4-7岁)' : '🎓 工程原理 (进阶)';
    ageBtn.classList?.toggle?.('is-active', isKid);
  }
  st.rootEl.querySelectorAll('.sd-tabs button[data-tab]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.tab === st.tab);
  });
}

function ensureDom() {
  if (st.rootEl || typeof document === 'undefined' || !document.body) return;
  ensureStyles();
  const root = document.createElement('div');
  root.id = 'studio-drawer';
  root.innerHTML = `
    <div class="sd-top">
      <div class="sd-machs"></div>
      <div class="sd-tabs">
        <button type="button" id="sd-age-btn" class="sd-btn" title="切换萌娃启蒙与工程原理"></button>
        <button type="button" class="sd-btn" data-tab="exploded">3D 解剖</button>
        <button type="button" class="sd-btn" data-tab="cards">知识卡</button>
        <button type="button" class="sd-btn" data-tab="lab">小实验</button>
        <button type="button" class="sd-btn" data-tab="stickers">⭐ 贴纸册</button>
      </div>
      <button type="button" id="sd-close-btn" class="sd-btn is-close">× 返回工地</button>
    </div>
    <div class="sd-body">
      <div class="sd-view">
        <canvas id="studio-cv"></canvas>
        <div class="sd-overlay">
          <button type="button" id="sd-zoom-in" class="sd-btn">＋ 放大</button>
          <button type="button" id="sd-zoom-out" class="sd-btn">－ 缩小</button>
          <button type="button" id="sd-cam-reset" class="sd-btn">↺ 复位视角</button>
          <span>点击零件聚焦放大 · 拖拽旋转</span>
        </div>
      </div>
      <div class="sd-side"></div>
    </div>`;
  document.body.appendChild(root);
  st.rootEl = root;
  st.canvasEl = root.querySelector('#studio-cv');
  st.panelEl = root.querySelector('.sd-side');

  const ageBtn = root.querySelector('#sd-age-btn');
  if (ageBtn) {
    ageBtn.onclick = () => {
      const next = setAgeMode(getAgeMode() === 'kid' ? 'pro' : 'kid');
      window.EM?.audio?.playClick?.();
      window.EM?.toast?.(next === 'kid' ? '已切换：👶 萌娃启蒙 (4-7岁)' : '已切换：🎓 工程原理 (进阶)');
    };
  }
  if (!st.ageSub) {
    st.ageSub = onAgeModeChange(() => {
      if (st.open && st.rootEl) {
        disposeKidActive();
        stopVoice();
        updateTopBar();
        renderPanel({ speakKid: st.tab === 'cards' });
      }
    });
  }

  root.querySelectorAll('.sd-tabs button[data-tab]').forEach((b) => {
    b.onclick = () => {
      disposeKidActive();
      stopVoice();
      st.tab = b.dataset.tab;
      if (st.tab !== 'exploded' && st.explode > 0) {
        st.explode = 0;
        resetViewToWhole();
      }
      updateTopBar();
      renderPanel({ speakKid: st.tab === 'cards' });
    };
  });
  const closeBtn = root.querySelector('#sd-close-btn');
  if (closeBtn) closeBtn.onclick = () => close();

  const sdRay = new THREE.Raycaster();
  const sdPtrs = new Map();
  let sdPinch0 = 0;
  let sdDist0 = st.distGoal;
  let dragging = false;
  let panMode = false;
  let downX = 0;
  let downY = 0;
  let lx = 0;
  let ly = 0;

  root.querySelector('#sd-zoom-in')?.addEventListener('click', () => {
    st.distGoal = Math.max(1.4, st.distGoal * 0.78);
  });
  root.querySelector('#sd-zoom-out')?.addEventListener('click', () => {
    st.distGoal = Math.min(26, st.distGoal * 1.25);
  });
  root.querySelector('#sd-cam-reset')?.addEventListener('click', () => {
    resetViewToWhole();
    renderPanel();
  });

  st.canvasEl.addEventListener('contextmenu', (e) => e.preventDefault());
  st.canvasEl.addEventListener('pointerdown', (e) => {
    sdPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (sdPtrs.size === 2) {
      const pts = [...sdPtrs.values()];
      sdPinch0 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      sdDist0 = st.distGoal;
      dragging = false;
      return;
    }
    dragging = true;
    panMode = e.button === 2 || e.shiftKey;
    downX = lx = e.clientX;
    downY = ly = e.clientY;
    st.autoSpin = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (sdPtrs.has(e.pointerId)) sdPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!st.open) return;
    if (sdPtrs.size === 2 && sdPinch0 > 4) {
      const pts = [...sdPtrs.values()];
      const cur = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (cur > 4) st.distGoal = Math.max(1.4, Math.min(26, sdDist0 * (sdPinch0 / cur)));
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - lx;
    const dy = e.clientY - ly;
    if (panMode) {
      const sc = st.distGoal * 0.0022;
      st.targetGoal.x -= Math.cos(st.yaw) * dx * sc;
      st.targetGoal.z += Math.sin(st.yaw) * dx * sc;
      st.targetGoal.y = Math.max(-1, Math.min(10, st.targetGoal.y + dy * sc));
    } else {
      st.yaw -= dx * 0.008;
      st.pitch = Math.max(0.06, Math.min(1.35, st.pitch + dy * 0.006));
    }
    lx = e.clientX;
    ly = e.clientY;
  });
  window.addEventListener('pointerup', (e) => {
    sdPtrs.delete(e.pointerId);
    if (sdPtrs.size < 2) sdPinch0 = 0;
    if (dragging && !panMode && st.open && Math.hypot(e.clientX - downX, e.clientY - downY) < 6 && st.camera && st.activeRig) {
      const r = st.canvasEl.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      sdRay.setFromCamera(ndc, st.camera);
      const hits = sdRay.intersectObjects(st.parts.map((p) => p.obj), false);
      if (hits.length) {
        const nm = hits[0].object?.name;
        if (nm) {
          focusPartByName(nm);
          renderPanel();
        }
      }
    }
    dragging = false;
  });
  window.addEventListener('pointercancel', (e) => {
    sdPtrs.delete(e.pointerId);
    dragging = false;
  });
  st.canvasEl.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      st.distGoal = Math.max(1.4, Math.min(26, st.distGoal * (e.deltaY > 0 ? 1.09 : 0.91)));
    },
    { passive: false }
  );

  if (!st.keyBound) {
    st.keyBound = true;
    window.addEventListener(
      'keydown',
      (e) => {
        if (!st.open) return;
        if (e.code === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          close();
        }
      },
      true
    );
  }
}

function tickStudio(now) {
  if (!st.open) return;
  const dt = Math.min(0.05, Math.max(0.001, (now - (st.lastT || now)) / 1000));
  st.lastT = now;
  if (st.autoSpin) st.yaw += dt * 0.35;

  if (st.renderer && st.scene && st.camera && st.canvasEl) {
    const w = Math.max(100, st.canvasEl.clientWidth || 800);
    const h = Math.max(100, st.canvasEl.clientHeight || 600);
    if (st.canvasEl.width !== w || st.canvasEl.height !== h) {
      st.renderer.setSize(w, h, false);
      st.camera.aspect = w / h;
      st.camera.updateProjectionMatrix();
    }
    st.dist += (st.distGoal - st.dist) * Math.min(1, dt * 8);
    st.target.lerp(st.targetGoal, Math.min(1, dt * 8));
    const rH = st.dist * Math.cos(st.pitch);
    const rV = st.dist * Math.sin(st.pitch);
    st.camera.position.set(st.target.x + Math.sin(st.yaw) * rH, st.target.y + rV, st.target.z + Math.cos(st.yaw) * rH);
    st.camera.lookAt(st.target);
    st.renderer.render(st.scene, st.camera);
  }
  st.rafId = requestAnimationFrame(tickStudio);
}

export function open(machId = 'exc', tab = 'exploded', cardIdx = 0) {
  if (window.EM?.startScreen?.isOpen?.()) window.EM.startScreen.enter({ silent: true });
  disposeKidActive();
  stopVoice();
  st.machId = getMachine(machId) ? machId : listMachines()[0]?.id || 'exc';
  st.tab = ['exploded', 'cards', 'lab', 'stickers'].includes(tab) ? tab : 'exploded';
  if (st.tab !== 'exploded') st.explode = 0;
  st.cardIdx = Math.max(0, Math.min(2, Number(cardIdx) || 0));
  if (!st.open && window.EM?.core?.state) {
    st.prevPaused = !!window.EM.core.state.paused;
    window.EM.core.state.paused = true;
  }
  st.open = true;
  ensureDom();
  if (st.rootEl) {
    st.rootEl.classList.add('is-open');
    ensureRenderer();
    loadStudioModel(st.machId);
    updateTopBar();
    renderPanel({ speakKid: st.tab === 'cards' });
    if (!st.rafId) {
      st.lastT = typeof performance !== 'undefined' ? performance.now() : 0;
      if (typeof requestAnimationFrame !== 'undefined') st.rafId = requestAnimationFrame(tickStudio);
    }
  }
  window.EM?.ui?.syncUi?.(true);
  window.EM?.mobile?.sync?.();
  return getStats();
}

export function close() {
  if (!st.open) return;
  disposeKidActive();
  stopVoice();
  st.open = false;
  if (st.rafId && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(st.rafId);
  st.rafId = 0;
  if (st.rootEl) st.rootEl.classList.remove('is-open');
  if (window.EM?.core?.state) window.EM.core.state.paused = st.prevPaused;
  window.EM?.ui?.syncUi?.(true);
  window.EM?.mobile?.sync?.();
}

export function selectMachine(id) {
  if (!getMachine(id)) return st.machId;
  disposeKidActive();
  stopVoice();
  st.machId = id;
  st.explode = 0;
  if (st.open && st.rootEl) {
    loadStudioModel(id);
    updateTopBar();
    renderPanel({ speakKid: st.tab === 'cards' });
  }
  return st.machId;
}

export function setExplode(v) {
  st.explode = Math.max(0, Math.min(1, Number(v) || 0));
  applyExplodeAndXray();
  if (st.selPart) {
    focusPartByName(st.selPart);
  } else {
    const baseDist = Math.max(8.2, (st.modelSpan || 5) * 1.38);
    st.distGoal = +(baseDist * (1 + st.explode * 0.42)).toFixed(2);
  }
  const valEl = st.panelEl?.querySelector?.('#sd-exp-val');
  if (valEl) valEl.textContent = `${Math.round(st.explode * 100)}%`;
  const slEl = st.panelEl?.querySelector?.('#sd-exp-slider');
  if (slEl) slEl.value = String(Math.round(st.explode * 100));
  return st.explode;
}

export function isOpen() {
  return st.open;
}

export function getStats() {
  return {
    open: st.open,
    machId: st.machId,
    tab: st.tab,
    explode: st.explode,
    dist: st.dist,
    distGoal: st.distGoal,
    selPart: st.selPart,
    partsCount: st.parts.length,
    labsCount: listLabs().length,
    ageMode: getAgeMode(),
    stickerCount: getStickerCount()
  };
}

export const studioDrawer = {
  open,
  close,
  selectMachine,
  setExplode,
  focusPart: focusPartByName,
  resetView: resetViewToWhole,
  isOpen,
  getStats
};
