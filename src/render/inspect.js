import * as THREE from 'three';
import { PALETTE } from '../geo/palette.js';
import { studioDrawer } from '../studio/studioDrawer.js';

const IN_SPEC = {
  exc: { title: '21t 液压反铲挖掘机' }, loa: { title: '17t 铰接轮胎装载机' },
  drl: { title: '90t 旋挖成孔钻机' }, gar: { title: '16t 压缩垃圾清运车' },
  rol: { title: '20t 单钢轮振动压路机' }, crn: { title: '48t 全地面汽车起重机' },
  mix: { title: '8m³ 混凝土搅拌运输车' }, dmp: { title: '32t 四轴自卸运沙车' }
};
const inSt = { open: false, cabOn: false, machId: 'exc', cabEl: null, cabRig: null, cabHidden: [], cabParts: {}, dashTex: null, dashCv: null, cabKeys: {}, wipeT: 0, vibT: 0, hooked: false, keysBound: false, tAcc: 0 };

function inOpen(id) {
  const mId = IN_SPEC[id] ? id : (window.EM.selectedId || 'exc');
  inSt.machId = mId;
  studioDrawer.open(mId, 'exploded');
  inSyncDom();
  return inGetStats();
}
function inClose() {
  studioDrawer.close();
  inSyncDom();
}

function inCabMetric(id) {
  const m = window.EM.machines[id], st = m?.getState?.() || {}, met = m?.getMetrics?.() || {};
  if (id === 'exc') return `斗载 ${(st.loadM3 ?? 0).toFixed(2)}m³ · 累计 ${(met.m3Dug ?? 0).toFixed(1)}m³`;
  if (id === 'loa') return `铲载 ${(st.loadM3 ?? 0).toFixed(2)}m³ · 倾角 ${(st.rollDeg ?? 0).toFixed(1)}°`;
  if (id === 'drl') return `孔深 ${(st.holeDepth ?? st.depth ?? 0).toFixed(1)}m · 塌孔风险 ${Math.round(st.collapseRisk ?? 0)}%`;
  if (id === 'gar') return `载重 ${(st.massT ?? 0).toFixed(1)}t · 压实度 ${Math.round((st.density ?? 0.5) * 100)}%`;
  if (id === 'rol') return `振动 ${st.vibOn ? '开启' : '关闭'} · 均压实 ${Math.round(st.avgComp ?? 0)}%`;
  if (id === 'mix') return `载砼 ${(st.loadM3 ?? 0).toFixed(1)}m³ · 溜槽 ${st.chuteDeployed ? '展开' : '收起'}`;
  if (id === 'dmp') return `载沙 ${(st.loadM3 ?? 0).toFixed(1)}m³ · 倾角 ${Math.round(((st.bedAngle ?? 0) * 180) / Math.PI)}°`;
  return `载荷 ${Math.round(st.loadPct ?? 0)}% · 额定 ${(st.ratedT ?? 0).toFixed(1)}t`;
}

function inDrawCabDash(cv, id) {
  const ctx = cv?.getContext?.('2d'), P = window.EM.look?.PALETTE; if (!ctx || !P) return;
  const m = window.EM.machines[id], st = m?.getState?.() || {}, stats = m?.getStats?.() || {}, met = m?.getMetrics?.() || {};
  const hp = window.EM.phys?.getHealth?.()?.[id]?.hp ?? 100;
  const spd = Math.abs(m?.getDebug?.()?.v || 0), rpm = Math.round(850 + spd * 360);
  const w = cv.width || 768, h = cv.height || 220;
  const bar = (x, y, bw, bh, pct, col) => {
    ctx.fillStyle = P.UI_INK; ctx.fillRect(x, y, bw, bh);
    ctx.fillStyle = col; ctx.fillRect(x + 1, y + 1, Math.max(0, (bw - 2) * Math.min(1, Math.max(0, pct))), bh - 2);
    ctx.strokeStyle = P.STEEL; ctx.lineWidth = 1; ctx.strokeRect(x, y, bw, bh);
  };
  ctx.fillStyle = P.UI_INK; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = P.YELLOW; ctx.lineWidth = 4; ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.fillStyle = P.YELLOW_LT; ctx.font = 'bold 19px sans-serif';
  ctx.fillText(`${IN_SPEC[id]?.title || id} · ${st.ctrlMode === 'PLAYER' ? '玩家驾驶' : 'AI 巡航'} · 按 C 退出驾驶舱`, 20, 32);
  ctx.strokeStyle = P.STEEL; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(105, 132, 54, Math.PI * 0.8, Math.PI * 2.2); ctx.stroke();
  ctx.strokeStyle = rpm > 1800 ? P.UI_WARN : P.YELLOW_LT; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(105, 132, 54, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * Math.min(1, (rpm - 700) / 1700))); ctx.stroke();
  ctx.fillStyle = P.UI_TEXT; ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center';
  ctx.fillText(`${rpm}`, 105, 132); ctx.font = '12px monospace'; ctx.fillText('RPM', 105, 152);
  ctx.textAlign = 'left'; ctx.fillStyle = P.UI_PLATE; ctx.fillRect(190, 50, 330, 144); ctx.fillRect(536, 50, 212, 144);
  const stgZh = st.ctrlMode === 'PLAYER' ? '手动作业中' : (IN_STAGE_ZH[st.stage] || '就绪待命');
  ctx.fillStyle = P.YELLOW_LT; ctx.font = 'bold 22px monospace';
  ctx.fillText(`D1 · ${(spd * 3.6).toFixed(1)} km/h`, 206, 78);
  ctx.fillStyle = P.SKY_LOW; ctx.font = '13px sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(stgZh, 506, 76); ctx.textAlign = 'left';
  let warnMsg = '液压正常 · 驻车解除', warnOn = false;
  const heat = Math.round(st.heat ?? stats.heat ?? 0);
  if (id === 'exc') {
    const lm = st.loadM3 ?? 0;
    ctx.fillStyle = P.UI_TEXT; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`斗载 ${lm.toFixed(2)} / 1.20 m³`, 206, 106);
    bar(206, 114, 298, 14, lm / 1.2, P.YELLOW_LT);
    ctx.fillStyle = P.UI_TEXT; ctx.font = '14px sans-serif';
    ctx.fillText(`累计挖方 ${(met.m3Dug ?? 0).toFixed(1)} m³ · 卸料 ${(met.m3Dumped ?? 0).toFixed(1)} m³`, 206, 152);
    ctx.fillText(`液压油温 ${heat}%`, 550, 108);
    bar(550, 116, 184, 14, heat / 100, heat > 85 ? P.UI_WARN : P.GREEN);
    if (heat > 85) { warnOn = true; warnMsg = '油温 >85% 过热警报'; }
  } else if (id === 'loa') {
    const lm = st.loadM3 ?? 0, roll = st.rollDeg ?? 0;
    ctx.fillStyle = P.UI_TEXT; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`铲载 ${lm.toFixed(2)} / 3.00 m³`, 206, 106);
    bar(206, 114, 298, 14, lm / 3.0, P.YELLOW_LT);
    ctx.fillStyle = P.UI_TEXT; ctx.font = '14px sans-serif';
    ctx.fillText(`累计铲运 ${(met.m3Scooped ?? 0).toFixed(1)} m³ · 装载 ${met.loads ?? 0} 次`, 206, 152);
    const tiltWarn = Math.abs(roll) > 10;
    ctx.fillStyle = tiltWarn ? P.UI_WARN : P.UI_TEXT; ctx.fillText(`机身倾角 ${roll.toFixed(1)}°`, 550, 108);
    bar(550, 116, 184, 14, Math.abs(roll) / 18, tiltWarn ? P.UI_WARN : P.GREEN);
    if (tiltWarn) { warnOn = true; warnMsg = '倾角 >10° 请放低动臂'; }
  } else if (id === 'drl') {
    const dep = st.holeDepth ?? st.depth ?? 0, risk = Math.round(st.collapseRisk ?? 0);
    ctx.fillStyle = P.UI_TEXT; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`孔深 ${dep.toFixed(1)} / 28.0 m`, 206, 106);
    bar(206, 114, 298, 14, dep / 28, P.YELLOW_LT);
    ctx.fillStyle = P.UI_TEXT; ctx.font = '14px sans-serif';
    ctx.fillText(`地层: ${st.stratum || '表土'} · 已成桩 ${st.pilesDone ?? 0} 根`, 206, 152);
    ctx.fillStyle = risk > 20 ? P.UI_WARN : P.UI_TEXT; ctx.fillText(`塌孔风险 ${risk}%`, 550, 108);
    bar(550, 116, 184, 14, risk / 100, risk > 20 ? P.UI_WARN : P.GREEN);
    if (risk > 20 || heat > 85) { warnOn = true; warnMsg = risk > 20 ? '塌孔警戒·降速提钻' : '油温过高·注意散热'; }
  } else if (id === 'gar') {
    const pk = st.packedM3 ?? 0, mt = st.massT ?? 0, full = mt >= 4 || pk >= 10;
    ctx.fillStyle = P.UI_TEXT; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`2:1 压缩容积 ${pk.toFixed(1)} / 12.0 m³`, 206, 106);
    bar(206, 114, 298, 14, pk / 12, P.GREEN);
    ctx.fillStyle = P.UI_TEXT; ctx.font = '14px sans-serif';
    ctx.fillText(`载重吨位 ${mt.toFixed(1)} t · 压缩密实 ${Math.round((st.density ?? 0.5) * 100)}%`, 206, 152);
    ctx.fillStyle = full ? P.UI_WARN : P.UI_TEXT; ctx.fillText(`制动负荷 ${mt.toFixed(1)} / 6.0 t`, 550, 108);
    bar(550, 116, 184, 14, mt / 6, full ? P.UI_WARN : P.GREEN);
    if (full) { warnOn = true; warnMsg = '满载制动·转弯提前减速'; }
  } else if (id === 'rol') {
    const comp = Math.round(st.avgComp ?? 0), ps = st.passes ?? 0, over = ps > 6 || (st.overCompacted ?? 0) > 0;
    ctx.fillStyle = P.UI_TEXT; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`压实度 ${comp}% (合格线 95%)`, 206, 106);
    bar(206, 114, 298, 14, comp / 100, comp >= 95 ? P.GREEN : P.YELLOW_LT);
    ctx.fillStyle = P.UI_TEXT; ctx.font = '13px sans-serif'; ctx.fillText('碾压遍数:', 206, 152);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i < ps ? (over ? P.UI_WARN : P.GREEN) : P.UI_INK;
      ctx.fillRect(274 + i * 26, 140, 21, 14);
      ctx.strokeStyle = P.STEEL; ctx.strokeRect(274 + i * 26, 140, 21, 14);
    }
    ctx.fillStyle = over ? P.UI_WARN : P.UI_TEXT; ctx.fillText(`${ps}/6${over ? ' 过压!' : ''}`, 436, 152);
    ctx.beginPath(); ctx.arc(560, 104, 7, 0, Math.PI * 2);
    ctx.fillStyle = st.vibOn ? P.YELLOW_LT : P.STEEL; ctx.fill();
    ctx.fillStyle = P.UI_TEXT; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`42Hz 激振 ${st.vibOn ? 'ON' : 'OFF'}`, 575, 109);
    bar(550, 120, 184, 10, heat / 100, heat > 85 ? P.UI_WARN : P.GREEN);
    if (over || heat > 85) { warnOn = true; warnMsg = over ? '遍数 >6 过压警报' : '油温 >85% 散热预警'; }
    else warnMsg = st.vibOn ? '激振压实中·保持匀速' : '静碾巡航·空格开振';
  } else if (id === 'mix') {
    const lm = st.loadM3 ?? 0, risk = Math.round(st.dryRisk ?? 0);
    ctx.fillStyle = P.UI_TEXT; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`商砼装量 ${lm.toFixed(1)} / 9.0 m³`, 206, 106);
    bar(206, 114, 298, 14, lm / 9, P.GREEN);
    ctx.fillStyle = P.UI_TEXT; ctx.font = '14px sans-serif';
    ctx.fillText(`溜槽: ${st.chuteDeployed ? '已展开' : '收起'} · 累计浇筑 ${(st.pouredTotal ?? 0).toFixed(1)} m³`, 206, 152);
    ctx.fillStyle = risk > 45 ? P.UI_WARN : P.UI_TEXT; ctx.fillText(`初凝风险 ${risk}%`, 550, 108);
    bar(550, 116, 184, 14, risk / 100, risk > 45 ? P.UI_WARN : P.GREEN);
    if (risk > 45) { warnOn = true; warnMsg = '滚筒快转防初凝'; }
    else warnMsg = st.pouring ? '反转螺旋卸料浇筑中' : '拌和运输·F展溜槽';
  } else if (id === 'dmp') {
    const lm = st.loadM3 ?? 0, deg = Math.round(((st.bedAngle ?? 0) * 180) / Math.PI), risk = Math.round(st.tipRisk ?? 0);
    ctx.fillStyle = P.UI_TEXT; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`砂石载量 ${lm.toFixed(1)} / 18.0 m³`, 206, 106);
    bar(206, 114, 298, 14, lm / 18, P.YELLOW_LT);
    ctx.fillStyle = P.UI_TEXT; ctx.font = '14px sans-serif';
    ctx.fillText(`举斗倾角 ${deg}° · 累计卸沙 ${(st.dumpedTotal ?? 0).toFixed(1)} m³`, 206, 152);
    ctx.fillStyle = risk > 35 ? P.UI_WARN : P.UI_TEXT; ctx.fillText(`侧翻风险 ${risk}%`, 550, 108);
    bar(550, 116, 184, 14, risk / 100, risk > 35 ? P.UI_WARN : P.GREEN);
    if (risk > 35) { warnOn = true; warnMsg = '举斗重心高·减速停稳'; }
    else warnMsg = deg > 15 ? '多级油缸举斗自卸中' : '平稳运沙·R举斗 空格卸';
  } else {
    const lp = Math.round(st.loadPct ?? 0), locked = !!(st.locked || lp >= 100), nearMax = lp >= 85;
    ctx.fillStyle = nearMax ? P.UI_WARN : P.UI_TEXT; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`力矩载荷 ${lp}%${locked ? ' [锁止]' : ''}`, 206, 106);
    bar(206, 114, 298, 14, lp / 100, nearMax ? P.UI_WARN : P.GREEN);
    ctx.fillStyle = P.UI_TEXT; ctx.font = '14px sans-serif';
    ctx.fillText(`幅度额定 ${(st.ratedT ?? 0).toFixed(1)} t · 已吊 ${st.beamsPlaced ?? 0} 梁`, 206, 152);
    ctx.fillStyle = nearMax ? P.UI_WARN : P.UI_TEXT; ctx.fillText(`力矩边界 ${lp}%`, 550, 108);
    bar(550, 116, 184, 14, lp / 100, nearMax ? P.UI_WARN : P.GREEN);
    if (locked) { warnOn = true; warnMsg = '100% 力矩锁止·请收臂'; }
    else if (nearMax) { warnOn = true; warnMsg = '≥85% 接近额定力矩'; }
  }
  ctx.fillStyle = P.SKY_LOW; ctx.font = '12px sans-serif'; ctx.fillText('操纵: WASD/方向键/空格', 206, 180);
  ctx.fillStyle = P.UI_TEXT; ctx.font = 'bold 15px sans-serif'; ctx.fillText(`车况 ${hp}%`, 550, 76);
  bar(626, 64, 108, 12, hp / 100, hp < 30 ? P.UI_WARN : P.GREEN);
  ctx.fillStyle = warnOn ? P.UI_WARN : P.YELLOW; ctx.fillRect(550, 154, 184, 24);
  ctx.fillStyle = P.UI_INK; ctx.font = 'bold 12px sans-serif'; ctx.fillText(warnMsg, 558, 170);
}

function inCabGeo(THREE, w, h, d) {
  const hw = w * 0.5, hd = d * 0.5, s = new THREE.Shape();
  s.moveTo(-hw, -hd); s.lineTo(hw, -hd); s.lineTo(hw, hd); s.lineTo(-hw, hd); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 });
  g.rotateX(-Math.PI * 0.5);
  return g;
}

function inAddCabControls(THREE, g, P) {
  const mIron = new THREE.MeshStandardMaterial({ color: P.IRON, roughness: 0.65, metalness: 0.2 });
  const mSteel = new THREE.MeshStandardMaterial({ color: P.STEEL, roughness: 0.45, metalness: 0.5 });
  const mYel = new THREE.MeshStandardMaterial({ color: P.YELLOW, roughness: 0.4, metalness: 0.2 });
  const wheel = new THREE.Group(); wheel.position.set(-0.26, -0.17, -0.52); wheel.rotation.x = -0.62;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.26, 8), mIron); col.position.y = -0.14;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.03, 16, 1, true), mIron);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.036, 8), mYel);
  const spk = new THREE.Mesh(inCabGeo(THREE, 0.25, 0.02, 0.028), mSteel);
  const stalk = new THREE.Mesh(inCabGeo(THREE, 0.14, 0.015, 0.015), mIron); stalk.position.set(-0.08, -0.05, 0);
  wheel.add(col, rim, hub, spk, stalk); g.add(wheel);
  const mkStick = (x) => {
    const s = new THREE.Group(); s.position.set(x, -0.25, -0.45);
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.052, 0.08, 8), mIron); boot.position.y = 0.04;
    const rd = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.14, 8), mSteel); rd.position.y = 0.12;
    const kp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 0.065, 8), mYel); kp.position.y = 0.21;
    s.add(boot, rd, kp); g.add(s); return s;
  };
  const sL = mkStick(-0.42), sR = mkStick(0.42);
  for (const px of [-0.14, 0.08]) {
    const ped = new THREE.Mesh(inCabGeo(THREE, 0.075, 0.025, 0.12), mSteel); ped.position.set(px, -0.46, -0.62); ped.rotation.x = 0.38; g.add(ped);
  }
  const leds = [P.GREEN, P.YELLOW_LT, P.UI_WARN];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(inCabGeo(THREE, 0.12, 0.12, 0.36), mIron); arm.position.set(sx * 0.48, -0.34, -0.48); g.add(arm);
    for (let i = 0; i < 3; i++) {
      const led = new THREE.Mesh(inCabGeo(THREE, 0.025, 0.015, 0.025), new THREE.MeshBasicMaterial({ color: leds[i] }));
      led.position.set(sx * 0.48, -0.27, -0.58 + i * 0.06); g.add(led);
    }
  }
  return { wheel, sL, sR };
}

function inEnsureCabRig(THREE, scene) {
  if (inSt.cabRig || !THREE || !scene) return inSt.cabRig;
  const P = window.EM.look.PALETTE, g = new THREE.Group(); g.name = 'CAB_INTERIOR_3D'; g.visible = false;
  const mIron = new THREE.MeshStandardMaterial({ color: P.IRON, roughness: 0.65, metalness: 0.25 });
  const mSteel = new THREE.MeshStandardMaterial({ color: P.STEEL, roughness: 0.45, metalness: 0.45 });
  const mYel = new THREE.MeshStandardMaterial({ color: P.YELLOW, roughness: 0.4, metalness: 0.2 });
  const mMir = new THREE.MeshBasicMaterial({ color: P.SKY_LOW });
  const addP = (geo, mat, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); return m; };
  addP(inCabGeo(THREE, 0.08, 1.05, 0.08), mIron, -0.66, -0.42, -0.78, 0.18, -0.14);
  addP(inCabGeo(THREE, 0.08, 1.05, 0.08), mIron, 0.66, -0.42, -0.78, 0.18, 0.14);
  addP(inCabGeo(THREE, 0.025, 0.34, 0.025), mYel, -0.58, 0.05, -0.72, 0.18, -0.14);
  addP(inCabGeo(THREE, 1.48, 0.1, 0.18), mIron, 0, 0.46, -0.72);
  addP(inCabGeo(THREE, 1.48, 0.04, 0.08), mYel, 0, 0.43, -0.76);
  addP(inCabGeo(THREE, 0.22, 0.08, 0.03), mIron, 0.02, 0.36, -0.72);
  addP(inCabGeo(THREE, 0.20, 0.06, 0.015), mMir, 0.02, 0.36, -0.705);
  addP(inCabGeo(THREE, 1.46, 0.22, 0.42), mIron, 0, -0.46, -0.68);
  addP(inCabGeo(THREE, 0.72, 0.08, 0.22), mSteel, 0, -0.27, -0.64);
  addP(inCabGeo(THREE, 0.62, 0.03, 0.12), mYel, 0, -0.22, -0.61);
  for (const vx of [-0.28, 0.28]) addP(inCabGeo(THREE, 0.12, 0.04, 0.04), mSteel, vx, -0.24, -0.58);
  for (const sx of [-1, 1]) {
    addP(inCabGeo(THREE, 0.18, 0.04, 0.04), mSteel, sx * 0.76, 0.08, -0.82);
    addP(inCabGeo(THREE, 0.11, 0.22, 0.04), mIron, sx * 0.84, -0.02, -0.84);
    addP(inCabGeo(THREE, 0.09, 0.19, 0.015), mMir, sx * 0.84, -0.005, -0.815);
  }
  const mkWiper = (wx) => { const wp = new THREE.Group(); wp.position.set(wx, -0.27, -0.82); const a = new THREE.Mesh(inCabGeo(THREE, 0.024, 0.44, 0.02), mIron); a.position.y = 0.02; wp.add(a); g.add(wp); return wp; };
  const wiper = mkWiper(-0.18), wiperR = mkWiper(0.22);
  const ctrls = inAddCabControls(THREE, g, P);
  scene.add(g); inSt.cabRig = g; inSt.cabParts = Object.assign({ wiper, wiperR }, ctrls);
  inSyncDom();
  return g;
}

function inCabEye(id, rig) {
  const p = rig.root.position, yaw = rig.root.rotation.y + (rig.turret?.rotation?.y || 0);
  const fwd = id === 'gar' ? 2.25 : (id === 'drl' ? 0.45 : (id === 'mix' || id === 'dmp' ? 1.85 : 0.62)), sideX = { exc: -0.76, drl: -0.96, crn: -0.68 }[id] || 0;
  const ey = p.y + ({ exc: 2.38, loa: 2.38, drl: 2.66, gar: 2.18, rol: 2.40, crn: 2.72, mix: 2.35, dmp: 2.42 }[id] || 2.38);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  return { p, yaw, fwd, ey, x: p.x + sideX * cy - fwd * sy, z: p.z - sideX * sy - fwd * cy };
}

function inSetCabMask(id, hide) {
  for (const m of inSt.cabHidden) if (m) m.visible = true;
  inSt.cabHidden = [];
  if (!hide) return;
  const rig = window.EM.machines[id]?.getRig?.(); if (!rig?.root) return;
  const eye = inCabEye(id, rig), wp = rig.root.position.clone();
  const reHide = /CAB_GLASS|CAB_ROOF|CAB_BODY|CAB_DETAIL|WIN_FRAME|WIN_PANE|DOOR_|WIPER|CAB_PILLAR|EXHAUST|BEACON|GRILLE|HOOK|HOOD|MIRROR|WORK_LIGHTS|LIGHTS|UPPER_IRON|REAR_IRON|HOUSE|UPPER_BODY|GAR_BODY|REAR_TRIM|COUNTERWEIGHT/;
  const reDrlHide = /DRL_BOOM_FRAME|DRL_HOSES|DRL_CYL_MAST|DRL_DECK|DRL_DECALS_BODY/;
  const reKeep = /BOOM|STICK|BUCKET|ZBAR|DRUM|AUGER|KELLY|BLADE|SCRAPER|LOAD|TEETH|LIP|HOSES|CYL_BOOM|CYL_LIFT|CYL_BUCKET|CYL_TILT|MAST|ROTARY_HEAD|CASING/;
  rig.root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const nm = o.name || '';
    let near = false;
    if (!reKeep.test(nm) && o.getWorldPosition) {
      o.getWorldPosition(wp);
      if (Math.hypot(wp.x - eye.x, wp.y - eye.ey, wp.z - eye.z) < 1.45) near = true;
    }
    if (reHide.test(nm) || (id === 'drl' && reDrlHide.test(nm)) || near) { o.visible = false; inSt.cabHidden.push(o); }
  });
}

function inEnsureCabEl() {
  if (inSt.cabEl || typeof document === 'undefined' || !document.body) return inSt.cabEl;
  const d = document.createElement('div'); d.id = 'cab-hud';
  d.style.cssText = 'display:none;position:fixed;inset:0;pointer-events:none;z-index:35';
  d.innerHTML = '<canvas id="cab-cv" width="768" height="220" style="position:fixed;left:50%;bottom:48px;transform:translateX(-50%);width:480px;height:138px;border:2px solid var(--yellow);border-radius:4px;background:var(--ui-ink);box-shadow:0 4px 16px var(--ui-ink-65)"></canvas>';
  document.body.appendChild(d); inSt.cabEl = d; inSt.dashCv = d.querySelector('#cab-cv');
  return d;
}

function inToggleCab(force) {
  const want = force === undefined ? !inSt.cabOn : !!force;
  if (want && window.EM.core?.state?.mode !== 'Operating') window.EM.takeoverMachine?.(window.EM.selectedId || 'exc');
  inSt.cabOn = want;
  const id = window.EM.selectedId || 'exc';
  const el = inEnsureCabEl(); if (el) el.style.display = inSt.cabOn ? 'block' : 'none';
  if (want && !inSt.cabRig && window.EM.scene) { inEnsureCabRig(THREE, window.EM.scene); if (inSt.cabRig) inSt.cabRig.visible = inSt.cabOn; }
  if (inSt.cabRig) inSt.cabRig.visible = inSt.cabOn;
  inSetCabMask(id, inSt.cabOn);
  if (inSt.cabOn) inDrawCabDash(el?.querySelector('#cab-cv'), id);
  inSyncDom();
  return inSt.cabOn;
}

function inApplyCabCamera(camera, dt) {
  const id = window.EM.selectedId || 'exc', m = window.EM.machines[id], rig = m?.getRig?.();
  if (!camera || !rig) return;
  const e = inCabEye(id, rig), stM = m?.getState?.() || {}, dbg = m?.getDebug?.() || {};
  inSt.tAcc += dt || 0; inSt.vibT += dt || 0.016;
  const redMot = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const vibOn = !redMot && ((id === 'rol' && stM.vibOn) || (id === 'drl' && (Math.abs(dbg.rpm || 0) > 5 || stM.stage === 'DRILL_DOWN')) || (id === 'exc' && (Math.abs(dbg.v || 0) > 0.15 || /DIG|DUMP/.test(stM.stage || '') || inSt.cabKeys?.Space || inSt.cabKeys?.ArrowUp || inSt.cabKeys?.ArrowDown)));
  const vx = vibOn ? Math.sin(inSt.vibT * 37) * 0.004 : 0, vy = vibOn ? Math.cos(inSt.vibT * 43) * 0.004 : 0;
  const breath = redMot ? 0 : Math.sin((inSt.tAcc * Math.PI * 2) / 1.7) * 0.0052;
  camera.position.set(e.x + vx, e.ey + vy, e.z);
  camera.lookAt(e.x - Math.sin(e.yaw) * 14, e.ey - 0.55 + breath * 8 + vy, e.z - Math.cos(e.yaw) * 14);
  if (inSt.cabRig && window.EM.scene) {
    inSt.cabRig.visible = true; inSt.cabRig.position.copy(camera.position);
    if (inSt.cabRig.quaternion?.copy && camera.quaternion) inSt.cabRig.quaternion.copy(camera.quaternion);
    const k = inSt.cabKeys, st = (k.KeyA ? 1 : 0) - (k.KeyD ? 1 : 0), thr = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0);
    const cp = inSt.cabParts, isStick = id === 'exc' || id === 'drl';
    if (cp.wheel) { cp.wheel.visible = !isStick; cp.wheel.rotation.y = st * 0.75; }
    if (cp.sL) { cp.sL.rotation.x = thr * -0.26; cp.sL.rotation.z = st * 0.24; }
    if (cp.sR) { cp.sR.rotation.x = (k.ArrowUp ? -0.26 : k.ArrowDown ? 0.26 : 0); cp.sR.rotation.z = k.Space ? -0.28 : 0; }
    inSt.wipeT += dt || 0.016;
    const wAng = window.EM.render?.getStats?.()?.weather === 'rain' ? Math.sin(inSt.wipeT * 4.5) * 0.75 : -0.95;
    if (cp.wiper) cp.wiper.rotation.z = wAng; if (cp.wiperR) cp.wiperR.rotation.z = wAng;
  }
}

function inStep(dt) {
  if (inSt.cabOn) {
    if (!inSt.cabRig && window.EM.scene) inEnsureCabRig(THREE, window.EM.scene);
    if (window.EM.core?.state?.mode !== 'Operating') inToggleCab(false);
    else { inSt.tAcc += dt || 0; if (inSt.tAcc >= 0.08) { inSt.tAcc = 0; inDrawCabDash(inSt.cabEl?.querySelector('#cab-cv'), window.EM.selectedId || 'exc'); } }
  }
}

function inGetStats() { return { open: studioDrawer.isOpen(), machId: inSt.machId, cabOn: inSt.cabOn, hasCab3D: !!inSt.cabRig }; }
function inSyncDom() { const hm = typeof document !== 'undefined' && document.getElementById('hud-mach'); if (hm) hm.dataset.inspState = JSON.stringify(inGetStats()); }

/**
 * 清零 #12：切机或退出驾驶舱时立即刷新外壳遮罩，避免旧机残留隐藏、新机黑屏遮挡
 */
export function refreshCabMask(activeId) {
  const id = activeId || inSt.machId || window.EM?.selectedId || 'exc';
  inSt.machId = id;
  inSetCabMask(id, !!inSt.cabOn);
  inSyncDom();
  return inSt.cabOn;
}

export function handleInspectKey(e) {
  inSt.cabKeys[e.code] = e.type === 'keydown';
  if (e.type !== 'keydown' || window.EM?.ui?.isBusy?.()) return;
  if (e.code === 'KeyI') inOpen(window.EM?.selectedId || 'exc');
  else if (e.code === 'KeyC') inToggleCab();
}

export function clearInspectKeys() {
  for (const k of Object.keys(inSt.cabKeys)) inSt.cabKeys[k] = false;
}

export const inspectApi = {
  open: inOpen,
  close: inClose,
  setExplode: (v) => studioDrawer.setExplode(v),
  selectPart: () => {},
  toggleCab: inToggleCab,
  refreshCabMask,
  initCab3D: inEnsureCabRig,
  applyCabCamera: inApplyCabCamera,
  step: inStep,
  isOpen: () => studioDrawer.isOpen(),
  isCab: () => inSt.cabOn,
  getStats: inGetStats
};
