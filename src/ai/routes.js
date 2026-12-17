import * as THREE from 'three';
import { PALETTE } from '../geo/palette.js';
import { SUPERMARKET_JOURNEYS, SUPERMARKET_ZONES } from '../projects/supermarket/index.js';
import { getMachineMeta } from '../registries/machineRegistry.js';

const rtSt = {
  mounted: false,
  scene: null,
  group: null,
  line: null,
  arrows: [],
  curRing: null,
  curBeacon: null,
  nextRing: null,
  hudEl: null,
  doneBarEl: null,
  activeId: '',
  phaseIdx: 0,
  steps: [],
  stepIdx: 0,
  rounds: 0,
  pulseT: 0,
  baseline: {},
  hooked: false,
  doneDismissed: false
};

function getAnchor(id, phaseIdx) {
  const j = SUPERMARKET_JOURNEYS[phaseIdx] || SUPERMARKET_JOURNEYS[0];
  const z = SUPERMARKET_ZONES[id] || { hx: 0, hz: 0 };
  const wp = j?.[id]?.wp;
  return wp ? [wp[0], wp[1]] : [z.hx || 0, z.hz || 0];
}

function clampGroundPt(x, z, allowWest = false, allowEast = false) {
  const minX = allowWest ? -56.0 : -33.5;
  const maxX = allowEast ? 56.0 : 33.5;
  const bz = 31.5;
  return [Math.max(minX, Math.min(maxX, x)), Math.max(-bz, Math.min(bz, z))];
}

function buildRouteSteps(id, phaseIdx) {
  const [ax, az] = getAnchor(id, phaseIdx);
  if (id === 'loa') {
    if (phaseIdx <= 2) {
      const [p1x, p1z] = clampGroundPt(-13.0, 2.5);
      const [p2x, p2z] = clampGroundPt(-13.0, 13.5);
      return [
        { kind: 'drive', x: p1x, z: p1z, r: 3.6, label: '驶入主体基坑土方接驳点' },
        { kind: 'action', x: p1x, z: p1z, r: 4.8, key: 'scoop', label: '按 空格 铲满基坑开挖土方' },
        { kind: 'drive', x: p2x, z: p2z, r: 3.8, label: '运往土方装车区靠近运沙车' },
        { kind: 'action', x: p2x, z: p2z, r: 4.8, key: 'dump', label: '按 空格 把土方装上运沙车' }
      ];
    }
    const [p1x, p1z] = clampGroundPt(-10.5, 22.8);
    const [p2x, p2z] = clampGroundPt(3.0, 4.2);
    return [
      { kind: 'drive', x: p1x, z: p1z, r: 3.6, label: '驶入原材料·砂石料场取料' },
      { kind: 'action', x: p1x, z: p1z, r: 4.8, key: 'scoop', label: '按 空格 铲满原材料砂石' },
      { kind: 'drive', x: p2x, z: p2z, r: 3.8, label: '沿路线运至超市主体垫层区' },
      { kind: 'action', x: p2x, z: p2z, r: 4.8, key: 'dump', label: '按 空格 摊铺卸料完成本轮' }
    ];
  }
  if (id === 'gar') {
    const [b1x, b1z] = clampGroundPt(phaseIdx >= 4 && phaseIdx <= 5 ? 18.5 : -20.0, phaseIdx >= 4 && phaseIdx <= 5 ? 3.5 : -3.5);
    const [w1x, w1z] = clampGroundPt(-25.5, 15.5);
    const [g1x, g1z] = clampGroundPt(-34.0, 7.0, true);
    const [c1x, c1z] = clampGroundPt(-53.5, 1.5, true);
    return [
      { kind: 'drive', x: b1x, z: b1z, r: 3.8, label: '驶入超市主体边沿收集建渣' },
      { kind: 'action', x: b1x, z: b1z, r: 4.8, key: 'pack', label: '按 F 展开后斗 · 空格 压实装车' },
      { kind: 'drive', x: w1x, z: w1z, r: 3.8, label: '开往废料中转区补装压实' },
      { kind: 'drive', x: g1x, z: g1z, r: 4.0, label: '经洗车槽出西大门（自动抬杆）' },
      { kind: 'drive', x: c1x, z: c1z, r: 4.2, label: '驶入城西城市边缘垃圾转运站' },
      { kind: 'action', x: c1x, z: c1z, r: 7.5, key: 'garCity', label: '按 空格 在垃圾转运站完成倾倒' }
    ];
  }
  if (id === 'rol') {
    const laneZ = phaseIdx >= 3 ? (phaseIdx === 6 ? 4.4 : 4.0) : (phaseIdx === 2 ? 6.2 : 8.5);
    const [x0, z0] = clampGroundPt(phaseIdx === 2 ? 13.5 : -9.0, laneZ);
    const [x1, z1] = clampGroundPt(phaseIdx === 2 ? 23.0 : 12.0, laneZ);
    return [
      { kind: 'drive', x: x0, z: z0, r: 3.6, label: '驶入主体前压实带起点（按 V 开振动）' },
      { kind: 'drive', x: x1, z: z1, r: 3.6, requireVib: true, label: '保持振动碾压至终点平整路面' },
      { kind: 'drive', x: x0, z: Math.min(12.0, z0 + 1.8), r: 3.6, label: '换行回压至起点完成一遍' }
    ];
  }
  if (id === 'mix') {
    const [lx, lz] = clampGroundPt(20.5, -31.0);
    const [px, pz] = clampGroundPt(phaseIdx >= 3 ? 25.0 : 19.5, phaseIdx >= 3 ? -6.5 : -2.5);
    const steps = [
      { kind: 'drive', x: lx, z: lz, r: 3.8, label: '驶入东北角原材料·商砼搅拌站接料' },
      { kind: 'drive', x: px, z: pz, r: 3.8, label: '沿主环道开往超市主体浇筑位' },
      { kind: 'action', x: px, z: pz, r: 5.0, key: 'pour', label: '按 F 展溜槽 · 长按空格浇筑主体' }
    ];
    if (phaseIdx >= 2 && phaseIdx <= 6) {
      const [gx, gz] = clampGroundPt(34.5, 4.5, false, true);
      const [sx, sz] = clampGroundPt(53.5, 1.5, false, true);
      steps.push(
        { kind: 'drive', x: gx, z: gz, r: 4.2, label: '经东材料道闸驶出工地（自动抬杆）' },
        { kind: 'drive', x: sx, z: sz, r: 4.5, label: '驶入城东城市建材与商砼补给站' },
        { kind: 'action', x: sx, z: sz, r: 7.5, key: 'mixCity', label: '按 空格 在补给站完成商砼补料' }
      );
    }
    return steps;
  }
  if (id === 'dmp') {
    if (phaseIdx <= 2) {
      const [yx, yz] = clampGroundPt(-14.5, 13.5);
      const [dx, dz] = clampGroundPt(-25.5, 15.5);
      return [
        { kind: 'drive', x: yx, z: yz, r: 3.8, label: '驶入土方装车区配合装载机装渣' },
        { kind: 'drive', x: dx, z: dz, r: 3.8, label: '沿路线把基坑余土运往废料中转区' },
        { kind: 'action', x: dx, z: dz, r: 5.0, key: 'tip', label: '按 R 举斗 · 长按空格卸入废料区' }
      ];
    }
    const [yx, yz] = clampGroundPt(-10.5, 22.8);
    const [dx, dz] = clampGroundPt(3.0, 4.2);
    const [gx, gz] = clampGroundPt(34.5, 4.5, false, true);
    const [sx, sz] = clampGroundPt(53.5, 1.5, false, true);
    return [
      { kind: 'drive', x: yx, z: yz, r: 3.8, label: '驶入原材料·砂石料场装沙' },
      { kind: 'drive', x: dx, z: dz, r: 3.8, label: '沿路线运沙至超市主体垫层区' },
      { kind: 'action', x: dx, z: dz, r: 5.0, key: 'tip', label: '按 R 举斗 · 长按空格卸沙供压实' },
      { kind: 'drive', x: gx, z: gz, r: 4.2, label: '经东材料道闸驶出工地（自动抬杆）' },
      { kind: 'drive', x: sx, z: sz, r: 4.5, label: '驶入城东城市建材补给站装砂石' },
      { kind: 'action', x: sx, z: sz, r: 7.5, key: 'dmpCity', label: '按 空格 在补给站装满砂石骨料' }
    ];
  }
  if (id === 'exc') {
    const [wx, wz] = clampGroundPt(ax, az);
    const [digX, digZ] = clampGroundPt(wx, wz - 3.6);
    const [dmpX, dmpZ] = clampGroundPt(-13.0, 2.5);
    return [
      { kind: 'drive', x: wx, z: wz, r: 3.8, label: '驶入超市主体基坑边沿工位' },
      { kind: 'action', x: digX, z: digZ, r: 6.5, key: 'excDig', label: '下斗深入主体基坑挖满一斗土' },
      { kind: 'action', x: dmpX, z: dmpZ, r: 7.5, key: 'excDump', label: '回转平台卸土到接驳堆点供装载机' }
    ];
  }
  if (id === 'drl') {
    const [p1x, p1z] = clampGroundPt(18.5, -1.65);
    const [p2x, p2z] = clampGroundPt(23.8, -1.65);
    return [
      { kind: 'drive', x: p1x, z: p1z, r: 4.0, label: '驾驶钻机驶入超市主体东侧桩位' },
      { kind: 'action', x: p1x, z: p1z, r: 5.0, key: 'drlDown', label: '按 E 旋钻 + W 下钻成孔' },
      { kind: 'action', x: p1x, z: p1z, r: 5.0, key: 'drlUp', label: '按 R 提钻清渣成桩（联动搅拌车）' },
      { kind: 'drive', x: p2x, z: p2z, r: 4.0, label: '收钻移位至下一根主体承重桩位' }
    ];
  }
  // crn
  const [cx, cz] = clampGroundPt(ax, az);
  const [pickX, pickZ] = clampGroundPt(cx, cz);
  const [placeX, placeZ] = clampGroundPt(cx - 1.5, cz - 2.0);
  return [
    { kind: 'drive', x: cx, z: cz, r: 4.5, label: '收腿驾驶起重机至超市主体吊装工位' },
    { kind: 'action', x: cx, z: cz, r: 6.5, key: 'crnLegs', label: '按 X 展开四条支腿稳固机身' },
    { kind: 'action', x: pickX, z: pickZ, r: 8.5, key: 'crnPick', label: 'A/D 回转对准料堆，按 空格 挂钩起吊' },
    { kind: 'action', x: placeX, z: placeZ, r: 9.5, key: 'crnPlace', label: '转臂至超市主体上方按 空格 落钩安装' }
  ];
}

function snapBaseline(id) {
  const m = window.EM?.machines?.[id];
  const st = m?.getState?.() || {};
  const met = m?.getMetrics?.() || {};
  return {
    m3Dug: Number(met.m3Dug || 0),
    m3Dumped: Number(met.m3Dumped || 0),
    loads: Number(met.loads ?? met.loadsDone ?? 0),
    stopsDone: Number(st.stopsDone || 0),
    pilesDone: Number(st.pilesDone || 0),
    beamsPlaced: Number(st.beamsPlaced || 0),
    pouredTotal: Number(st.pouredTotal || 0),
    dumpedTotal: Number(st.dumpedTotal || 0),
    citySupplied: Number(window.EM?.workflow?.getStats?.()?.citySupplied || 0)
  };
}

function groundH(x, z) {
  return window.EM?.world?.sampleHeight ? window.EM.world.sampleHeight(x, z) : 0;
}

function ensureVisuals() {
  if (rtSt.group || !rtSt.scene) return;
  const grp = new THREE.Group();
  grp.name = 'PLAYER_ROUTE_GROUP';
  grp.visible = false;

  const lineGeo = new THREE.BufferGeometry();
  const lineMat = new THREE.LineBasicMaterial({ color: PALETTE.YELLOW_LT, transparent: true, opacity: 0.92 });
  const line = new THREE.Line(lineGeo, lineMat);
  line.name = 'ROUTE_PATH_LINE';
  grp.add(line);

  const curRing = new THREE.Mesh(
    new THREE.RingGeometry(1.65, 2.35, 32),
    new THREE.MeshBasicMaterial({ color: PALETTE.YELLOW_LT, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  curRing.rotation.x = -Math.PI * 0.5;
  curRing.name = 'ROUTE_CUR_RING';
  grp.add(curRing);

  const curBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.45, 2.6, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: PALETTE.YELLOW, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
  );
  curBeacon.name = 'ROUTE_CUR_BEACON';
  grp.add(curBeacon);

  const nextRing = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.55, 24),
    new THREE.MeshBasicMaterial({ color: PALETTE.GREEN, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
  );
  nextRing.rotation.x = -Math.PI * 0.5;
  nextRing.name = 'ROUTE_NEXT_RING';
  grp.add(nextRing);

  const arrows = [];
  const aGeo = new THREE.ConeGeometry(0.45, 1.05, 4);
  aGeo.rotateX(Math.PI * 0.5);
  const aMat = new THREE.MeshBasicMaterial({ color: PALETTE.YELLOW_LT, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 6; i++) {
    const arr = new THREE.Mesh(aGeo, aMat);
    arr.visible = false;
    arr.name = `ROUTE_ARROW_${i}`;
    grp.add(arr);
    arrows.push(arr);
  }

  rtSt.scene.add(grp);
  rtSt.group = grp;
  rtSt.line = line;
  rtSt.curRing = curRing;
  rtSt.curBeacon = curBeacon;
  rtSt.nextRing = nextRing;
  rtSt.arrows = arrows;
}

function ensureHud() {
  if (typeof document === 'undefined' || !document.body) return;
  if (!rtSt.hudEl) {
    const d = document.createElement('div');
    d.id = 'hud-route-guide';
    d.className = 'hud-panel';
    document.body.appendChild(d);
    rtSt.hudEl = d;
  }
  if (!rtSt.doneBarEl) {
    const b = document.createElement('div');
    b.id = 'hud-route-done';
    b.className = 'hud-panel';
    b.style.cssText = 'display:none;position:fixed;left:50%;bottom:54px;transform:translateX(-50%);z-index:42;padding:7px 12px;border:2px solid var(--green);border-radius:6px;background:var(--ui-plate);color:var(--ui-text);font-size:12px;align-items:center;gap:8px;max-width:92vw;flex-wrap:wrap;justify-content:center';
    b.innerHTML = '<span style="color:var(--yellow-lt);font-weight:700">本机当前工序配额已达成！</span>'
      + '<button id="rt-free-btn" type="button" class="hud-btn" style="padding:3px 9px;font-size:11px">继续自由作业</button>'
      + '<button id="rt-next-btn" type="button" class="hud-btn" style="padding:3px 9px;font-size:11px;background:var(--yellow);color:var(--ink-brown)">一键接管下一主力机</button>';
    document.body.appendChild(b);
    const freeBtn = b.querySelector('#rt-free-btn');
    if (freeBtn) {
      freeBtn.onclick = () => {
        rtSt.doneDismissed = true;
        b.style.display = 'none';
      };
    }
    const nextBtn = b.querySelector('#rt-next-btn');
    if (nextBtn) {
      nextBtn.onclick = () => {
        b.style.display = 'none';
        const nextId = window.EM?.ai?.getNextWorkMachine?.(rtSt.activeId) || 'loa';
        window.EM?.takeoverMachine?.(nextId);
      };
    }
    rtSt.doneBarEl = b;
  }
}

function updateVisuals(dt = 0) {
  if (!rtSt.group) return;
  const active = !!(rtSt.activeId && rtSt.steps.length && window.EM?.core?.state?.mode === 'Operating' && !window.EM?.inspect?.isCab?.());
  rtSt.group.visible = active;
  if (!active) {
    if (rtSt.hudEl) rtSt.hudEl.style.display = 'none';
    return;
  }

  rtSt.pulseT += dt;
  const cur = rtSt.steps[rtSt.stepIdx] || rtSt.steps[0];
  const nxt = rtSt.steps[(rtSt.stepIdx + 1) % rtSt.steps.length];
  const gyCur = groundH(cur.x, cur.z);
  const pulse = 1 + Math.sin(rtSt.pulseT * 5) * 0.1;

  rtSt.curRing.position.set(cur.x, gyCur + 0.14, cur.z);
  rtSt.curRing.scale.set(pulse, pulse, 1);
  rtSt.curRing.material.color.set(cur.kind === 'drive' ? PALETTE.YELLOW_LT : PALETTE.GREEN);

  rtSt.curBeacon.position.set(cur.x, gyCur + 1.4, cur.z);
  rtSt.curBeacon.material.color.set(cur.kind === 'drive' ? PALETTE.YELLOW : PALETTE.GREEN);
  rtSt.curBeacon.material.opacity = 0.25 + Math.sin(rtSt.pulseT * 4) * 0.1;

  if (nxt && nxt !== cur) {
    rtSt.nextRing.visible = true;
    rtSt.nextRing.position.set(nxt.x, groundH(nxt.x, nxt.z) + 0.12, nxt.z);
  } else {
    rtSt.nextRing.visible = false;
  }

  const mPos = window.EM?.machines?.[rtSt.activeId]?.getRig?.()?.root?.position;
  if (mPos) {
    const pts = [];
    const segs = 12;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = mPos.x + (cur.x - mPos.x) * t;
      const z = mPos.z + (cur.z - mPos.z) * t;
      pts.push(new THREE.Vector3(x, groundH(x, z) + 0.22, z));
    }
    rtSt.line.geometry.dispose();
    rtSt.line.geometry = new THREE.BufferGeometry().setFromPoints(pts);

    const dist = Math.hypot(cur.x - mPos.x, cur.z - mPos.z);
    const yaw = Math.atan2(cur.x - mPos.x, cur.z - mPos.z);
    const flowOffset = (rtSt.pulseT * 0.65) % 1;
    rtSt.arrows.forEach((arr, idx) => {
      if (dist < 2.2) {
        arr.visible = false;
        return;
      }
      const f = ((idx / rtSt.arrows.length) + flowOffset) % 1;
      const t = 0.12 + f * 0.76;
      const ax = mPos.x + (cur.x - mPos.x) * t;
      const az = mPos.z + (cur.z - mPos.z) * t;
      arr.visible = true;
      arr.position.set(ax, groundH(ax, az) + 0.28, az);
      arr.rotation.set(0, yaw, 0);
    });

    if (rtSt.hudEl) {
      const distTxt = cur.kind === 'drive' ? `（距 ${dist.toFixed(1)}m）` : '';
      const meta = getMachineMeta(rtSt.activeId);
      rtSt.hudEl.textContent = `🎯 ${meta?.zh || rtSt.activeId} 任务 · 步骤 ${rtSt.stepIdx + 1}/${rtSt.steps.length}：${cur.label}${distTxt}`;
      rtSt.hudEl.style.display = 'block';
    }
  }
}

function advanceStep() {
  const cur = rtSt.steps[rtSt.stepIdx];
  const mPos = window.EM?.machines?.[rtSt.activeId]?.getRig?.()?.root?.position;
  if (mPos) {
    for (let i = 0; i < 6; i++) {
      window.EM?.phys?.spawnFX?.(mPos.x, mPos.y + 0.8, mPos.z, (Math.random() - 0.5) * 2.5, 1.8 + Math.random(), (Math.random() - 0.5) * 2.5, 0.9, 1.3, 4.5, 'YELLOW_LT');
    }
  }
  rtSt.stepIdx++;
  if (rtSt.stepIdx >= rtSt.steps.length) {
    rtSt.stepIdx = 0;
    rtSt.rounds++;
    window.EM?.audio?.playSfx?.('fanfare');
    window.EM?.core?.emit?.('player:process', { kind: 'route-round', machine: rtSt.activeId, work: 28 });
    window.EM?.ai?.creditJourney?.(rtSt.activeId, 1.5, 'player');
    const meta = getMachineMeta(rtSt.activeId);
    window.EM?.toast?.(`✅ ${meta?.zh || rtSt.activeId} 完成第 ${rtSt.rounds} 轮任务路线！工量大幅推进`, 2800);
    window.EM?.audio?.speak?.(`太棒了，${meta?.zh || rtSt.activeId}顺利完成了这一轮协同任务！`, { pri: 2, key: `route:${rtSt.activeId}:${rtSt.rounds}` });
  } else {
    window.EM?.audio?.playSfx?.('card');
    if (cur) window.EM?.toast?.(`✓ 已完成：${cur.label}`, 1600);
  }
  rtSt.baseline = snapBaseline(rtSt.activeId);
  updateVisuals(0);
}

function checkStepCompletion() {
  if (!rtSt.activeId || !rtSt.steps.length) return;
  if (window.EM?.core?.state?.mode !== 'Operating') return;
  const m = window.EM?.machines?.[rtSt.activeId];
  const st = m?.getState?.() || {};
  const met = m?.getMetrics?.() || {};
  const p = m?.getRig?.()?.root?.position;
  if (!p || st.ctrlMode !== 'PLAYER') return;

  const cur = rtSt.steps[rtSt.stepIdx];
  if (!cur) return;
  const dist = Math.hypot(cur.x - p.x, cur.z - p.z);
  const b = rtSt.baseline;

  if (cur.kind === 'drive') {
    if (cur.requireVib && !st.vibOn) return;
    if (dist <= cur.r) advanceStep();
    return;
  }

  // Action checkpoints
  if (cur.key === 'scoop' && (Number(met.loads ?? met.loadsDone ?? 0) > b.loads || (st.loadM3 || 0) >= 1.8)) {
    advanceStep();
  } else if (cur.key === 'dump' && ((Number(met.loads ?? met.loadsDone ?? 0) > b.loads) || (st.loadM3 || 0) <= 0.25)) {
    advanceStep();
  } else if (cur.key === 'pack' && (Number(st.stopsDone || 0) > b.stopsDone || (st.packedM3 || 0) >= 2.5)) {
    advanceStep();
  } else if (cur.key === 'garCity' && (Number(st.stopsDone || 0) > b.stopsDone || (st.packedM3 || 0) <= 0.2)) {
    advanceStep();
  } else if (cur.key === 'pour' && Number(st.pouredTotal || 0) - b.pouredTotal >= 1.5) {
    advanceStep();
  } else if (cur.key === 'tip' && Number(st.dumpedTotal || 0) - b.dumpedTotal >= 2.0) {
    advanceStep();
  } else if (cur.key === 'excDig' && (Number(met.m3Dug || 0) - b.m3Dug >= 0.45 || (st.loadM3 || 0) >= 0.65)) {
    advanceStep();
  } else if (cur.key === 'excDump' && Number(met.m3Dumped || 0) - b.m3Dumped >= 0.4) {
    advanceStep();
  } else if (cur.key === 'drlDown' && (st.holeDepth || 0) >= 10) {
    advanceStep();
  } else if (cur.key === 'drlUp' && (Number(st.pilesDone || 0) > b.pilesDone || ((st.holeDepth || 0) <= 0.5 && b.pilesDone < Number(st.pilesDone || 0)))) {
    advanceStep();
  } else if (cur.key === 'crnLegs' && (st.outriggers || 0) >= 0.95) {
    advanceStep();
  } else if (cur.key === 'crnPick' && (st.loadT || 0) > 1.0) {
    advanceStep();
  } else if (cur.key === 'crnPlace' && Number(st.beamsPlaced || 0) > b.beamsPlaced) {
    advanceStep();
  } else if ((cur.key === 'mixCity' || cur.key === 'dmpCity') && Number(window.EM?.workflow?.getStats?.()?.citySupplied || 0) > b.citySupplied) {
    advanceStep();
  }
}

export function startForMachine(id) {
  if (!id) return null;
  ensureHud();
  ensureVisuals();
  rtSt.activeId = id;
  rtSt.phaseIdx = window.EM?.ai?.getPhase?.()?.idx || 0;
  rtSt.steps = buildRouteSteps(id, rtSt.phaseIdx);
  rtSt.stepIdx = 0;
  rtSt.doneDismissed = false;
  rtSt.baseline = snapBaseline(id);
  if (rtSt.doneBarEl) rtSt.doneBarEl.style.display = 'none';
  updateVisuals(0);
  return getRouteState();
}

export function clearRoute() {
  rtSt.activeId = '';
  rtSt.steps = [];
  rtSt.stepIdx = 0;
  if (rtSt.group) rtSt.group.visible = false;
  if (rtSt.hudEl) rtSt.hudEl.style.display = 'none';
  if (rtSt.doneBarEl) rtSt.doneBarEl.style.display = 'none';
}

export function initRoutes(threeMod, scene) {
  rtSt.scene = scene || rtSt.scene;
  if (rtSt.scene) ensureVisuals();
  ensureHud();
  if (!rtSt.hooked && window.EM?.core?.on) {
    rtSt.hooked = true;
    window.EM.core.on('phase:done', () => {
      if (rtSt.activeId && window.EM?.core?.state?.mode === 'Operating') {
        startForMachine(rtSt.activeId);
      }
    });
  }
  return rtSt.group;
}

export function stepRoutes(dt) {
  if (!rtSt.activeId || window.EM?.core?.state?.mode !== 'Operating') {
    if (rtSt.group) rtSt.group.visible = false;
    if (rtSt.hudEl) rtSt.hudEl.style.display = 'none';
    if (rtSt.doneBarEl) rtSt.doneBarEl.style.display = 'none';
    return;
  }
  checkStepCompletion();
  updateVisuals(dt || 0.016);
  if (rtSt.doneBarEl && !rtSt.doneDismissed) {
    const task = window.EM?.ai?.getMachineTask?.(rtSt.activeId);
    const showDone = !!(task && task.done >= task.quota && !window.EM?.score?.isDone?.());
    rtSt.doneBarEl.style.display = showDone ? 'flex' : 'none';
  }
}

export function getRouteState() {
  return {
    activeId: rtSt.activeId,
    phaseIdx: rtSt.phaseIdx,
    stepIdx: rtSt.stepIdx,
    totalSteps: rtSt.steps.length,
    rounds: rtSt.rounds,
    currentStep: rtSt.steps[rtSt.stepIdx] || null,
    steps: rtSt.steps.slice()
  };
}

export const routesApi = {
  init: initRoutes,
  startForMachine,
  clear: clearRoute,
  step: stepRoutes,
  getState: getRouteState
};
