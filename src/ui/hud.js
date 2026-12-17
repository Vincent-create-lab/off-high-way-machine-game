import { listMachines, getMachineMeta, onMachineRegistered } from '../registries/machineRegistry.js';
import { getAgeMode, setAgeMode, onAgeModeChange } from '../registries/eduRegistry.js';
import { studioDrawer } from '../studio/studioDrawer.js';

const uiSt = { modal: null, idx: 0, open: false, prevScale: 1, prevPaused: false, prevFocus: null, dbg: null, tAcc: 0, hooked: false, bar: null, quick: null, machCache: '', whyEl: null, whyDwell: {}, whyCool: {}, phaseEl: null, phaseOpen: false, phaseInspectIdx: null, phaseBound: false, ppSig: '', cardsBound: false, ageBound: false, tlBuilt: false, gainT: 0, animRaf: 0, animT0: 0, read: new Set(), resultEl: null, resultOpen: false };
const UI_PHASE_MACH = ['挖掘机 · 垃圾车', '挖掘机 · 装载机', '旋挖钻机', '压路机 · 装载机', '起重机 · 装载机', '起重机', '压路机 · 垃圾车', '全机队协同验收'];
const KIND_ZH = { principle: '原理卡', structure: '结构卡', process: '工序卡' };
const KIND_KEYS = [['principle', '原理'], ['structure', '结构'], ['process', '工序']];
const UI_LEAD_ZH = { exc: '挖掘机', loa: '装载机', drl: '旋挖钻机', gar: '垃圾车', rol: '压路机', crn: '起重机', mix: '搅拌车', dmp: '运沙车' };
const UI_ORDER = ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp'];
let lastCollisionToastT = 0;
let lastPropToastT = 0;
let lastViolationToastT = 0;
const UI_STAGE_ZH = {
  IDLE: '待命', GARAGE_STANDBY: '车库待机', DIG_LOWER: '下斗切土', DIG_CURL: '收斗装土', SWING_DUMP: '回转卸土', DUMP: '卸土堆料', BACKFILL: '回填平整', MOVE_STATION: '沿坑移位',
  SEEK_PILE: '寻找土堆', APPROACH: '驶向料堆', SCOOP: '铲装土方', HAUL: '转运土方', BACKOUT: '倒车退出',
  LEVEL_MAST: '桅杆调平', DRILL_DOWN: '旋挖钻进', EXTRACT_SPOIL: '提钻排渣', NEXT_PILE: '沿建筑移位',
  ROUTE: '场内巡运', DEPLOY_HOPPER: '展开料斗', PACK_CYCLE: '推板压实', EXIT_TO_STATION: '出城送垃圾站', UNLOAD: '转运站倾卸', RETURN_SITE: '返场清运',
  SCAN_PAD: '规划碾压', ROLL_PASS: '振动碾压', TURN_LANE: '换行掉头',
  DEPLOY_OUTRIGGERS: '支腿展开', SLEW_PICK: '回转吊取', HOIST_SWING: '起升转臂', PLACE_BEAM: '就位安装', RETURN: '空钩归位', RETRACT_MOVE: '收腿转场', TRAVEL_PAD: '移位换跨',
  LOAD_PLANT: '搅拌站接料', HAUL_MIX: '搅拌运输', POUR: '溜槽浇筑', RINSE: '返程冲洗',
  LOAD_SAND: '料场装沙', HAUL_SAND: '重载运沙', TIP_DUMP: '举斗卸沙', RETURN_YARD: '空车返场'
};
const UI_MACH_INFO = {
  exc: { k: '1', zh: '挖掘机', short: '挖机', hint: 'W/S 行走 · A/D 回转 · W+A/D 差速 · ↑↓ 臂距 · ←→ 高度 · 空格 挖/卸 · Esc 交回 AI' },
  loa: { k: '2', zh: '装载机', short: '装载', hint: 'W/S 行驶 · A/D 铰接转向 · R/F 动臂 · T/G 铲斗 · 空格 铲/卸 · Shift 精控 · Esc 交回 AI' },
  drl: { k: '3', zh: '旋挖钻机', short: '钻机', hint: '未开钻 W/S 移位 · A/D 转向 · E/Q 转速 · W/S 钻压 · R 提钻 · F 护筒 · Esc 交回 AI' },
  gar: { k: '4', zh: '垃圾车', short: '垃圾', hint: 'W/S 行驶 · A/D 转向 · F 后斗 · 空格 压实/垃圾站倾倒 · Esc 交回 AI' },
  rol: { k: '5', zh: '压路机', short: '压路', hint: 'W/S 行驶 · A/D 铰接转向 · V 开关振动 · Esc 交回 AI' },
  crn: { k: '6', zh: '起重机', short: '吊车', hint: '收腿时 WASD 驾驶 · X 支腿 · A/D 回转 · W/S 变幅 · R/F 伸臂 · Q/E 卷扬 · Esc 交回 AI' },
  mix: { k: '7', zh: '搅拌车', short: '搅拌', hint: 'W/S 行驶 · A/D 转向 · F 展开溜槽 · R 快转 · 空格 反转浇筑 · Esc 交回 AI' },
  dmp: { k: '8', zh: '运沙车', short: '运沙', hint: 'W/S 行驶 · A/D 转向 · R/F 举升/降斗 · 空格 举斗卸沙 · Esc 交回 AI' }
};
const UI_WHY_DEFS = {
  drlCollapse: { cardIdx: 6, q: '砂层突然塌孔风险升高？', why: '砂层塌孔会让护筒倾斜卡钻，先降速再提钻。', test: () => (window.EM.machines.drl?.getState?.()?.collapseRisk || 0) > 15 },
  rolOver: { cardIdx: 14, q: '压太多次地坪反而开裂？', why: '反复超压会挤碎骨料引发地坪微裂，该换下一车道了。', test: () => (window.EM.machines.rol?.getState?.()?.overCompacted || 0) > 0 },
  crnOverload: { cardIdx: 15, q: '伸远后为何力矩锁死？', why: '臂伸越远倾覆力矩越大，已自动锁死，请先收臂或抬仰角。', test: () => { const s = window.EM.machines.crn?.getState?.(); return !!(s && (s.locked || s.loadPct >= 85)); } },
  garHeavy: { cardIdx: 11, q: '垃圾压缩后制动为何变长？', why: '满载压实后整车惯性剧增，制动距离变长，转弯前先减速。', test: () => (window.EM.machines.gar?.getState?.()?.massT || 0) >= 4 },
  loaTilt: { cardIdx: 4, q: '高举重斗转弯为何侧倾？', why: '重斗举太高会抬升重心，急转易侧翻，行驶前先把动臂放低。', test: () => Math.abs(window.EM.machines.loa?.getState?.()?.rollDeg || 0) > 10 },
  dmpTilt: { cardIdx: 23, q: '举着车斗开太快为何提示风险？', why: '举起货斗时重心大幅升高，必须停稳平地卸完降斗再行驶。', test: () => (window.EM.machines.dmp?.getState?.()?.tipRisk || 0) > 35 }
};

export function uiRebuildMachBar() {
  if (typeof document === 'undefined') return null;
  const host = document.querySelector?.('#hud-left .left-inner');
  if (!host) return null;
  let bar = document.getElementById('mach-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'mach-bar';
    bar.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:2px';
    host.insertBefore(bar, document.getElementById('hud-mach'));
  }
  bar.innerHTML = '';
  const machines = listMachines();
  const entries = machines.length
    ? machines.map((m, idx) => ({ id: m.id, k: String(idx + 1), short: m.meta?.short || m.meta?.zh || m.id }))
    : Object.entries(UI_MACH_INFO).map(([id, info]) => ({ id, k: info.k, short: info.short }));
  for (const item of entries) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.mach = item.id;
    b.className = 'hud-btn';
    b.style.cssText = 'padding:3px 5px;font-size:11px;min-width:0';
    b.textContent = `${item.k} ${item.short}`;
    b.onclick = () => window.EM?.selectMachine?.(item.id);
    bar.appendChild(b);
  }
  uiSt.bar = bar;
  return bar;
}
function uiEnsureMachBar() {
  if (uiSt.bar && typeof document !== 'undefined' && document.body?.contains(uiSt.bar)) return uiSt.bar;
  return uiRebuildMachBar();
}

function uiShowWhy(code) {
  const def = UI_WHY_DEFS[code], now = Date.now();
  if (!def || (uiSt.whyCool[code] && now - uiSt.whyCool[code] < 300000)) return false;
  uiSt.whyCool[code] = now;
  if (typeof document === 'undefined' || !document.body) return true;
  let w = uiSt.whyEl;
  if (!w) {
    w = document.createElement('div'); w.id = 'hud-why'; w.className = 'hud-panel';
    w.style.cssText = 'position:fixed;right:136px;bottom:48px;z-index:42;padding:6px 10px;display:flex;align-items:center;gap:8px;max-width:340px';
    document.body.appendChild(w); uiSt.whyEl = w;
  }
  w.innerHTML = `<span id="why-msg" style="font-size:12px;color:var(--yellow-lt);cursor:pointer">为什么：${def.q} · 点看原理</span>`
    + `<button id="why-x" class="hud-btn" type="button" style="padding:2px 6px;font-size:11px">×</button>`;
  w.style.display = 'flex';
  w.querySelector('#why-msg').onclick = () => { w.style.display = 'none'; openCards(def.cardIdx); };
  w.querySelector('#why-x').onclick = () => { w.style.display = 'none'; };
  if (def.why) window.EM.audio?.speak?.(def.why, { pri: 3, key: `why:${code}` });
  return true;
}

function uiPollAnomalies(dt) {
  if (window.EM.core?.state?.mode !== 'Operating') return;
  for (const [code, def] of Object.entries(UI_WHY_DEFS)) {
    if (def.test()) { uiSt.whyDwell[code] = (uiSt.whyDwell[code] || 0) + dt; if (uiSt.whyDwell[code] >= 0.8) uiShowWhy(code); }
    else uiSt.whyDwell[code] = 0;
  }
}

function uiShowQuickMenu(info, sx, sy) {
  if (typeof document === 'undefined' || !document.body) return;
  const isMob = document.body.classList?.contains?.('is-mobile-ui');
  let q = uiSt.quick;
  if (!q) { q = document.createElement('div'); q.id = 'hud-quick'; q.className = 'hud-panel'; q.style.cssText = 'position:fixed;z-index:45;padding:8px;min-width:176px;display:flex;flex-direction:column;gap:6px'; document.body.appendChild(q); uiSt.quick = q; }
  q.innerHTML = ''; q.style.display = 'flex';
  const maxW = isMob ? 210 : 200;
  const maxH = isMob ? 240 : 150;
  q.style.left = `${Math.min(Math.max(12, sx), Math.max(12, window.innerWidth - maxW))}px`;
  q.style.top = `${Math.min(Math.max(56, sy), Math.max(56, window.innerHeight - maxH))}px`;
  const hd = document.createElement('div'); hd.className = 'hud-readout'; hd.style.fontSize = isMob ? '13px' : '12px';
  const btnCss = isMob ? 'padding:8px 12px;font-size:13px;min-height:44px;text-align:left' : 'padding:4px 8px;font-size:12px';
  const addBtn = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'hud-btn'; b.style.cssText = btnCss; b.textContent = label; b.onclick = () => { fn(); uiHideQuickMenu(); }; q.appendChild(b); };
  if (info.type === 'machine') {
    const inf = UI_MACH_INFO[info.id] || { zh: info.id }, mIdx = Math.max(0, UI_ORDER.indexOf(info.id));
    const mst = window.EM.machines[info.id]?.getState?.();
    hd.textContent = `${inf.zh} · ${mst?.ctrlMode === 'PLAYER' ? '玩家操控' : '自动作业中'}`; q.appendChild(hd);
    addBtn('🚜 接管驾驶', () => window.EM.takeoverMachine?.(info.id));
    addBtn('🔍 3D 图鉴与解剖', () => openCards(mIdx * 3));
    addBtn('📋 查看当前任务', () => uiTogglePhasePop(true));
    if (mst?.ctrlMode === 'PLAYER') addBtn('🤖 交回 AI', () => window.EM.releaseControl?.());
  } else {
    const gx = +info.x.toFixed(1), gz = +info.z.toFixed(1);
    hd.textContent = '指派机械到这里'; q.appendChild(hd);
    addBtn('优先清挖', () => { window.EM.ai?.assignIntent?.('dig', gx, gz, 'exc'); window.EM.toast?.('已派挖掘机去清挖这里'); });
    addBtn('指定堆土', () => { window.EM.ai?.assignIntent?.('haul', gx, gz, 'loa'); window.EM.toast?.('已派装载机去这里堆土'); });
    addBtn('区域压实', () => { window.EM.ai?.assignIntent?.('compact', gx, gz, 'rol'); window.EM.toast?.('已派压路机去这里压实'); });
  }
}

function uiHideQuickMenu() { if (uiSt.quick) uiSt.quick.style.display = 'none'; }

function uiSyncSelectedHud() {
  const id = window.EM.selectedId || 'exc', regMeta = getMachineMeta(id), inf = UI_MACH_INFO[id] || (regMeta ? { k: String(Math.max(1, listMachines().findIndex((m) => m.id === id) + 1)), zh: regMeta.zh, short: regMeta.short || regMeta.zh, hint: 'WASD 移动 · Esc 交回 AI' } : UI_MACH_INFO.exc);
  const st = window.EM.machines[id]?.getState?.() || {}, isPl = st.ctrlMode === 'PLAYER';
  const stageZh = UI_STAGE_ZH[st.stage] || '施工运行';
  const jTask = window.EM.ai?.getMachineTask?.(id);
  const elM = document.getElementById('hud-mach'), elBtn = document.getElementById('btn-takeover'), elH = document.getElementById('hud-hint');
  if (elM) {
    const standbyAtGarage = st.stage === 'GARAGE_STANDBY' || (jTask?.role === 'standby' && st.stage === 'IDLE');
    const taskPart = standbyAtGarage ? '车库待机' : (jTask ? `${jTask.taskZh} (${Math.min(jTask.quota, Math.floor(jTask.done))}/${jTask.quota})` : stageZh);
    const txt = `${inf.zh} · ${isPl ? '玩家操控' : (standbyAtGarage ? '车库待机' : '自动施工')} · ${standbyAtGarage && jTask ? jTask.taskZh : taskPart}`;
    if (elM.textContent !== txt) elM.textContent = txt;
    elM.dataset.phaseTask = jTask ? `${jTask.roleZh}:${jTask.taskZh}:${jTask.done}/${jTask.quota}` : '';
  }
  uiSt.machCache = id;
  if (elBtn) { const bTxt = isPl ? '交回 AI' : '接管'; if (elBtn.textContent !== bTxt) elBtn.textContent = bTxt; }
  const hTxt = isPl ? inf.hint : (jTask ? `当前工序：${jTask.taskZh}（${jTask.roleZh}）· 按 ${inf.k} 或点接管 · H 帮助` : 'AI 正在自动施工 · 按 1 或点接管 · H 帮助');
  if (elH && elH.textContent !== hTxt) elH.textContent = hTxt;
  const bar = uiEnsureMachBar();
  if (bar && bar.children) for (const btn of bar.children) {
    const mid = btn.dataset.mach, mPl = window.EM.machines[mid]?.getState?.()?.ctrlMode === 'PLAYER';
    btn.style.borderColor = mid === id ? 'var(--yellow-lt)' : 'var(--iron)';
    btn.style.outline = mPl ? '2px solid var(--green)' : 'none';
  }
  const host = document.querySelector?.('#hud-left .left-inner');
  if (host) {
    let et = document.getElementById('hud-mach-task');
    if (!et && elM) {
      et = document.createElement('div'); et.id = 'hud-mach-task';
      et.style.cssText = 'display:flex;flex-direction:column;gap:3px;font-size:11px;font-variant-numeric:tabular-nums;padding:4px 6px;background:var(--ui-ink-65);border:1px solid var(--iron);border-radius:4px';
      elM.insertAdjacentElement('afterend', et);
    }
    if (et && jTask) {
      const rCol = jTask.role === 'lead' ? 'var(--yellow-lt)' : (jTask.role === 'support' ? 'var(--green)' : 'var(--concrete)');
      const sig = `${jTask.id}:${jTask.role}:${jTask.taskZh}:${jTask.done}/${jTask.quota}:${jTask.pct}`;
      if (et.dataset.sig !== sig) {
        et.dataset.sig = sig;
        et.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px"><span style="color:${rCol};font-weight:700">[${jTask.roleZh}] ${jTask.taskZh}</span><span style="color:var(--ui-text)">${Math.min(jTask.quota, +jTask.done.toFixed(1))}/${jTask.quota}</span></div>`
          + `<div style="height:5px;background:var(--ui-ink);border:1px solid var(--iron);border-radius:3px;overflow:hidden"><div style="height:100%;width:${jTask.pct}%;background:${jTask.status === 'done' ? 'var(--green)' : 'var(--yellow)'}"></div></div>`;
      }
    }
    let eh = document.getElementById('hud-heat');
    if (!eh) {
      eh = document.createElement('div'); eh.id = 'hud-heat';
      eh.style.cssText = 'display:none;flex-direction:column;gap:3px;font-size:11px;font-variant-numeric:tabular-nums';
      eh.innerHTML = '<div style="display:flex;justify-content:space-between"><span id="hud-heat-lbl">油温</span><span id="hud-heat-val">0%</span></div><div style="height:6px;background:var(--ui-ink);border:1px solid var(--iron);border-radius:3px;overflow:hidden"><div id="hud-heat-fill" style="height:100%;width:0%;background:var(--green)"></div></div>';
      host.appendChild(eh);
    }
    const hs = isPl ? window.EM.machines[id]?.getStats?.() : null;
    eh.style.display = hs ? 'flex' : 'none';
    if (hs) {
      const hot = hs.heat > 85 || hs.overheated;
      eh.querySelector('#hud-heat-lbl').textContent = hs.overheated ? `过热冷却 ${Math.ceil(hs.coolT)}s` : '液压油温';
      eh.querySelector('#hud-heat-val').textContent = `${Math.round(hs.heat)}%`;
      eh.style.color = hot ? 'var(--ui-warn)' : 'var(--ui-text)';
      const f = eh.querySelector('#hud-heat-fill'); f.style.width = `${Math.min(100, Math.round(hs.heat))}%`;
      f.style.background = hot ? 'var(--ui-warn)' : (hs.heat > 60 ? 'var(--yellow)' : 'var(--green)');
    }
  }
}
function uiPhaseSnap(overrideIdx) {
  const scApi = window.EM.score, core = window.EM.core;
  if (!scApi || !core?.state) return null;
  const phases = core.state.data?.phases || [], aiIdx = window.EM.ai?.getPhase?.().idx || 0;
  const curIdx = Math.max(0, Math.min(Math.max(0, phases.length - 1), aiIdx));
  const idx = overrideIdx !== null && overrideIdx !== undefined ? Math.max(0, Math.min(Math.max(0, phases.length - 1), overrideIdx)) : curIdx;
  const p = phases[idx] || scApi.phaseCfg(), nextP = phases[idx + 1] || null, s = scApi.score();
  const isCur = idx === curIdx, done = scApi.isDone(), past = idx < curIdx || done;
  const targetWork = p.targetWork || s.targetWork || 162, work = past ? targetWork : (isCur ? +(s.work || 0).toFixed(1) : 0);
  const pct = past ? 100 : (isCur ? Math.floor(s.pct) : 0), remW = Math.ceil(Math.max(0, targetWork - work));
  const leadZh = UI_LEAD_ZH[p.lead] || UI_PHASE_MACH[idx] || '挖掘机';
  const goalZh = p.goalZh || p.nameZh, refMin = p.targetMin || 6, usedMin = Math.floor(s.elapsedMin || 0);
  return { idx, curIdx, isCur, past, p, nextP, s, pct, work, targetWork, remW, leadZh, goalZh, refMin, usedMin, mach: UI_PHASE_MACH[idx] || '全机队', done };
}
function uiClosePhasePop() {
  uiSt.phaseOpen = false; uiSt.phaseInspectIdx = null; uiSt.ppSig = '';
  if (uiSt.phaseEl) uiSt.phaseEl.style.display = 'none';
}
function uiRenderPhasePop(force) {
  const el = uiSt.phaseEl, snap = uiPhaseSnap(uiSt.phaseInspectIdx);
  if (!el || !snap || !uiSt.phaseOpen) return;
  const j = window.EM.ai?.getPhaseJourney?.(snap.idx);
  const wf = window.EM.workflow?.getStats?.();
  const chainTxt = window.EM.workflow?.getPhaseChainSummary?.(snap.idx) || '';
  const jSig = j ? j.machines.map((m) => `${m.id}:${m.done}/${m.quota}:${m.status}`).join('|') : '';
  const wfSig = wf ? `${wf.pitSpoil}:${wf.wastePile}:${wf.cityDisposed}:${wf.sandDelivered}:${wf.pilesDrilled}:${wf.beamsInstalled}` : '';
  const sig = `${snap.idx}:${snap.pct}:${snap.work}:${snap.usedMin}:${jSig}:${wfSig}`;
  if (!force && uiSt.ppSig === sig) return;
  uiSt.ppSig = sig;
  const wfLine = chainTxt
    ? `<div style="padding:5px 7px;background:var(--ui-ink-65);border:1px solid var(--green);border-radius:4px;font-size:11px;line-height:1.45"><div style="color:var(--green);font-weight:700">🔗 协同工程链</div><div style="color:var(--ui-text)">${chainTxt}</div>${wf ? `<div style="color:var(--concrete);margin-top:2px;font-variant-numeric:tabular-nums">土堆 ${wf.pitSpoil}m³ · 废料 ${wf.wastePile}m³ · 出城送站 ${wf.cityDisposed}t · 供沙 ${wf.sandDelivered}m³ · 成桩 ${wf.pilesDrilled} · 吊装 ${wf.beamsInstalled}</div>` : ''}</div>`
    : '';
  const nextLine = snap.nextP ? `解锁条件：进度达 100% 解锁 ${snap.nextP.id} ${snap.nextP.nameZh}` : '下一阶段：全部完成 · 超市交付验收';
  const stTag = snap.past ? '（已完成）' : (snap.isCur ? '（当前进行）' : '（未开始）');
  const rows = (j?.machines || []).map((m) => {
    const ic = m.status === 'done' ? '✓' : (m.status === 'active' ? '▶' : '○');
    const icCol = m.status === 'done' ? 'var(--green)' : (m.status === 'active' ? 'var(--yellow-lt)' : 'var(--concrete)');
    const rBg = m.role === 'lead' ? 'var(--yellow)' : (m.role === 'support' ? 'var(--green)' : 'var(--iron)');
    const rCol = m.role === 'lead' ? 'var(--ink-brown)' : 'var(--ui-text)';
    const barCol = m.status === 'done' ? 'var(--green)' : (m.role === 'lead' ? 'var(--yellow-lt)' : 'var(--yellow)');
    return `<div class="pp-jrow" data-mid="${m.id}" style="display:flex;flex-direction:column;gap:3px;padding:5px 7px;background:var(--ui-ink-65);border:1px solid ${m.role === 'lead' ? 'var(--yellow)' : 'var(--iron)'};border-radius:4px">`
      + `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px">`
      + `<div style="display:flex;align-items:center;gap:5px;min-width:0"><span style="color:${icCol};font-weight:900">${ic}</span><strong style="color:var(--ui-text)">${m.nameZh}</strong><span style="padding:0 5px;border-radius:3px;font-size:10px;font-weight:700;background:${rBg};color:${rCol}">${m.roleZh}</span><span style="color:var(--concrete);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${m.taskZh}</span></div>`
      + `<div style="display:flex;align-items:center;gap:5px;flex-shrink:0"><span style="font-variant-numeric:tabular-nums;color:${icCol};font-weight:700">${m.done}/${m.quota}</span><button class="hud-btn pp-take" data-mid="${m.id}" type="button" style="padding:1px 6px;font-size:10px">接管</button></div></div>`
      + `<div style="height:4px;background:var(--ui-ink);border-radius:2px;overflow:hidden"><div style="height:100%;width:${m.pct}%;background:${barCol}"></div></div></div>`;
  }).join('');
  el.innerHTML = '<div class="hazard"></div><div style="padding:10px 12px;display:flex;flex-direction:column;gap:6px;font-size:12px">'
    + `<div style="display:flex;justify-content:space-between;align-items:center"><strong style="color:var(--yellow-lt);font-size:14px">${snap.p.id} ${snap.p.nameZh} ${stTag}</strong>`
    + '<button id="pp-close" class="hud-btn" type="button" style="padding:1px 7px;font-size:12px">×</button></div>'
    + `<div class="hud-readout" style="padding:1px 4px">本阶段目标：${snap.goalZh}</div>`
    + `<div class="hud-readout" style="padding:1px 4px">工量 ${snap.work}/${snap.targetWork}（${snap.pct}%） · 车队工序 ${j ? `${j.totalDone}/${j.totalQuota}` : ''} · 参考 ${snap.refMin} 分</div>`
    + wfLine
    + `<div id="pp-journey-list" style="display:flex;flex-direction:column;gap:4px">${rows}</div>`
    + `<div class="hud-readout" style="padding:1px 4px;color:var(--yellow-lt)">${nextLine}</div>`
    + `<button id="pp-lead" class="hud-btn" type="button" style="margin-top:2px;background:linear-gradient(180deg,var(--yellow-lt),var(--ui-warn));border:2px solid var(--ink-brown);color:var(--ink-brown);font-weight:700">接管主力：${snap.leadZh} (1.5×)</button></div>`;
  el.querySelector('#pp-close').onclick = () => uiClosePhasePop();
  el.querySelector('#pp-lead').onclick = () => { window.EM.audio?.playClick?.(); uiClosePhasePop(); window.EM.takeoverMachine?.(snap.p.lead || 'exc'); };
  el.querySelectorAll('.pp-take').forEach((b) => { b.onclick = () => { window.EM.audio?.playClick?.(); uiClosePhasePop(); window.EM.takeoverMachine?.(b.dataset.mid); }; });
}
function uiTogglePhasePop(force, inspectIdx) {
  if (typeof document === 'undefined' || !document.body) return false;
  const sameIdx = inspectIdx !== undefined && uiSt.phaseOpen && uiSt.phaseInspectIdx === inspectIdx;
  const next = sameIdx ? false : (force === undefined ? !uiSt.phaseOpen : !!force);
  if (!next) { uiClosePhasePop(); return false; }
  if (uiSt.open || window.EM.labs?.isOpen?.() || window.EM.inspect?.isOpen?.()) return false;
  if (!uiSt.phaseEl) {
    const d = document.createElement('div'); d.id = 'hud-phase-pop'; d.className = 'hud-panel';
    d.style.cssText = 'position:fixed;top:98px;left:50%;transform:translateX(-50%);width:428px;max-width:94vw;max-height:78vh;overflow-y:auto;z-index:44;display:none';
    document.body.appendChild(d); uiSt.phaseEl = d;
  }
  window.EM.polish?.closePops?.(); uiHideQuickMenu();
  uiSt.phaseInspectIdx = inspectIdx !== undefined ? inspectIdx : null;
  uiSt.phaseOpen = true; uiSt.ppSig = ''; uiSt.phaseEl.style.display = 'block';
  uiRenderPhasePop(true); return true;
}

function uiSyncTimeline(snap) {
  const tl = typeof document !== 'undefined' && document.getElementById('hud-timeline');
  const phases = window.EM.core?.state?.data?.phases || [];
  if (!tl || !phases.length) return;
  if (!uiSt.tlBuilt) {
    uiSt.tlBuilt = true;
    tl.innerHTML = phases.map((p, i) => `<button type="button" class="tl-seg" data-pi="${i}" title="${p.id} ${p.nameZh} · 主力 ${UI_LEAD_ZH[p.lead] || ''} · 点击查看详情"><span class="tl-fill"></span><span class="tl-lbl">${p.id} ${p.nameZh}</span></button>`).join('');
    tl.querySelectorAll('.tl-seg').forEach((b) => { b.onclick = () => { window.EM.audio?.playClick?.(); uiTogglePhasePop(true, Number(b.dataset.pi)); }; });
  }
  tl.querySelectorAll('.tl-seg').forEach((b, i) => {
    const done = i < snap.curIdx || snap.done, cur = i === snap.curIdx && !snap.done;
    b.classList.toggle('is-done', done); b.classList.toggle('is-cur', cur);
    const fill = b.querySelector('.tl-fill');
    if (fill) fill.style.width = cur ? `${snap.pct}%` : (done ? '100%' : '0%');
  });
}

function uiPopGain(ev) {
  const el = typeof document !== 'undefined' && document.getElementById('hud-gain');
  const raw = Number(ev?.work ?? ev?.bonus) || 0;
  if (!el || raw <= 0) return;
  const w = window.EM.score?.weightFor?.(ev?.machine) || 1.0, gained = Math.max(1, Math.round(raw * w));
  el.textContent = `+${gained} 工量${w >= 1.49 ? ' ★主力 1.5×' : ''}`;
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  clearTimeout(uiSt.gainT);
  uiSt.gainT = setTimeout(() => el.classList.remove('pop'), 1350);
}

function openCards(idx) {
  const selIdx = Math.max(0, UI_ORDER.indexOf(window.EM.selectedId || 'exc')) * 3;
  const target = idx === undefined ? selIdx : Math.max(0, Number(idx) || 0);
  const mId = UI_ORDER[Math.floor(target / 3)] || window.EM.selectedId || 'exc';
  uiSt.idx = target;
  uiClosePhasePop();
  uiHideQuickMenu();
  studioDrawer.open(mId, 'cards', target % 3);
}
function closeCards() {
  uiSt.open = false;
  studioDrawer.close();
}
function nextCard() { openCards((uiSt.idx || 0) + 1); }
function prevCard() { openCards(Math.max(0, (uiSt.idx || 0) - 1)); }

function syncAgeModeBtn() {
  const elAge = typeof document !== 'undefined' && document.getElementById('btn-age-mode');
  if (!elAge) return;
  if (!uiSt.ageBound) {
    uiSt.ageBound = true;
    elAge.onclick = () => {
      const next = setAgeMode(getAgeMode() === 'kid' ? 'pro' : 'kid');
      window.EM?.audio?.playClick?.();
      window.EM?.toast?.(next === 'kid' ? '已切换：👶 萌娃启蒙 (4-7岁)' : '已切换：🎓 进阶原理');
    };
  }
  const isKid = getAgeMode() === 'kid';
  const txt = isKid ? '👶 萌娃启蒙' : '🎓 进阶原理';
  if (elAge.textContent !== txt) elAge.textContent = txt;
  elAge.classList?.toggle?.('is-on', isKid);
}

function syncUi(force) {
  syncAgeModeBtn();
  const snap = uiPhaseSnap(), core = window.EM.core;
  if (!snap || !core?.state) return;
  uiSyncSelectedHud();
  uiSyncTimeline(snap);
  const s = snap.s, p = snap.p, total = (core.state.data?.cards || []).length;
  const elP = document.getElementById('hud-phase'), elC = document.getElementById('hud-cards'), elM = document.getElementById('hud-mode');
  if (elP) {
    if (!uiSt.phaseBound) { uiSt.phaseBound = true; elP.style.cursor = 'pointer'; elP.title = '点击查看当前阶段工量与主力机型'; elP.onclick = () => uiTogglePhasePop(); }
    elP.textContent = snap.done ? 'P7 交付完成 · 超市已开业' : `${p.id} ${p.nameZh} · ${snap.pct}% · 主力${snap.leadZh} · 还差 ${snap.remW} 工量`;
  }
  if (uiSt.phaseOpen) {
    if (uiSt.open || window.EM.labs?.isOpen?.() || window.EM.inspect?.isOpen?.()) uiClosePhasePop();
    else uiRenderPhasePop();
  }
  if (elC) {
    if (!uiSt.cardsBound) { uiSt.cardsBound = true; elC.style.cursor = 'pointer'; elC.title = '点击打开应用内 3D 棚拍图鉴、知识卡与实验抽屉'; elC.onclick = () => openCards(); }
    const cPct = Math.round(((window.EM.score?.cardMul?.() || 1) - 1) * 100);
    elC.textContent = `知识卡 ${s.cardsFound}/${total} (+${cPct}%)`;
  }
  if (elM) elM.textContent = uiSt.open ? '暂停 · 0x' : (core.state.mode === 'Operating' ? '操作态 · 玩家' : `沙盘态 · ${core.state.timeScale}x`);
  if (elC?.parentNode) {
    let elResBtn = document.getElementById('btn-show-result');
    if (!elResBtn) {
      elResBtn = document.createElement('button');
      elResBtn.id = 'btn-show-result';
      elResBtn.type = 'button';
      elResBtn.className = 'hud-btn';
      elResBtn.style.cssText = 'display:none;padding:3px 8px;font-size:11px;border-color:var(--yellow);color:var(--yellow-lt)';
      elResBtn.textContent = '🏆 验收成绩单';
      elResBtn.onclick = () => uiShowResult();
      elC.parentNode.appendChild(elResBtn);
    }
    elResBtn.style.display = snap.done && !uiSt.resultOpen ? 'inline-block' : 'none';
    let elT = document.getElementById('hud-timer');
    if (!elT) { elT = document.createElement('span'); elT.id = 'hud-timer'; elT.className = 'hud-readout'; elC.parentNode.appendChild(elT); }
    const chOn = !!window.EM.score?.challenge?.();
    elT.style.display = chOn ? 'inline-block' : 'none';
    if (chOn) {
      const remS = Math.max(0, Math.round(25 * 60 - (s.elapsed || 0)));
      const mm = String(Math.floor(remS / 60)).padStart(2, '0'), ss = String(remS % 60).padStart(2, '0');
      elT.textContent = (s.elapsed || 0) > 25 * 60 ? `超时 00:00` : `工期 ${mm}:${ss}`;
      elT.className = remS <= 60 ? 'hud-readout crit' : (remS <= 300 ? 'hud-readout warn' : 'hud-readout');
    }
  }
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('debug') === '1') {
    if (!uiSt.dbg && document.body) { const b = document.createElement('div'); b.id = 'hud-debug'; b.className = 'hud-panel hud-readout'; b.style.cssText = 'right:12px;bottom:12px;font-size:12px;z-index:10'; document.body.appendChild(b); uiSt.dbg = b; }
    const d = window.EM.machines.exc?.getDebug?.() || { v: 0, phaseL: 0, phaseR: 0 };
    if (uiSt.dbg) uiSt.dbg.textContent = `v:${d.v.toFixed(2)} phaseL:${d.phaseL.toFixed(3)} phaseR:${d.phaseR.toFixed(3)} pct:${s.pct.toFixed(1)}%`;
  }
  window.EM?.mobile?.sync?.();
}
const UI_RES_REMARK = [
  '',
  '超市勉强建成，下局试试亲手接管主力机械并查阅原理知识卡。',
  '工程已竣工验收，注意减少碰撞违规并提升主力机作业效率。',
  '顺利完成交付！多切换当阶段主力机型并收集知识卡可冲高星。',
  '优秀工程团队！施工节奏紧凑有序，超市按期高质量开业。',
  '五星示范工地！主力切换精准，效率安全与科普满分交付。'
];
function uiHideResult() {
  uiSt.resultOpen = false;
  if (uiSt.resultEl) uiSt.resultEl.style.display = 'none';
  window.EM?.mobile?.sync?.();
}
function uiShowResult() {
  if (typeof document === 'undefined' || !document.body) return null;
  const g = window.EM.score?.getFinalGrade?.();
  if (!g) return null;
  let el = uiSt.resultEl;
  if (!el) {
    el = document.createElement('div'); el.id = 'hud-result';
    el.style.cssText = 'position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(10,12,16,.72);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px)';
    el.onclick = (e) => { e.stopPropagation(); };
    document.body.appendChild(el); uiSt.resultEl = el;
  }
  const starStr = '★'.repeat(g.stars) + '☆'.repeat(5 - g.stars);
  const cardsTotal = (window.EM.core?.state?.data?.cards || []).length || 24;
  const best = window.EM.score?.recordBest?.(g) || window.EM.score?.getBest?.() || { bestScore: g.total, bestTime: Math.round(g.timeMin * 60), stars: g.stars };
  const bm = String(Math.floor((best.bestTime || 0) / 60)).padStart(2, '0'), bs = String(Math.floor((best.bestTime || 0) % 60)).padStart(2, '0');
  el.dataset.stars = String(g.stars); el.dataset.total = String(g.total);
  el.innerHTML = '<div class="hud-panel res-card" style="position:relative;width:min(620px,94vw);padding:0;border:2px solid var(--yellow);border-top:4px solid var(--yellow);border-radius:6px;box-shadow:0 18px 48px rgba(0,0,0,.55);overflow:hidden">'
    + '<div style="padding:20px 22px;display:flex;flex-direction:column;gap:12px;text-align:center">'
    + '<div style="font-size:20px;font-weight:900;color:var(--yellow-lt);letter-spacing:2px">交付完成</div>'
    + '<div style="display:flex;align-items:baseline;justify-content:center;gap:14px;line-height:1.1">'
    + `<span id="res-stars" style="font-size:28px;letter-spacing:4px;color:var(--yellow)">${starStr}</span>`
    + `<span id="res-total" style="font-size:56px;font-weight:900;font-variant-numeric:tabular-nums;color:var(--ui-text)">${g.total}<span style="font-size:18px;font-weight:700;margin-left:4px;color:var(--yellow-lt)">分</span></span>`
    + '</div>'
    + '<div class="res-grid" style="display:grid;grid-template-columns:repeat(3,minmax(150px,1fr));gap:8px;font-size:12px">'
    + `<div class="hud-readout" style="line-height:1.6">用时 <strong>${Math.round(g.timeMin)} 分</strong> · 参考 ${g.refMin} 分<br>效率 ×${Number(g.efficiency.toFixed(2))}</div>`
    + `<div class="hud-readout" style="line-height:1.6">碰撞 <strong>${g.hits}</strong> · 违规 <strong>${g.violations}</strong><br>安全 ${Math.round(g.safety * 100)}%</div>`
    + `<div class="hud-readout" style="line-height:1.6">知识卡 <strong>${g.cards} / ${cardsTotal}</strong><br>${g.cards >= cardsTotal ? `进度 +${Math.round(((window.EM.score?.cardMul?.() || 1) - 1) * 100)}% · 全机 ×1.1` : `知识 ${Math.round(g.knowledge * 100)}% · 进度 +${g.cards * 2}%`}</div>`
    + '</div>'
    + `<div id="res-best" style="font-size:12px;color:var(--yellow-lt);font-variant-numeric:tabular-nums">最佳 ${best.bestScore} 分 · ${bm}:${bs}（${'★'.repeat(best.stars || 1)}）</div>`
    + `<div id="res-ach" style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px">${(window.EM.score?.getAchievements?.() || []).map((a) => `<span title="${a.desc}" style="padding:2px 7px;border-radius:4px;font-size:11px;border:1px solid ${a.unlocked ? 'var(--yellow)' : 'var(--iron)'};color:${a.unlocked ? 'var(--yellow-lt)' : 'var(--concrete)'};background:${a.unlocked ? 'var(--ui-ink-65)' : 'transparent'};opacity:${a.unlocked ? 1 : 0.6}">${a.unlocked ? '★' : '☆'} ${a.title}</span>`).join('')}</div>`
    + `<div style="font-size:13px;color:var(--ui-text);padding:8px 10px;border:1px solid var(--iron);background:var(--ui-ink-65)">${UI_RES_REMARK[g.stars] || UI_RES_REMARK[3]}</div>`
    + '<div style="border-top:1px solid var(--iron);margin-top:12px;padding-top:12px;display:flex;gap:12px;justify-content:center">'
    + '<button id="res-again" class="hud-btn" type="button">再来一局</button>'
    + '<button id="res-free" class="hud-btn" type="button" style="background:transparent;color:var(--ui-text);border:2px solid var(--iron);box-shadow:none">👀 自由观赏阵列</button>'
    + '</div></div></div>';
  el.querySelector('#res-again').onclick = () => { window.EM.audio?.playClick?.(); window.EM.score?.resetAll?.(); };
  el.querySelector('#res-free').onclick = () => { window.EM.audio?.playClick?.(); uiHideResult(); window.EM.cameraCtrl?.reset?.(); };
  uiClosePhasePop(); uiHideQuickMenu();
  uiSt.resultOpen = true; el.style.display = 'flex';
  window.EM?.mobile?.sync?.();
  return g;
}

onMachineRegistered(() => {
  if (typeof document !== 'undefined') uiRebuildMachBar();
});
onAgeModeChange(() => {
  syncAgeModeBtn();
});

const UI_PHASE_OPEN = [
  '工程正式开工啦，我们先请挖掘机清理表土，垃圾车负责把杂物运出工地。',
  '现在进入基坑开挖阶段，由挖掘机主力向下挖出超市地下基础。',
  '旋挖钻机已经就位，接下来我们要沿着超市主体打下稳固的桩基。',
  '基础垫层铺好了，压路机来回压实地面，让地基更加平整结实。',
  '钢结构材料进场了，汽车吊伸展支腿，把大钢梁一跨一跨吊装就位。',
  '超市主体开始封顶了，大家配合吊装屋面板，让大卖场成形。',
  '最后一步是门前广场铺装和路边硬化，压路机收尾压实就大功告成啦。',
  '全部施工圆满完成，机队正在超市门前整整齐齐列队迎接开业！'
];

function uiAnnouncePhase(idx) {
  const phases = window.EM?.core?.state?.data?.phases || [];
  const i = Math.max(0, Math.min(phases.length - 1, idx | 0));
  const p = phases[i] || window.EM?.score?.phaseCfg?.();
  if (!p) return;
  const leadZh = UI_LEAD_ZH[p.lead] || getMachineMeta(p.lead)?.zh || p.lead || '挖掘机';
  window.EM?.audio?.speak?.(UI_PHASE_OPEN[i] || `${p.id} ${p.nameZh}开始。`, { pri: 2, key: `phase:${i}` });
  if (typeof document === 'undefined' || !document.body) return;
  let el = document.getElementById('hud-phase-banner');
  if (!el) { el = document.createElement('div'); el.id = 'hud-phase-banner'; document.body.appendChild(el); }
  el.textContent = `${p.id} ${p.nameZh} · 主力${leadZh} · 参考 ${p.targetMin || 6} 分钟`;
  el.dataset.phase = p.id;
  el.classList.add('show');
  clearTimeout(uiAnnouncePhase._tm);
  uiAnnouncePhase._tm = setTimeout(() => { el.classList.remove('show'); }, 3000);
}

export function initUiEvents() {
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && uiSt.resultOpen) { e.preventDefault(); e.stopImmediatePropagation(); uiHideResult(); return; }
      if (e.code === 'Escape' && uiSt.phaseOpen && !uiSt.open) { e.preventDefault(); e.stopImmediatePropagation(); uiClosePhasePop(); return; }
      if (!uiSt.open) return;
      if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeCards(); }
      else if (e.code === 'ArrowRight') { e.preventDefault(); nextCard(); }
      else if (e.code === 'ArrowLeft') { e.preventDefault(); prevCard(); }
    }, true);
  }
  window.EM?.core?.on?.('player:process', uiPopGain);
  window.EM?.core?.on?.('phase:done', (ev) => {
    const phases = window.EM?.core?.state?.data?.phases || [];
    const toIdx = ev?.to ?? (window.EM?.ai?.getPhase?.().idx || 0);
    const fromIdx = ev?.from ?? Math.max(0, toIdx - 1);
    const fromP = phases[fromIdx], nextP = phases[toIdx], leadZh = UI_LEAD_ZH[nextP?.lead] || '挖掘机';
    window.EM?.toast?.(`🎉 ${fromP?.id || `P${fromIdx}`} ${fromP?.nameZh || ''}完成！进入 ${nextP?.id || `P${toIdx}`} ${nextP?.nameZh || ''}（推荐主力：${leadZh} 1.5×）`, 3600);
    uiAnnouncePhase(toIdx);
    syncUi(true);
  });
  window.EM?.core?.on?.('game:done', () => {
    window.EM?.releaseControl?.();
    window.EM?.toast?.('🏆 P0–P7 全部施工完成 · 全机队分列检阅！', 4000);
    if (window.EM?.polish?.startVictoryParade) {
      window.EM.polish.startVictoryParade(() => {
        uiShowResult();
        syncUi(true);
      });
    } else {
      uiShowResult();
    }
    syncUi(true);
  });
  window.EM?.core?.on?.('collision', (ev) => {
    if (!ev?.playerInvolved && ev?.tier !== 'heavy') return;
    const now = Date.now();
    if (now - lastCollisionToastT < 3500) return;
    lastCollisionToastT = now;
    const aZh = UI_LEAD_ZH[ev?.a] || ev?.a || '机械';
    const bZh = ev?.b && ev.b !== 'static' ? (UI_LEAD_ZH[ev.b] || ev.b) : '场地设施';
    window.EM?.toast?.(`⚠ ${aZh} 与 ${bZh} 发生碰撞，请留意安全间距`, 2400);
  });
  window.EM?.core?.on?.('prop:damaged', (ev) => {
    if (!ev) return;
    const now = Date.now();
    if (now - lastPropToastT < 2000) return;
    lastPropToastT = now;
    window.EM?.toast?.(`💥 撞击${ev.labelZh || '场地设施'}！安全分 -${ev.penalty ?? 2}`, 2600);
  });
  window.EM?.core?.on?.('violation', (ev) => {
    if (ev?.toasted || ev?.kind === 'redLight') return;
    const now = Date.now();
    if (now - lastViolationToastT < 2500) return;
    lastViolationToastT = now;
    const msg = ev?.msg || (ev?.kind === 'offsite_restricted'
      ? '⚠ 履带/场内重机禁止驶出工地进入市政道路（-8分）'
      : '⚠ 违反安全规范！安全分 -8');
    window.EM?.toast?.(msg, 3000);
  });
  window.EM?.core?.on?.('achievement:unlock', (ev) => {
    if (!ev) return;
    window.EM?.toast?.(`解锁成就：${ev.title}`, 3200);
    window.EM?.audio?.playSfx?.('fanfare');
  });
  window.EM?.core?.on?.('mode', () => syncUi(true));
}

export function stepUi(dt) {
  uiSyncSelectedHud();
  uiPollAnomalies(dt || 0);
  uiSt.tAcc += dt || 0;
  if (uiSt.tAcc >= 0.1) { uiSt.tAcc = 0; syncUi(false); }
}

export const uiApi = {
  openInspector: (id) => window.EM?.inspect?.open?.(id),
  openCards,
  closeCards,
  nextCard,
  prevCard,
  syncUi,
  step: stepUi,
  rebuildMachBar: uiRebuildMachBar,
  triggerWhy: uiShowWhy,
  togglePhasePanel: uiTogglePhasePop,
  closePhasePanel: uiClosePhasePop,
  showResult: uiShowResult,
  hideResult: uiHideResult,
  announcePhase: uiAnnouncePhase,
  showQuickMenu: uiShowQuickMenu,
  hideQuickMenu: uiHideQuickMenu,
  isBusy: () => uiSt.open || uiSt.resultOpen || studioDrawer.isOpen() || !!window.EM?.labs?.isOpen?.() || !!window.EM?.inspect?.isOpen?.() || !!window.EM?.startScreen?.isOpen?.()
};
