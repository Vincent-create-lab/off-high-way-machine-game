import * as THREE from 'three';
import { PALETTE, createMaterials } from '../geo/palette.js';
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
.sd-overlay{position:absolute;left:12px;bottom:12px;display:flex;gap:8px;align-items:center;background:var(--ui-ink-65);border:1px solid var(--steel);border-radius:4px;padding:6px 10px;font-size:12px}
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

  const mats = createMaterials(THREE);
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
  st.dist = Math.max(8.2, span * 1.38);

  // Catalog named sub-parts for explosion and inspection (anchor at axle height so parts explode upward & outward, never through the turntable)
  const mCenter = new THREE.Vector3(0, 0.35, 0);
  const pre = `${plugin.id.toUpperCase()}_`;
  const seen = new Set();
  root.traverse((o) => {
    if (o === root || !o.name?.startsWith(pre) || seen.has(o.name)) return;
    if (!o.isMesh && !o.isGroup) return;
    seen.add(o.name);
    const wp = new THREE.Vector3();
    if (o.isMesh && o.geometry && !o.isInstancedMesh) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      o.geometry.boundingBox.getCenter(wp);
      o.localToWorld(wp);
    } else {
      o.getWorldPosition(wp);
    }
    const dir = wp.sub(mCenter);
    if (/WHEEL|TRACK|OUT_/.test(o.name)) dir.y = 0;
    else dir.y = Math.max(0.15, dir.y);
    if (dir.lengthSq() < 0.01) dir.set(0, 1, 0);
    dir.normalize();
    st.parts.push({
      name: o.name,
      obj: o,
      origPos: o.position.clone(),
      origOpacity: o.material?.opacity ?? 1,
      origTransp: !!o.material?.transparent,
      dir
    });
  });

  applyExplodeAndXray();
}

function applyExplodeAndXray() {
  const k = st.explode;
  for (const p of st.parts) {
    // Displace mesh leaf nodes radially so every assembly separates cleanly around the turntable
    if (p.obj.isMesh) {
      p.obj.position.copy(p.origPos).addScaledVector(p.dir, k * 2.15);
    }
    if (p.obj.isMesh && p.obj.material && !/_GLASS$|_INTERIOR$|_FRAME$/.test(p.name)) {
      const wantX = st.xray;
      p.obj.material.transparent = wantX ? true : p.origTransp;
      p.obj.material.opacity = wantX ? 0.34 : p.origOpacity;
      p.obj.material.needsUpdate = true;
    }
  }
}

function drawLabCanvas(cv, mId, val) {
  const ctx = cv?.getContext?.('2d');
  if (!ctx) return;
  const W = cv.width;
  const H = cv.height;
  ctx.fillStyle = PALETTE.UI_INK;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = PALETTE.STEEL;
  ctx.lineWidth = 1;
  for (let x = 40; x < W - 20; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, H - 30);
    ctx.stroke();
  }
  for (let y = 20; y < H - 30; y += 30) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(W - 20, y);
    ctx.stroke();
  }

  let status = '';
  let warn = false;
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (mId === 'exc') {
    const f = +(336 / Math.max(1.5, val)).toFixed(1);
    for (let x = 0; x <= 60; x++) {
      const r = 2.0 + (x / 60) * 3.5;
      const px = 40 + (x / 60) * (W - 70);
      const py = H - 35 - Math.min(1, 336 / r / 180) * (H - 65);
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    status = `半径 ${val.toFixed(1)}m · 斗齿切削力 ${f} kN (src: 教学简化)`;
  } else if (mId === 'loa') {
    const margin = Math.max(0, Math.round(100 - (val / 3.4) * 58));
    warn = margin < 55;
    for (let x = 0; x <= 60; x++) {
      const h = 0.4 + (x / 60) * 3.0;
      const px = 40 + (x / 60) * (W - 70);
      const py = H - 35 - ((100 - (h / 3.4) * 58) / 100) * (H - 65);
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    status = `举升 ${val.toFixed(1)}m · 抗侧翻稳度 ${margin}%${warn ? ' (请降斗慢行!)' : ''} (src: 教学简化)`;
  } else if (mId === 'drl') {
    const risk = Math.min(100, Math.max(0, Math.round((val - 12) * 3.8)));
    warn = risk > 35;
    for (let x = 0; x <= 60; x++) {
      const rpm = 6 + (x / 60) * 30;
      const px = 40 + (x / 60) * (W - 70);
      const py = H - 35 - (Math.min(100, Math.max(0, (rpm - 12) * 3.8)) / 100) * (H - 65);
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    status = `转速 ${val} rpm · 砂层塌孔风险 ${risk}%${warn ? ' (过快易塌孔!)' : ''} (src: 教学简化)`;
  } else if (mId === 'gar') {
    const raw = +(val * 2).toFixed(1);
    const brakeM = +(4.2 + val * 0.75).toFixed(1);
    warn = val >= 9;
    for (let x = 0; x <= 60; x++) {
      const m3 = (x / 60) * 12;
      const px = 40 + (x / 60) * (W - 70);
      const py = H - 35 - ((4.2 + m3 * 0.75) / 15) * (H - 65);
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    status = `压缩 ${val.toFixed(1)}m³ (原垃圾 ${raw}m³) · 制动距离 ${brakeM}m (src: 教学简化)`;
  } else if (mId === 'rol') {
    const comp = Math.min(99, Math.round(52 + val * 8.2));
    warn = val > 6;
    for (let x = 0; x < 10; x++) {
      const p = x + 1;
      const c = Math.min(99, 52 + p * 8.2);
      const px = 44 + x * ((W - 80) / 10);
      const bh = (c / 100) * (H - 65);
      ctx.fillStyle = p > 6 ? PALETTE.UI_WARN : p <= val ? PALETTE.GREEN : PALETTE.STEEL;
      ctx.fillRect(px, H - 35 - bh, 18, bh);
    }
    status = `${val} 遍 · 压实度 ${comp}%${warn ? ' (超过 6 遍易过压开裂!)' : ''} (src: 教学简化)`;
  } else if (mId === 'mix') {
    const slump = Math.max(20, Math.round(180 - val * 2.5));
    warn = val > 35;
    for (let x = 0; x <= 60; x++) {
      const m = (x / 60) * 60;
      const px = 40 + (x / 60) * (W - 70);
      const py = H - 35 - (Math.max(20, 180 - m * 2.5) / 180) * (H - 65);
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    status = `停转 ${val} min · 坍落度 ${slump}mm${warn ? ' (初凝结块风险!)' : ''} (src: 教学简化)`;
  } else if (mId === 'dmp') {
    const stab = Math.max(10, Math.round(100 - Math.max(0, val - 25) * 2.4));
    warn = val > 46;
    for (let x = 0; x <= 60; x++) {
      const a = 5 + (x / 60) * 50;
      const px = 40 + (x / 60) * (W - 70);
      const py = H - 35 - (Math.max(10, 100 - Math.max(0, a - 25) * 2.4) / 100) * (H - 65);
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    status = `举斗 ${val}° · 抗侧翻稳度 ${stab}%${warn ? ' (停稳平地再卸!)' : ''} (src: 教学简化)`;
  } else {
    const rated = +(480 / Math.max(6, val)).toFixed(1);
    const pct = Math.round((12 / rated) * 100);
    warn = pct >= 85;
    for (let x = 0; x <= 60; x++) {
      const r = 8 + (x / 60) * 24;
      const px = 40 + (x / 60) * (W - 70);
      const py = H - 35 - Math.min(1, 480 / r / 60) * (H - 65);
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    status = `幅度 ${val}m · 额定载荷 ${rated}t · 当前 12t 占比 ${pct}%${warn ? ' (接近倾覆!)' : ''} (src: 教学简化)`;
  }

  ctx.fillStyle = warn ? PALETTE.UI_WARN : PALETTE.UI_TEXT;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  const maxW = W - 16;
  if (ctx.measureText(status).width > maxW && status.includes(' (src:')) {
    const [head, tail] = status.split(' (src:');
    ctx.fillText(head, W / 2, H - 19, maxW);
    ctx.fillText('(src:' + tail, W / 2, H - 6, maxW);
  } else {
    ctx.fillText(status, W / 2, H - 11, maxW);
  }
  ctx.textAlign = 'left';
}

function disposeKidActive() {
  if (st.kidDispose) {
    try { st.kidDispose(); } catch (_) {}
    st.kidDispose = null;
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
      .slice(0, 26)
      .map((p) => {
        const sel = p.name === st.selPart ? ' is-sel' : '';
        return `<button type="button" class="sd-part${sel}" data-part="${p.name}"><span>${p.name}</span><span>${p.obj.isMesh ? 'Mesh' : 'Group'}</span></button>`;
      })
      .join('');
    st.panelEl.innerHTML = `
      <div class="sd-card">
        <div class="sd-row"><strong>${meta.zh} (${meta.code})</strong><span class="sd-tag">${meta.massT}t · ${meta.powerKw}kW</span></div>
        <div class="sd-row"><span>3D 爆炸解剖</span><span id="sd-exp-val">${Math.round(st.explode * 100)}%</span></div>
        <input id="sd-exp-slider" class="sd-range" type="range" min="0" max="100" value="${Math.round(st.explode * 100)}" />
        <div class="sd-row">
          <button id="sd-xray-btn" type="button" class="sd-btn${st.xray ? ' is-active' : ''}">透视外壳</button>
          <button id="sd-spin-btn" type="button" class="sd-btn${st.autoSpin ? ' is-active' : ''}">自动旋转</button>
          <button id="sd-reset-btn" type="button" class="sd-btn">一键复位</button>
        </div>
      </div>
      <div class="sd-card">
        <div class="sd-row"><strong>总成节点 (${st.parts.length})</strong><span style="font-size:11px">主场景同源模型</span></div>
        ${partHtml}
      </div>`;
    st.panelEl.querySelector('#sd-exp-slider').oninput = (e) => setExplode(Number(e.target.value) / 100);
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
      st.selPart = '';
      applyExplodeAndXray();
      renderPanel();
    };
    st.panelEl.querySelectorAll('.sd-part').forEach((btn) => {
      btn.onclick = () => {
        st.selPart = btn.dataset.part;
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
    cards.forEach((_, idx) => {
      if (idx === st.cardIdx) window.EM?.score?.markCard?.(mIdx * 3 + idx);
    });
    window.EM?.ui?.syncUi?.(true);
    const kindZh = { principle: '原理', structure: '结构', process: '工序' };
    st.panelEl.innerHTML = cards
      .map(
        (c, idx) => `
      <div class="sd-card${idx === st.cardIdx ? ' is-active' : ''}" data-cidx="${idx}">
        <div class="sd-row"><strong>${c.title}</strong><span class="sd-tag">${kindZh[c.kind] || c.kind}</span></div>
        <div style="font-size:12px;line-height:1.5">${c.body}</div>
        <div style="font-size:11px;color:var(--yellow-lt)">小贴士：${c.fact}</div>
        <div style="font-size:11px;opacity:0.75">${c.src || '数值为教学简化'}</div>
      </div>`
      )
      .join('');
    st.panelEl.querySelectorAll('.sd-card').forEach((el) => {
      el.onclick = () => {
        st.cardIdx = Number(el.dataset.cidx) || 0;
        window.EM?.score?.markCard?.(mIdx * 3 + st.cardIdx);
        window.EM?.ui?.syncUi?.(true);
        renderPanel();
      };
    });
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
        <div class="sd-row"><strong>${lab.title}</strong><span class="sd-tag">2D 实验</span></div>
        <canvas id="sd-lab-cv" width="300" height="210" style="width:100%;height:auto;border:1px solid var(--steel);border-radius:4px"></canvas>
        <div class="sd-row"><span>${lab.label}</span><strong id="sd-lab-val">${v}</strong></div>
        <input id="sd-lab-slider" class="sd-range" type="range" min="${lab.min}" max="${lab.max}" step="${lab.step}" value="${v}" />
      </div>`;
    const cv = st.panelEl.querySelector('#sd-lab-cv');
    drawLabCanvas(cv, st.machId, v);
    st.panelEl.querySelector('#sd-lab-slider').oninput = (e) => {
      const nv = Number(e.target.value);
      st.labVals[st.machId] = nv;
      const valEl = st.panelEl.querySelector('#sd-lab-val');
      if (valEl) valEl.textContent = String(nv);
      drawLabCanvas(cv, st.machId, nv);
    };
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
        <div class="sd-overlay"><span>拖拽旋转 · 滚轮缩放 · Esc 返回</span></div>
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
      updateTopBar();
      renderPanel({ speakKid: st.tab === 'cards' });
    };
  });
  const closeBtn = root.querySelector('#sd-close-btn');
  if (closeBtn) closeBtn.onclick = () => close();

  let dragging = false;
  let lx = 0;
  let ly = 0;
  st.canvasEl.addEventListener('pointerdown', (e) => {
    dragging = true;
    lx = e.clientX;
    ly = e.clientY;
    st.autoSpin = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging || !st.open) return;
    st.yaw -= (e.clientX - lx) * 0.008;
    st.pitch = Math.max(0.08, Math.min(1.25, st.pitch + (e.clientY - ly) * 0.006));
    lx = e.clientX;
    ly = e.clientY;
  });
  window.addEventListener('pointerup', () => {
    dragging = false;
  });
  st.canvasEl.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      st.dist = Math.max(3.5, Math.min(18, st.dist * (e.deltaY > 0 ? 1.08 : 0.92)));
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
    const cy = 2.0;
    const rH = st.dist * Math.cos(st.pitch);
    const rV = st.dist * Math.sin(st.pitch);
    st.camera.position.set(Math.sin(st.yaw) * rH, cy + rV, Math.cos(st.yaw) * rH);
    st.camera.lookAt(0, cy, 0);
    st.renderer.render(st.scene, st.camera);
  }
  st.rafId = requestAnimationFrame(tickStudio);
}

export function open(machId = 'exc', tab = 'exploded', cardIdx = 0) {
  disposeKidActive();
  stopVoice();
  st.machId = getMachine(machId) ? machId : listMachines()[0]?.id || 'exc';
  st.tab = ['exploded', 'cards', 'lab', 'stickers'].includes(tab) ? tab : 'exploded';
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
  isOpen,
  getStats
};
