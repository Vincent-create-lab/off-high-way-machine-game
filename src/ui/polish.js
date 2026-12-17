const PL_IDS = ['exc', 'loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp'];
const PL_NAMES = { exc: '挖掘机', loa: '装载机', drl: '旋挖钻机', gar: '垃圾车', rol: '压路机', crn: '起重机', mix: '搅拌车', dmp: '运沙车' };
const PL_MAIN = { exc: '空格 挖/卸', loa: '空格 铲/卸', drl: 'R/F 提钻护筒', gar: '空格 压实', rol: 'V 振动开关', crn: 'Q/E 卷扬', mix: '空格 浇筑', dmp: '空格 卸沙' };
const PL_WTH = ['sunny', 'dust', 'rain'], PL_WTH_ZH = { sunny: '晴', dust: '尘', rain: '雨' }, PL_SPD = [1, 2, 4];
const PL_OB_KEY = 'em_onboard_v15';
const PL_OB_STEPS = ['① 按 1 上机', '② 空格挖一斗', '③ 开走卸土', '④ Esc 交还'];
const PL_WELCOME_TEXT = '欢迎来到超级市场建设工地。数字键一到八接管机械，点击机械或地面可以打开快捷菜单。';
const plSt = {
  hooked: false, keysBound: false, toolsEl: null, guideEl: null, tourEl: null, obEl: null, saveEl: null, volEl: null, achEl: null,
  obOpen: false, obStep: 0, obTm: 0, a11y: false, tour: false, help: false, saveOpen: false, volOpen: false, achOpen: false,
  tourIdx: 0, tourT: 0, tourAng: 0, idleAcc: 0, _lastW: 'sunny',
  victoryT: 0, victoryActive: false, victoryDoneCb: null,
  guideMach: null, guideT: 0, guideDone: new Set(), guideFlags: [false, false, false], greet: false,
  vol: { music: 0.5, sfx: 0.8, voice: 0.95 }
};
const PL_VOICE = {
  exc: '这里是挖掘机，正挥动大臂把基坑里的泥土一斗一斗挖出来。',
  loa: '装载机开足马力，把松散的土石和沙料铲起装车。',
  drl: '旋挖钻机正在稳稳下钻，为超市主体打出一排坚固的承重桩。',
  gar: '垃圾车一路收集工地边角的建筑废料，洗完轮胎送到城外垃圾站。',
  rol: '压路机开启振动钢轮，把施工便道和超市前广场一遍遍压平。',
  crn: '汽车吊支腿已撑稳，正把钢筋和钢梁缓缓吊向超市主体上方。',
  mix: '混凝土搅拌车滚筒不停转动，把刚拌好的水泥砂浆送到浇筑点。',
  dmp: '大型运沙车往返原料场和工地之间，卸下金黄的砂石铺垫场地。'
};

function plReducedMotion() { return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches; }
function plPopTop() {
  const r = plSt.toolsEl?.getBoundingClientRect?.();
  return `${r && r.bottom > 0 ? Math.round(r.bottom + 8) : 180}px`;
}

function plGetStats() {
  const av = window.EM.audio?.getVols?.();
  if (av) plSt.vol = { music: av.m ?? plSt.vol.music, sfx: av.s ?? plSt.vol.sfx, voice: av.v ?? plSt.vol.voice };
  const rhy = window.EM.audio?.isRhythm ? !!window.EM.audio.isRhythm() : true;
  return {
    speed: window.EM.core?.state?.timeScale || 1,
    weather: window.EM.render?.getStats?.()?.weather || 'sunny',
    a11y: plSt.a11y, tour: plSt.tour, tourMach: PL_IDS[plSt.tourIdx],
    guideMach: plSt.guideMach, onboardOpen: plSt.obOpen, onboardStep: plSt.obStep, muted: !!window.EM.audio?.isMuted?.(),
    music: !!window.EM.audio?.isMusic?.(), voice: !!window.EM.audio?.isVoice?.(),
    challenge: !!window.EM.score?.challenge?.(), vol: Object.assign({ rhythm: rhy }, plSt.vol)
  };
}

function plSyncDom() {
  const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
  if (hm) hm.dataset.polishState = JSON.stringify(plGetStats());
  plSyncTools();
}

function plCycleSpeed() {
  const st = window.EM.core?.state; if (!st) return 1;
  const cur = PL_SPD.indexOf(st.timeScale);
  st.timeScale = PL_SPD[(cur + 1) % PL_SPD.length];
  window.EM.ui?.syncUi?.(true); plSyncDom();
  return st.timeScale;
}

function plCycleWeather() {
  const cur = window.EM.render?.getStats?.()?.weather || 'sunny';
  const nxt = PL_WTH[(PL_WTH.indexOf(cur) + 1) % PL_WTH.length];
  window.EM.render?.setWeather?.(nxt);
  plSyncDom();
  return nxt;
}

function plSetA11y(on) {
  plSt.a11y = on === undefined ? !plSt.a11y : !!on;
  const strip = typeof document !== 'undefined' && document.getElementById('pl-a11y-strip');
  const ph = typeof document !== 'undefined' && document.getElementById('hud-phase');
  if (strip) strip.style.display = plSt.a11y ? 'block' : 'none';
  if (ph) ph.style.backgroundImage = plSt.a11y ? 'repeating-linear-gradient(45deg,var(--green) 0 3px,var(--ui-ink-65) 3px 6px)' : '';
  plSyncDom();
  return plSt.a11y;
}

function plUpdateTourCaption() {
  if (!plSt.tourEl) return;
  const id = PL_IDS[plSt.tourIdx];
  const ph = window.EM.score?.phaseCfg?.() || window.EM.core?.state?.data?.phases?.[0] || { id: 'P0', nameZh: '场地清理' };
  plSt.tourEl.textContent = `巡游中：${PL_NAMES[id]}正在${ph.nameZh}（任意操作退出）`;
  window.EM.audio?.speak?.(PL_VOICE[id] || `${PL_NAMES[id]} 正在作业。`);
}

function plToggleTour(force) {
  const on = force === undefined ? !plSt.tour : !!force;
  plSt.tour = on && (window.EM.core?.state?.mode || 'Sandbox') === 'Sandbox';
  if (plSt.tour) { plSt.tourT = 0; plSt.idleAcc = 0; }
  if (!plSt.tourEl && typeof document !== 'undefined' && document.body) {
    const d = document.createElement('div'); d.id = 'hud-tour'; d.className = 'hud-panel hud-readout';
    d.style.cssText = 'display:none;left:50%;bottom:48px;transform:translateX(-50%);z-index:28;padding:7px 14px;font-size:13px;white-space:nowrap;border-color:var(--yellow)';
    document.body.appendChild(d); plSt.tourEl = d;
  }
  if (plSt.tourEl) { plSt.tourEl.style.display = plSt.tour ? 'block' : 'none'; if (plSt.tour) plUpdateTourCaption(); }
  plSyncDom();
  return plSt.tour;
}

function plStartVictoryParade(onDone) {
  plSt.victoryActive = true;
  plSt.victoryT = 0;
  plSt.victoryDoneCb = typeof onDone === 'function' ? onDone : null;
  if (plSt.tour) plToggleTour(false);
  window.EM?.ai?.snapToParadeFormation?.();
  const cols = ['YELLOW_LT', 'GREEN', 'RED', 'CLOUD'];
  for (let b = 0; b < 3; b++) {
    const cx = -3 + b * 6;
    const cz = 10 + (b % 2) * 8;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      window.EM?.phys?.spawnFX?.(cx, 6.5, cz, Math.cos(a) * 3.8, 4.2 + Math.random() * 2.5, Math.sin(a) * 3.8, 2.4, 1.8, 4.2, cols[i % cols.length]);
    }
  }
}

function plStopVictoryParade(triggerCb = false) {
  if (!plSt.victoryActive) return;
  plSt.victoryActive = false;
  const cb = plSt.victoryDoneCb;
  plSt.victoryDoneCb = null;
  if (triggerCb && cb) cb();
}

function plApplyVictoryCamera(camera, dt) {
  if (!plSt.victoryActive || !camera) return false;
  plSt.victoryT += dt || 0.016;
  const t = Math.min(1, plSt.victoryT / 3.2);
  const ease = 1 - Math.pow(1 - t, 3);
  const cx = 3.0 + Math.sin(ease * 0.65) * 4.5;
  const cz = 34.0 - ease * 10.0;
  const cy = 18.0 - ease * 4.5;
  camera.position.set(cx, cy, cz);
  camera.lookAt(3.0, 2.2, 6.0);
  if (plSt.victoryT >= 3.2) {
    plStopVictoryParade(true);
  }
  return true;
}

function plApplyTourCamera(camera, dt) {
  if (!plSt.tour || !camera) return false;
  const rig = window.EM.machines[PL_IDS[plSt.tourIdx]]?.getRig?.();
  if (!rig) return false;
  if (plReducedMotion()) plSt.tourAng = 0.65 + plSt.tourIdx * 1.05;
  else plSt.tourAng += (dt || 0.016) * 0.35;
  const p = rig.root.position, r = 13.5;
  camera.position.set(p.x + Math.cos(plSt.tourAng) * r, p.y + 8.5, p.z + Math.sin(plSt.tourAng) * r);
  camera.lookAt(p.x, p.y + 1.5, p.z);
  return true;
}

function plRenderGuide() {
  if (!plSt.guideEl) return;
  if (!plSt.guideMach) { plSt.guideEl.style.display = 'none'; return; }
  const id = plSt.guideMach, f = plSt.guideFlags, rem = Math.max(0, Math.ceil(30 - plSt.guideT));
  const row = (ok, txt) => `<div style="font-size:11px;padding:2px 5px;border-left:3px solid ${ok ? 'var(--green)' : 'var(--yellow)'};color:${ok ? 'var(--yellow-lt)' : 'var(--ui-text)'}">${ok ? '[✓]' : '[ ]'} ${txt}</div>`;
  plSt.guideEl.style.display = 'flex';
  plSt.guideEl.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:700;color:var(--yellow-lt)"><span>${PL_NAMES[id]} 三步上手 (${rem}s)</span><button id="pl-gskip" class="hud-btn" type="button" style="font-size:11px;padding:1px 6px">跳过</button></div>`
    + row(f[0], '行走/动作：W / S') + row(f[1], '转向/回转：A / D') + row(f[2], `主作业：${PL_MAIN[id]}`);
  const sk = plSt.guideEl.querySelector('#pl-gskip'); if (sk) sk.onclick = plSkipGuide;
}

function plStartGuide(id) {
  if (!id || plSt.guideDone.has(id)) return;
  if (!plSt.guideEl && typeof document !== 'undefined' && document.body) {
    const d = document.createElement('div'); d.id = 'hud-guide'; d.className = 'hud-panel';
    d.style.cssText = 'display:none;left:12px;bottom:52px;width:248px;z-index:26;padding:8px 10px;flex-direction:column;gap:4px';
    document.body.appendChild(d); plSt.guideEl = d;
  }
  plSt.guideMach = id; plSt.guideT = 0; plSt.guideFlags = [false, false, false];
  window.EM.audio?.speak?.(`你现在驾驶的是${PL_NAMES[id]}，试试前后行驶、左右转向，跟着地面的金色光圈完成这一轮作业吧。`, { pri: 1, key: `guide:${id}` });
  plRenderGuide(); plSyncDom();
}

function plSkipGuide() {
  if (plSt.guideMach) plSt.guideDone.add(plSt.guideMach);
  plSt.guideMach = null; plRenderGuide(); plSyncDom();
}

function plObSaved() { try { return typeof localStorage !== 'undefined' && !!localStorage.getItem(PL_OB_KEY); } catch (_) { return false; } }
function plObMarkDone() { try { if (typeof localStorage !== 'undefined') localStorage.setItem(PL_OB_KEY, '1'); } catch (_) {} }
function plRenderOnboard() {
  if (!plSt.obEl) return;
  if (!plSt.obOpen) { plSt.obEl.style.display = 'none'; return; }
  const st = plSt.obStep;
  plSt.obEl.dataset.step = String(st); plSt.obEl.dataset.done = st >= 4 ? '1' : '0';
  plSt.obEl.style.display = 'flex';
  const rows = PL_OB_STEPS.map((txt, i) => {
    const done = i < st, cur = i === st;
    const bd = done ? 'var(--green)' : (cur ? 'var(--yellow)' : 'var(--iron)');
    const col = done ? 'var(--yellow-lt)' : (cur ? 'var(--ui-text)' : 'var(--concrete)');
    return `<div style="font-size:12px;padding:3px 6px;border-left:3px solid ${bd};color:${col};background:${cur ? 'var(--ui-ink-65)' : 'transparent'}">${done ? '[✓]' : (cur ? '[▶]' : '[ ]')} ${txt}</div>`;
  }).join('');
  plSt.obEl.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;color:var(--yellow-lt)"><span>60 秒快速上手（${Math.min(4, st)}/4）</span><button id="ob-skip" class="hud-btn" type="button" style="font-size:11px;padding:1px 6px">跳过</button></div>`
    + rows + '<div style="font-size:11px;color:var(--concrete);margin-top:2px">完成后不再弹出 · 按 H 可随时重看</div>';
  const sk = plSt.obEl.querySelector('#ob-skip'); if (sk) sk.onclick = () => plFinishOnboard(false);
}
function plStartOnboard(force) {
  if (!force && plObSaved()) return false;
  if (!force && typeof document !== 'undefined' && (document.body?.classList?.contains('is-mobile-ui') || document.body?.classList?.contains('is-tablet-ui'))) return false;
  if (typeof document === 'undefined' || !document.body) return false;
  clearTimeout(plSt.obTm); plSt.obTm = 0;
  if (!plSt.obEl) {
    const d = document.createElement('div'); d.id = 'hud-onboard'; d.className = 'hud-panel';
    d.style.cssText = 'display:none;left:12px;bottom:52px;width:268px;z-index:43;padding:10px 12px;border:2px solid var(--yellow);border-radius:6px;flex-direction:column;gap:5px';
    document.body.appendChild(d); plSt.obEl = d;
  }
  plSt.obOpen = true; plSt.obStep = 0;
  plRenderOnboard(); plSyncDom();
  return true;
}
function plFinishOnboard(completed) {
  clearTimeout(plSt.obTm); plSt.obTm = 0;
  plObMarkDone();
  if (completed) {
    plSt.obStep = 4; plRenderOnboard();
    window.EM.toast?.('新手引导完成 · 按 H 可随时重看');
    plSt.obTm = setTimeout(() => { plSt.obOpen = false; plRenderOnboard(); plSyncDom(); }, 1200);
  } else {
    plSt.obOpen = false; plRenderOnboard(); plSyncDom();
  }
}

function plClosePopPanels(except) {
  if (except !== 'save') { plSt.saveOpen = false; if (plSt.saveEl) plSt.saveEl.style.display = 'none'; }
  if (except !== 'vol') { plSt.volOpen = false; if (plSt.volEl) plSt.volEl.style.display = 'none'; }
  if (except !== 'ach') { plSt.achOpen = false; if (plSt.achEl) plSt.achEl.style.display = 'none'; }
  if (except !== 'help') { plSt.help = false; const h = document.getElementById('hud-help'); if (h) h.style.display = 'none'; }
  if (except) window.EM.ui?.closePhasePanel?.();
}

function plRenderSave() {
  if (!plSt.saveEl || !plSt.saveOpen) return;
  const slots = (window.EM.core?.listSlots?.() || [1, 2, 3].map((s) => ({ slot: s, saved: false, ts: 0, phase: 'P0' }))).filter((x) => typeof x.slot === 'number');
  const fmt = (ts) => (ts ? new Date(ts).toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit' }) : '空');
  plSt.saveEl.innerHTML = '<div class="hazard"></div><div style="padding:8px 10px;display:flex;flex-direction:column;gap:6px;font-size:12px">'
    + '<div style="display:flex;justify-content:space-between;align-items:center"><strong style="color:var(--yellow-lt)">进度存档</strong><button id="sv-x" class="hud-btn" type="button" style="padding:1px 6px;font-size:11px">×</button></div>'
    + slots.map((x) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:var(--ui-ink-65);padding:4px 6px;border:1px solid var(--iron)"><span>存档 ${x.slot} · ${x.saved ? `${fmt(x.ts)} · ${x.phase}` : '空'}</span><span style="display:flex;gap:4px"><button class="hud-btn sv-w" data-s="${x.slot}" type="button" style="padding:2px 7px;font-size:11px">存</button><button class="hud-btn sv-r ${x.saved ? '' : 'is-off'}" data-s="${x.slot}" type="button" style="padding:2px 7px;font-size:11px">读</button></span></div>`).join('')
    + '</div>';
  plSt.saveEl.querySelector('#sv-x').onclick = () => plToggleSave(false);
  plSt.saveEl.querySelectorAll('.sv-w').forEach((b) => { b.onclick = () => { const s = Number(b.dataset.s); window.EM.audio?.playClick?.(); window.EM.toast?.(window.EM.core?.saveSlot?.(s) ? `已保存存档 ${s}` : '保存失败'); plRenderSave(); plSyncDom(); }; });
  plSt.saveEl.querySelectorAll('.sv-r').forEach((b) => { b.onclick = () => { const s = Number(b.dataset.s); window.EM.audio?.playClick?.(); const ok = window.EM.core?.loadSlot?.(s); if (ok) window.EM.ui?.syncUi?.(true); window.EM.toast?.(ok ? `已恢复存档 ${s}` : `存档 ${s} 暂无记录`); plRenderSave(); plSyncDom(); }; });
}
function plToggleSave(force) {
  const on = force === undefined ? !plSt.saveOpen : !!force;
  if (on) plClosePopPanels('save');
  plSt.saveOpen = on;
  if (!plSt.saveEl && typeof document !== 'undefined' && document.body) {
    const d = document.createElement('div'); d.id = 'hud-save'; d.className = 'hud-panel';
    d.style.cssText = 'display:none;right:12px;width:280px;z-index:46';
    document.body.appendChild(d); plSt.saveEl = d;
  }
  if (plSt.saveEl) { if (on) plSt.saveEl.style.top = plPopTop(); plSt.saveEl.style.display = on ? 'block' : 'none'; if (on) plRenderSave(); }
  plSyncTools(); return on;
}

function plRenderVol() {
  if (!plSt.volEl || !plSt.volOpen) return;
  const v = plGetStats().vol, vi = window.EM.audio?.getVoiceInfo?.() || { style: 'warm', styleLabel: '暖声解说', voiceName: '' };
  const ra = window.EM.audio?.getStats?.()?.realAssets;
  const srcTag = ra?.buffersLoaded > 0 ? `实录音源(${ra.buffersLoaded})` : '合成备胎';
  const row = (k, lbl, val) => `<div style="display:flex;align-items:center;gap:6px"><label for="vol-${k}" style="min-width:34px">${lbl}</label><input id="vol-${k}" data-vk="${k}" type="range" min="0" max="100" step="5" value="${Math.round(val * 100)}" style="flex:1;accent-color:var(--yellow)"><span id="vp-${k}" style="min-width:32px;text-align:right">${Math.round(val * 100)}%</span></div>`;
  const vBtns = [['warm', '暖声解说'], ['calm', '沉稳指挥'], ['chime', '柔和提示音']].map(([k, lbl]) => `<button class="hud-btn pl-vs ${vi.style === k ? 'is-on' : 'is-off'}" data-vs="${k}" type="button" style="flex:1;padding:2px 4px;font-size:10px">${lbl}</button>`).join('');
  plSt.volEl.innerHTML = '<div class="hazard"></div><div style="padding:8px 10px;display:flex;flex-direction:column;gap:6px;font-size:12px">'
    + `<div style="display:flex;justify-content:space-between;align-items:center"><strong style="color:var(--yellow-lt)">音频混音调节 <span style="color:var(--concrete);font-size:10px;font-weight:400">· ${srcTag}</span></strong><button id="vol-x" class="hud-btn" type="button" style="padding:1px 6px;font-size:11px">×</button></div>`
    + row('music', '音乐', v.music) + row('sfx', '音效', v.sfx) + row('voice', '语音', v.voice)
    + `<div style="display:flex;flex-direction:column;gap:3px"><div style="display:flex;justify-content:space-between;align-items:center;font-size:11px"><span>解说音色</span><span style="color:var(--concrete);max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${vi.voiceName || vi.styleLabel}</span></div><div style="display:flex;gap:4px">${vBtns}</div></div>`
    + `<div style="display:flex;justify-content:space-between;align-items:center"><span>施工节奏音(R)</span><button id="pl-rhy" class="hud-btn ${v.rhythm ? 'is-on' : 'is-off'}" type="button" style="padding:2px 8px;font-size:11px">${v.rhythm ? '节奏音:开' : '节奏音:关'}</button></div></div>`;
  plSt.volEl.querySelector('#vol-x').onclick = () => plToggleVol(false);
  plSt.volEl.querySelectorAll('input[data-vk]').forEach((inp) => { inp.oninput = (e) => { const k = e.target.dataset.vk, val = Number(e.target.value) / 100; plSt.vol[k] = val; window.EM.audio?.setVol?.(k, val); const sp = plSt.volEl.querySelector(`#vp-${k}`); if (sp) sp.textContent = `${Math.round(val * 100)}%`; plSyncDom(); }; });
  plSt.volEl.querySelectorAll('.pl-vs').forEach((b) => { b.onclick = () => { const info = window.EM.audio?.setVoiceStyle?.(b.dataset.vs); window.EM.toast?.(`语音风格：${info?.styleLabel || b.dataset.vs}`); plRenderVol(); plSyncDom(); }; });
  plSt.volEl.querySelector('#pl-rhy').onclick = () => { window.EM.audio?.playSfx?.('toggle'); const on = window.EM.audio?.setRhythm ? window.EM.audio.setRhythm() : !v.rhythm; window.EM.toast?.(`施工节奏音：${on ? '开' : '关'}`); plRenderVol(); plSyncDom(); };
}
function plToggleVol(force) {
  const on = force === undefined ? !plSt.volOpen : !!force;
  if (on) plClosePopPanels('vol');
  plSt.volOpen = on;
  if (!plSt.volEl && typeof document !== 'undefined' && document.body) {
    const d = document.createElement('div'); d.id = 'hud-vol'; d.className = 'hud-panel';
    d.style.cssText = 'display:none;right:12px;width:264px;z-index:46';
    document.body.appendChild(d); plSt.volEl = d;
  }
  if (plSt.volEl) { if (on) plSt.volEl.style.top = plPopTop(); plSt.volEl.style.display = on ? 'block' : 'none'; if (on) plRenderVol(); }
  plSyncTools(); return on;
}

function plRenderAch() {
  if (!plSt.achEl || !plSt.achOpen) return;
  const list = window.EM.score?.getAchievements?.() || [];
  const got = list.filter((a) => a.unlocked).length;
  plSt.achEl.innerHTML = '<div class="hazard"></div><div style="padding:6px 8px;display:flex;flex-direction:column;gap:4px;font-size:11px">'
    + `<div style="display:flex;justify-content:space-between;align-items:center"><strong style="color:var(--yellow-lt);font-size:12px">工地成就 (${got}/${list.length || 6})</strong><button id="ach-x" class="hud-btn" type="button" style="padding:1px 6px;font-size:11px">×</button></div>`
    + list.map((a) => `<div style="display:flex;align-items:center;gap:5px;background:var(--ui-ink-65);padding:3px 6px;border:1px solid ${a.unlocked ? 'var(--yellow)' : 'var(--iron)'};opacity:${a.unlocked ? 1 : 0.68};line-height:1.25"><span style="color:${a.unlocked ? 'var(--yellow-lt)' : 'var(--concrete)'}">${a.unlocked ? '★' : '☆'}</span><div style="min-width:0"><span style="font-weight:700;color:${a.unlocked ? 'var(--yellow-lt)' : 'var(--ui-text)'}">${a.title}</span> <span style="color:var(--concrete)">· ${a.desc}</span></div></div>`).join('')
    + '</div>';
  plSt.achEl.querySelector('#ach-x').onclick = () => plToggleAch(false);
}
function plToggleAch(force) {
  const on = force === undefined ? !plSt.achOpen : !!force;
  if (on) plClosePopPanels('ach');
  plSt.achOpen = on;
  if (!plSt.achEl && typeof document !== 'undefined' && document.body) {
    const d = document.createElement('div'); d.id = 'hud-ach'; d.className = 'hud-panel';
    d.style.cssText = 'display:none;right:12px;width:276px;z-index:46';
    document.body.appendChild(d); plSt.achEl = d;
  }
  if (plSt.achEl) { if (on) plSt.achEl.style.top = plPopTop(); plSt.achEl.style.display = on ? 'block' : 'none'; if (on) plRenderAch(); }
  plSyncTools(); return on;
}

function plEnsureTools() {
  if (plSt.toolsEl || typeof document === 'undefined' || !document.body) return plSt.toolsEl;
  const d = document.createElement('div'); d.id = 'hud-tools'; d.className = 'hud-panel';
  d.style.cssText = 'top:96px;right:12px;z-index:25;display:flex;flex-wrap:wrap;gap:4px;max-width:424px;padding:6px 8px';
  const bs = 'font-size:11px;padding:3px 7px';
  d.innerHTML = `<div id="pl-a11y-strip" style="display:none;width:100%;height:6px;background:repeating-linear-gradient(45deg,var(--yellow) 0 4px,var(--ui-ink) 4px 8px)"></div>`
    + [['pl-spd', '速度 1x'], ['pl-wth', '天气:晴'], ['pl-qual', '画质:高配'], ['pl-touch', '摇杆:自动'], ['pl-insp', '解剖(I)'], ['pl-cab', '驾驶舱(C)'], ['pl-tour', '巡游'], ['pl-mus', '音乐'], ['pl-voi', '语音'], ['pl-vol', '音量'], ['pl-save', '存档'], ['pl-ach', '成就'], ['pl-chal', '挑战'], ['pl-a11y', '无障碍'], ['pl-mute', '静音(M)'], ['pl-help', '帮助(H)']]
      .map(([id, txt]) => `<button id="${id}" class="hud-btn" type="button" style="${bs}">${txt}</button>`).join('');
  document.body.appendChild(d); plSt.toolsEl = d;
  d.querySelector('#pl-spd').onclick = () => { window.EM.audio?.playClick?.(); plCycleSpeed(); };
  d.querySelector('#pl-wth').onclick = () => { window.EM.audio?.playClick?.(); plCycleWeather(); };
  d.querySelector('#pl-qual').onclick = () => {
    window.EM.audio?.playClick?.();
    const p = window.EM.quality?.cycleTier?.();
    if (p) window.EM.toast?.(`画质已切换至：${p.labelZh}（阴影 ${p.shadowSize} · 车辆 ${p.maxVehicles} · 粒子 ${p.maxParticles}）`);
    plSyncDom();
  };
  d.querySelector('#pl-touch').onclick = () => {
    window.EM.audio?.playSfx?.('toggle');
    const on = window.EM.mobile?.toggleTouchPad?.();
    window.EM.toast?.(`触控摇杆：${on ? '开启' : '关闭'}`);
    plSyncDom();
  };
  d.querySelector('#pl-insp').onclick = () => { window.EM.audio?.playClick?.(); window.EM.inspect?.isOpen?.() ? window.EM.inspect.close() : (window.EM.ui?.openInspector?.() || window.EM.inspect?.open?.(window.EM.selectedId || 'exc')); };
  d.querySelector('#pl-cab').onclick = () => { if (window.EM.core?.state?.mode !== 'Operating') document.getElementById('btn-takeover')?.click(); window.EM.inspect?.toggleCab?.(); plSyncDom(); };
  d.querySelector('#pl-tour').onclick = () => { window.EM.audio?.playSfx?.('toggle'); plToggleTour(); };
  d.querySelector('#pl-mus').onclick = () => { window.EM.audio?.playSfx?.('toggle'); window.EM.toast?.(window.EM.audio?.setMusic?.() ? '音乐开启' : '音乐关闭'); plSyncDom(); };
  d.querySelector('#pl-voi').onclick = () => { window.EM.audio?.playSfx?.('toggle'); const on = window.EM.audio?.setVoice?.(); window.EM.toast?.(on ? '语音讲解开启' : '语音关闭（仅字幕）'); plSyncDom(); };
  d.querySelector('#pl-vol').onclick = () => { window.EM.audio?.playClick?.(); plToggleVol(); };
  d.querySelector('#pl-save').onclick = () => { window.EM.audio?.playClick?.(); plToggleSave(); };
  d.querySelector('#pl-ach').onclick = () => { window.EM.audio?.playClick?.(); plToggleAch(); };
  d.querySelector('#pl-chal').onclick = () => {
    window.EM.audio?.playSfx?.('toggle');
    const on = window.EM.score?.challenge?.(!window.EM.score?.challenge?.());
    window.EM.toast?.(on ? '挑战工期模式：开（限时25分）' : '挑战工期模式：关'); plSyncDom();
  };
  d.querySelector('#pl-a11y').onclick = () => { window.EM.audio?.playSfx?.('toggle'); plSetA11y(); };
  d.querySelector('#pl-mute').onclick = () => { window.EM.audio?.setMuted?.(!window.EM.audio?.isMuted?.()); plSyncDom(); };
  d.querySelector('#pl-help').onclick = () => { window.EM.audio?.playClick?.(); plToggleHelp(); };
  plEnsureCamPad();
  return d;
}

function plEnsureCamPad() {
  if (plSt.camEl || typeof document === 'undefined' || !document.body) return plSt.camEl;
  const c = document.createElement('div'); c.id = 'hud-cam'; c.className = 'hud-panel';
  c.style.cssText = 'right:12px;bottom:48px;z-index:26;padding:6px;display:grid;grid-template-columns:repeat(3,34px);gap:4px';
  const acts = [
    ['↺', () => window.EM.cameraCtrl?.orbit?.(-0.28, 0)], ['↑', () => window.EM.cameraCtrl?.pan?.(0, -4)], ['↻', () => window.EM.cameraCtrl?.orbit?.(0.28, 0)],
    ['←', () => window.EM.cameraCtrl?.pan?.(-4, 0)], ['归位', () => { window.EM.cameraCtrl?.reset?.(); window.EM.toast?.('视角已归位'); }], ['→', () => window.EM.cameraCtrl?.pan?.(4, 0)],
    ['－', () => window.EM.cameraCtrl?.zoom?.(1.18)], ['↓', () => window.EM.cameraCtrl?.pan?.(0, 4)], ['＋', () => window.EM.cameraCtrl?.zoom?.(0.84)]
  ];
  c.innerHTML = acts.map(([lbl, _], i) => `<button id="cam-b${i}" class="hud-btn" type="button" style="font-size:11px;padding:4px 0;${i === 4 ? 'background:var(--yellow-lt);color:var(--ink-brown)' : ''}">${lbl}</button>`).join('');
  document.body.appendChild(c); plSt.camEl = c;
  acts.forEach(([_, fn], i) => { c.querySelector(`#cam-b${i}`).onclick = () => { window.EM.audio?.playClick?.(); fn(); plSyncDom(); }; });
  return c;
}

function plSyncTools() {
  const el = plEnsureTools(); if (!el) return;
  const st = plGetStats();
  const s = (id, t, on) => {
    const b = el.querySelector('#' + id);
    if (b) { b.textContent = t; if (on !== undefined) { b.classList.toggle('is-off', !on); b.classList.toggle('is-on', !!on); } }
  };
  s('pl-spd', `速度 ${st.speed}x`);
  s('pl-wth', `天气:${PL_WTH_ZH[st.weather] || '晴'}`);
  const qp = window.EM.quality?.getPreset?.();
  if (qp) s('pl-qual', `画质:${qp.labelZh}`);
  const tpOn = !!window.EM.mobile?.isTouchPadOn?.();
  s('pl-touch', tpOn ? '摇杆:开' : '摇杆:关', tpOn);
  s('pl-tour', st.tour ? '停巡游' : '巡游', st.tour);
  s('pl-mus', st.music ? '音乐:开' : '音乐:关', st.music);
  s('pl-voi', st.voice ? '语音:开' : '语音:关', st.voice);
  s('pl-chal', st.challenge ? '挑战:开' : '挑战', st.challenge);
  s('pl-a11y', st.a11y ? '无障碍:开' : '无障碍', st.a11y);
  s('pl-mute', st.muted ? '已静音(M)' : '静音(M)', !st.muted);
  s('pl-vol', '音量', plSt.volOpen);
  s('pl-save', '存档', plSt.saveOpen);
  s('pl-ach', '成就', plSt.achOpen);
  s('pl-help', '帮助(H)', plSt.help);
}

function plToggleHelp(force) {
  const on = force === undefined ? !plSt.help : !!force;
  if (on) plClosePopPanels('help');
  plSt.help = on;
  let el = document.getElementById('hud-help');
  if (!el && on) {
    el = document.createElement('div'); el.id = 'hud-help'; el.className = 'hud-panel';
    el.style.cssText = 'right:12px;z-index:46;padding:10px 12px;max-width:364px;font-size:12px;line-height:1.6';
    el.innerHTML = '<div style="color:var(--yellow-lt);font-weight:700;margin-bottom:6px">操作与功能指南 · H 收起</div>'
      + '<div><strong style="color:var(--yellow-lt)">驾驶：</strong>1–8 选机接管 · 双击机器直接接管 · W/S 行走 · A/D 转向/回转 · Shift 精控 · Esc 交回 AI</div>'
      + '<div><strong style="color:var(--yellow-lt)">施工：</strong>↑↓ 臂距 · ←→ 高度 · 空格 挖/卸/压 · 装载机 R/F 动臂 · T/G 铲斗 · 点塔吊灯/道闸/洗车槽（L/G/K）切换设施</div>'
      + '<div><strong style="color:var(--yellow-lt)">观察：</strong>拖拽转视角 · Shift+拖拽平移 · 滚轮/双指缩放 · Home 归位 · I 解剖 · C 驾驶舱 · N 切天气 · U 安全鸣笛</div>'
      + '<div><strong style="color:var(--yellow-lt)">声音：</strong>M 静音 · B 音乐 · Y 语音 · R 施工节奏音 · 知识卡内含小实验与朗读</div>'
      + '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap"><button id="help-reob" class="hud-btn" type="button" style="font-size:11px;padding:2px 8px">重看新手引导</button><button id="btn-help-start" class="hud-btn" type="button" style="font-size:11px;padding:2px 8px">返回封面与须知</button></div>';
    document.body.appendChild(el);
    el.querySelector('#help-reob').onclick = () => { window.EM.audio?.playClick?.(); plStartOnboard(true); };
    el.querySelector('#btn-help-start').onclick = () => { window.EM.audio?.playClick?.(); plToggleHelp(false); window.EM.startScreen?.open?.(); };
  }
  if (el) { if (on) el.style.top = plPopTop(); el.style.display = on ? 'block' : 'none'; }
  if (on && !plSt.obOpen) plStartOnboard(true);
  plSyncTools();
  return on;
}

function plOnKey(code) {
  plSt.idleAcc = 0;
  if (plSt.victoryActive && plSt.victoryT > 0.6) plStopVictoryParade(true);
  if (plSt.tour) plToggleTour(false);
  if (!plSt.guideMach) return;
  const f = plSt.guideFlags;
  if (code === 'KeyW' || code === 'KeyS') f[0] = true;
  if (code === 'KeyA' || code === 'KeyD') f[1] = true;
  if (code === 'Space' || code === 'KeyR' || code === 'KeyF' || code === 'KeyV' || code === 'KeyQ' || code === 'KeyE') f[2] = true;
  plRenderGuide();
  if (f[0] && f[1] && f[2] && plSt.guideT < 28.5) plSt.guideT = 28.5;
}

function plStep(dt) {
  const curW = window.EM.render?.getStats?.()?.weather || 'sunny';
  if (plSt._lastW !== curW) { plSt._lastW = curW; plSyncDom(); }
  const mode = window.EM.core?.state?.mode || 'Sandbox', busy = !!window.EM.ui?.isBusy?.();
  if (mode === 'Operating') {
    const id = window.EM.selectedId || 'exc';
    if (!plSt.obOpen && !plSt.guideMach && !plSt.guideDone.has(id)) plStartGuide(id);
    if (plSt.guideMach) { plSt.guideT += dt; if (plSt.guideT >= 30) plSkipGuide(); else plRenderGuide(); }
    if (plSt.tour) plToggleTour(false);
  } else {
    if (plSt.obOpen && plSt.obStep === 3 && window.EM.machines.exc?.getState?.()?.ctrlMode === 'AI') plFinishOnboard(true);
    if (plSt.guideMach) { plSt.guideMach = null; plRenderGuide(); }
    if (!busy && mode === 'Sandbox') {
      if (!plSt.tour) { plSt.idleAcc += dt; if (plSt.idleAcc >= 60) plToggleTour(true); }
      else { plSt.tourT += dt; if (plSt.tourT >= 8) { plSt.tourT = 0; plSt.tourIdx = (plSt.tourIdx + 1) % PL_IDS.length; plUpdateTourCaption(); plSyncDom(); } }
    }
  }
}

function plTriggerWelcome(delayMs = 0) {
  if (plSt.greet) return false;
  plSt.greet = true;
  if (delayMs > 0) setTimeout(() => window.EM?.audio?.speak?.(PL_WELCOME_TEXT), delayMs);
  else window.EM?.audio?.speak?.(PL_WELCOME_TEXT);
  return true;
}

export function initPolishBindings() {
  if (typeof window !== 'undefined' && window.addEventListener && !plSt.keysBound) {
    plSt.keysBound = true;
    window.addEventListener('keydown', (e) => {
      if (window.EM?.startScreen?.isOpen?.()) return;
      if (e.code === 'KeyH') { e.preventDefault(); plToggleHelp(); return; }
      plOnKey(e.code);
    });
    window.addEventListener('pointerdown', (e) => {
      if (window.EM?.startScreen?.isOpen?.()) return;
      plSt.idleAcc = 0;
      if (plSt.victoryActive && plSt.victoryT > 0.6) plStopVictoryParade(true);
      if (plSt.tour && e.target?.id !== 'pl-tour') plToggleTour(false);
      plTriggerWelcome(500);
    });
    window.EM?.core?.on?.('mode', (m) => {
      if (!plSt.obOpen) return;
      if (plSt.obStep === 0 && m === 'Operating') { plSt.obStep = 1; plRenderOnboard(); plSyncDom(); }
      else if (plSt.obStep === 3 && (m === 'Sandbox' || m === 'AI')) plFinishOnboard(true);
    });
    window.EM?.core?.on?.('player:process', (ev) => {
      const g = Math.max(0, Number(ev?.work) || 0);
      if (g > 0) plOnKey('ProcessGain');
    });
    window.EM?.core?.on?.('phase:done', () => {
      const g = window.EM?.score?.getGrade?.() || {};
      window.EM?.audio?.speak?.(`阶段完成，质量 ${Math.round(g.quality || 0)} 分，效率 ${Math.round(g.efficiency || 0)} 分，安全 ${Math.round(g.safety || 0)} 分。`);
    });
    window.EM?.core?.on?.('achievement:unlock', () => { if (plSt.achOpen) plRenderAch(); });
  }
}

export const polishApi = {
  step: plStep,
  toggleTour: plToggleTour,
  setA11y: plSetA11y,
  cycleSpeed: plCycleSpeed,
  skipGuide: plSkipGuide,
  applyTourCamera: plApplyTourCamera,
  startVictoryParade: plStartVictoryParade,
  stopVictoryParade: plStopVictoryParade,
  applyVictoryCamera: plApplyVictoryCamera,
  toggleHelp: plToggleHelp,
  toggleVol: plToggleVol,
  toggleSave: plToggleSave,
  toggleAch: plToggleAch,
  closePops: () => plClosePopPanels(),
  startOnboard: plStartOnboard,
  skipOnboard: () => plFinishOnboard(false),
  triggerWelcome: () => plTriggerWelcome(0),
  getStats: plGetStats
};
