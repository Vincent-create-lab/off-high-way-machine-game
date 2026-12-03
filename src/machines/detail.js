import { PALETTE } from '../geo/palette.js';

const DT_SPECS = {
  exc: { v2Model: true, p: 'turret', ex: [0.76, 2.07, 1.46], ao: [3.3, 5.1, 0.15] },
  loa: { v2Model: true, p: 'root', ex: [0.56, 2.88, 2.18], ao: [3.1, 5.9, 0.35] },
  drl: { v2Model: true, p: 'turret', ex: [0.82, 2.32, 1.74], ao: [3.6, 5.5, 0.25] },
  gar: { v2Model: true, p: 'root', ex: [0.92, 2.98, -1.28], ao: [3.2, 8.2, 0.15] },
  rol: { v2Model: true, p: 'root', ex: [0.56, 2.74, 2.12], ao: [2.9, 5.7, 0.25] },
  crn: { v2Model: true, p: 'turret', ex: [0.78, 1.92, 1.30], ao: [3.5, 9.0, 0.1] },
  mix: { v2Model: true, p: 'root', ex: [-0.72, 3.22, -1.32], ao: [3.2, 8.2, 0.1] },
  dmp: { v2Model: true, p: 'root', ex: [-0.76, 3.34, -1.62], ao: [3.4, 8.8, 0.1] }
};

const dtSt = {
  done: false,
  added: 0,
  t: 0,
  smokeAcc: 0,
  steamAcc: 0,
  exIdx: 0,
  aoMat: null,
  beacons: [],
  taillights: [],
  headlights: [],
  exhausts: [],
  tmpV: null
};

function dtGetAoMat(THREE) {
  if (dtSt.aoMat) return dtSt.aoMat;
  const c = new THREE.Color(PALETTE.INK_BROWN);
  const rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
  const cv = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (!cv) return null;
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d');
  const grd = ctx.createRadialGradient(32, 32, 6, 32, 32, 31);
  grd.addColorStop(0, `rgba(${rgb},0.46)`);
  grd.addColorStop(0.58, `rgba(${rgb},0.22)`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  dtSt.aoMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  return dtSt.aoMat;
}

function dtAddMachine(THREE, id, s) {
  const rig = window.EM.machines[id]?.getRig?.();
  if (!rig) return;
  const par = s.p === 'turret' && rig.turret ? rig.turret : rig.root;
  const pre = id.toUpperCase();
  const mBcn = new THREE.MeshBasicMaterial({ color: PALETTE.YELLOW_LT });
  const mTail = new THREE.MeshBasicMaterial({ color: PALETTE.RUST_DK });
  const mHead = new THREE.MeshBasicMaterial({ color: PALETTE.SKY_LOW });

  const aoMat = s.ao ? dtGetAoMat(THREE) : null;
  if (aoMat && s.ao) {
    const aoGeo = new THREE.PlaneGeometry(s.ao[0], s.ao[1]);
    aoGeo.rotateX(-Math.PI * 0.5);
    const aoM = new THREE.Mesh(aoGeo, aoMat);
    aoM.name = `${pre}_AO_SKIRT`;
    aoM.position.set(0, 0.028, s.ao[2]);
    aoM.castShadow = false;
    aoM.receiveShadow = false;
    aoM.renderOrder = -1;
    rig.root.add(aoM);
    dtSt.added++;
  }

  rig.root.traverse((o) => {
    if (!o.isMesh) return;
    const nm = o.name || '';
    if (/_BEACON$/.test(nm)) o.material = mBcn;
    else if (/_TAILLIGHTS$/.test(nm)) o.material = mTail;
    else if (/_HEADLIGHTS$|_WORK_LIGHTS$/.test(nm)) o.material = mHead;
  });

  dtSt.beacons.push({
    id,
    mat: mBcn,
    idx: dtSt.beacons.length,
    cA: new THREE.Color(PALETTE.YELLOW_LT),
    cB: new THREE.Color(PALETTE.UI_WARN)
  });
  dtSt.taillights.push({ id, mat: mTail });
  dtSt.headlights.push({ id, mat: mHead });
  dtSt.exhausts.push({ id, parent: par, pos: s.ex });
}

function dtStep(dt) {
  if (!dtSt.done) return;
  const d = Math.min(0.05, Math.max(0, dt || 0));
  dtSt.t += d;
  dtSt.smokeAcc += d;
  dtSt.steamAcc += d;
  const w = window.EM.render?.getStats?.()?.weather || 'sunny';
  const tailOn = w === 'rain' || w === 'dust';
  for (const tl of dtSt.taillights) tl.mat.color.set(tailOn ? PALETTE.UI_WARN : PALETTE.RUST_DK);
  for (const hl of dtSt.headlights) hl.mat.color.set(tailOn ? PALETTE.YELLOW_LT : PALETTE.SKY_LOW);
  for (const b of dtSt.beacons) {
    const st = window.EM.machines[b.id]?.getState?.();
    const isP = st?.ctrlMode === 'PLAYER';
    const act = isP || (st?.stage && st.stage !== 'IDLE' && st.stage !== 'RETURN');
    const hz = isP ? 6.8 : act ? 3.6 : 1.6;
    const k = 0.5 + 0.5 * Math.sin(dtSt.t * hz + b.idx);
    b.mat.color.copy(b.cA).lerp(b.cB, k > 0.5 ? 1 : 0);
  }
  if (dtSt.smokeAcc >= 0.38 && dtSt.exhausts.length && dtSt.tmpV && window.EM.phys?.spawnFX) {
    dtSt.smokeAcc = 0;
    const ex = dtSt.exhausts[dtSt.exIdx++ % dtSt.exhausts.length];
    const st = window.EM.machines[ex.id]?.getState?.();
    if (st?.ctrlMode === 'PLAYER' || (st?.stage && st.stage !== 'IDLE' && st.stage !== 'RETURN')) {
      ex.parent.localToWorld(dtSt.tmpV.set(ex.pos[0], ex.pos[1], ex.pos[2]));
      window.EM.phys.spawnFX(
        dtSt.tmpV.x,
        dtSt.tmpV.y,
        dtSt.tmpV.z,
        (Math.random() - 0.5) * 0.22,
        0.72 + Math.random() * 0.32,
        (Math.random() - 0.5) * 0.22,
        1.05,
        0.65,
        -0.32,
        'CONCRETE'
      );
    }
  }
  if (dtSt.steamAcc >= 0.14 && dtSt.exhausts.length && dtSt.tmpV && window.EM.phys?.spawnFX) {
    dtSt.steamAcc = 0;
    for (const ex of dtSt.exhausts) {
      if ((window.EM.machines[ex.id]?.getStats?.()?.heat || 0) > 85) {
        ex.parent.localToWorld(dtSt.tmpV.set(ex.pos[0], ex.pos[1], ex.pos[2]));
        for (let i = 0; i < 2; i++) {
          window.EM.phys.spawnFX(
            dtSt.tmpV.x + (Math.random() - 0.5) * 0.22,
            dtSt.tmpV.y + 0.08,
            dtSt.tmpV.z + (Math.random() - 0.5) * 0.22,
            (Math.random() - 0.5) * 0.48,
            1.35 + Math.random() * 0.65,
            (Math.random() - 0.5) * 0.48,
            1.25,
            1.45,
            -0.55,
            'CLOUD'
          );
        }
      }
    }
  }
}

function dtEnhanceAll(THREE) {
  if (dtSt.done || !THREE) return { enhanced: 0, added: 0 };
  dtSt.done = true;
  dtSt.added = 0;
  dtSt.tmpV = new THREE.Vector3();
  dtSt.beacons = [];
  dtSt.taillights = [];
  dtSt.headlights = [];
  dtSt.exhausts = [];
  let enhanced = 0;
  for (const [id, spec] of Object.entries(DT_SPECS)) {
    if (window.EM.machines[id]?.getRig?.()) {
      dtAddMachine(THREE, id, spec);
      enhanced++;
    }
  }
  const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
  if (hm) hm.dataset.detailState = JSON.stringify({ enhanced, addedNodes: dtSt.added, beacons: dtSt.beacons.length });
  return { enhanced, addedNodes: dtSt.added };
}

function dtSetQualityTier(tier) {
  const isHigh = tier === 'high';
  const sel = window.EM?.selectedId || 'exc';
  const microBgRe =
    /_(DECALS|INTERIOR|HOSES|BEACON|WIPER|WIPERS|MIRROR|MIRRORS|HEADLIGHTS|TAILLIGHTS|WORK_LIGHTS|BOOM_LUGS|BUCKET_EARS|DRUM_END|SCRAPER|HOPPER_TRIM|TRACK_HUBS)(?:_|$)|_CYL_.*_RODS?$/;
  for (const id of Object.keys(DT_SPECS)) {
    const rig = window.EM?.machines?.[id]?.getRig?.();
    if (!rig?.root) continue;
    rig.root.traverse((o) => {
      if (!o.isMesh || !o.name) return;
      if (/_AO_SKIRT$/.test(o.name)) {
        o.visible = isHigh;
      } else if (microBgRe.test(o.name)) {
        o.visible = isHigh || id === sel;
      }
    });
  }
  return tier;
}

export const detailApi = {
  init: dtEnhanceAll,
  step: dtStep,
  setQualityTier: dtSetQualityTier,
  getStats: () => ({ done: dtSt.done, count: dtSt.exhausts.length })
};
