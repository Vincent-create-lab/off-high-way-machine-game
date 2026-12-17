import posterUrl from '../assets/start-poster.jpg';
import { getAgeMode, setAgeMode, onAgeModeChange } from '../registries/eduRegistry.js';

const MANUAL_TABS = [
  ['goal', '玩法目标'],
  ['controls', '键鼠操作'],
  ['machines', '机型与触控'],
  ['safety', '安全与快捷键']
];

const MANUAL_CONTENT = {
  goal: [
    {
      title: 'P0–P7 全流程建造',
      body: '依次推进场地清理、基坑开挖、桩基成孔、基础地坪、钢结构吊装、围护屋面、场坪道路与开业验收，完整建成鲜达超市。'
    },
    {
      title: 'AI 协同 · 1.5× 接管加成',
      body: '8 大机械默认 AI 自动施工；按 <kbd>1</kbd>–<kbd>8</kbd> 或双击机械随时接管驾驶，亲自施工工量享 <strong>1.5×</strong> 加成，按 <kbd>Esc</kbd> 交回托管。'
    },
    {
      title: '双龄科普 · 24 张知识卡',
      body: '可随时切换 <strong>👶 萌娃启蒙</strong> 与 <strong>🎓 进阶原理</strong>；每台机械均配 3 张图文知识卡、互动实验（Labs）与语音讲解。'
    },
    {
      title: '3D 零件解剖与驾驶舱',
      body: '按 <kbd>I</kbd> 展开 3D 机械炸裂解剖观察核心总成；接管后按 <kbd>C</kbd> 切入第一人称驾驶舱，近距离体验真机作业视角。'
    }
  ],
  controls: [
    {
      title: '选机、菜单与接管',
      body: '<kbd>1</kbd>–<kbd>8</kbd> 切换并接管机械 · 单击机械或地面呼出快捷菜单 · 双击机械立即上机 · <kbd>Esc</kbd> 退出驾驶交回 AI。'
    },
    {
      title: '基础行驶与主作业',
      body: '<kbd>W</kbd>/<kbd>S</kbd> 前进与倒车 · <kbd>A</kbd>/<kbd>D</kbd> 转向或回转 · 按住 <kbd>Shift</kbd> 精细微调 · <kbd>Space</kbd> 执行当前机械主作业。'
    },
    {
      title: '臂杆与钻掘精细控制',
      body: '挖掘机 <kbd>↑</kbd><kbd>↓</kbd> 臂距、<kbd>←</kbd><kbd>→</kbd> 高度、<kbd>Space</kbd> 挖卸；旋挖钻机 <kbd>E</kbd><kbd>Q</kbd> 转速、<kbd>R</kbd> 提钻、<kbd>F</kbd> 护筒。'
    },
    {
      title: '镜头浏览与缩放',
      body: '鼠标左键拖拽旋转视角 · <kbd>Shift</kbd>+拖拽平移沙盘 · 滚轮或双指缩放 · 按 <kbd>Home</kbd> 立即归位默认俯瞰视角。'
    }
  ],
  machines: [
    {
      title: '土方与桩吊主力 (1/2/3/6)',
      body: '<kbd>1</kbd> 挖掘机（<kbd>↑↓←→</kbd>+<kbd>Space</kbd>）· <kbd>2</kbd> 装载机（<kbd>R/F</kbd> 动臂 <kbd>T/G</kbd> 铲斗）· <kbd>3</kbd> 旋挖钻机（<kbd>E/Q/R/F</kbd>）· <kbd>6</kbd> 起重机（<kbd>X</kbd> 支腿 <kbd>R/F</kbd> 伸臂 <kbd>Q/E</kbd> 卷扬）。'
    },
    {
      title: '清运、碾压与商砼 (4/5/7/8)',
      body: '<kbd>4</kbd> 垃圾车（<kbd>F</kbd> 后斗 <kbd>Space</kbd> 压实/倾卸）· <kbd>5</kbd> 压路机（<kbd>V</kbd> 振动开关）· <kbd>7</kbd> 搅拌车（<kbd>F</kbd> 溜槽 <kbd>R</kbd> 快转 <kbd>Space</kbd> 浇筑）· <kbd>8</kbd> 运沙车（<kbd>R/F</kbd> 举斗 <kbd>Space</kbd> 卸沙）。'
    },
    {
      title: '手机与平板触控摇杆',
      body: '左下虚拟摇杆控制行进转向，右下圆形按键会根据当前所选机械自动切换为专属液压臂、振动、支腿与作业动作键。'
    },
    {
      title: '移动端右侧快捷栏',
      body: '支持一键切换沙盘/驾驶状态、工地总览与主力机聚焦、打开图鉴解剖抽屉，以及快速切换手指平移/旋转手势模式。'
    }
  ],
  safety: [
    {
      title: '三轴施工评价体系',
      body: '竣工按 <strong>工期效率</strong>、<strong>施工安全</strong>、<strong>知识收集</strong> 综合评定 1–5 星等级，达成 P7 验收还将触发全机队分列检阅。'
    },
    {
      title: '工地安全红线提示',
      body: '履带重机禁止驶出工地；吊车必须先撑稳支腿并防力矩过载；压路机避开过压开裂，转运途中礼让行人、路灯与道闸。'
    },
    {
      title: '场景与设施快捷键',
      body: '<kbd>I</kbd> 3D 解剖 · <kbd>C</kbd> 驾驶舱 · <kbd>N</kbd> 晴/尘/雨天气 · <kbd>U</kbd> 安全鸣笛 · <kbd>L</kbd> 塔吊灯 · <kbd>G</kbd> 工地道闸 · <kbd>K</kbd> 洗车槽。'
    },
    {
      title: '音效、字幕与帮助面板',
      body: '<kbd>M</kbd> 静音开关 · <kbd>B</kbd> 背景音乐 · <kbd>Y</kbd> 语音讲解 · <kbd>R</kbd> 施工节奏音 · <kbd>H</kbd> 随时展开操作指南与重看新手引导。'
    }
  ]
};

const st = {
  open: false,
  tab: 'goal',
  manualCollapsed: false,
  el: null,
  leaveTm: 0,
  keyBound: false,
  ageUnsub: null
};

function getSavedProgress() {
  const win = typeof window !== 'undefined' ? window : null;
  const phaseInfo = win?.EM?.ai?.getPhase?.();
  const phaseIdx = Math.max(0, Number(phaseInfo?.idx) || 0);
  const scoreInfo = win?.EM?.score?.score?.();
  const work = Math.max(0, Number(scoreInfo?.work) || 0);
  const pct = Math.max(0, Math.min(100, Math.floor(Number(scoreInfo?.pct) || 0)));
  const phases = win?.EM?.core?.state?.data?.phases || [];
  const p = phases[phaseIdx] || {};
  return {
    phaseIdx,
    work,
    pct,
    phaseId: p.id || `P${phaseIdx}`,
    phaseName: p.nameZh || '',
    hasProgress: phaseIdx > 0 || work > 0
  };
}

function syncAgeButtons() {
  if (!st.el) return;
  const mode = getAgeMode();
  const kidBtn = st.el.querySelector('#btn-start-age-kid');
  const proBtn = st.el.querySelector('#btn-start-age-pro');
  if (kidBtn) {
    const isKid = mode === 'kid';
    kidBtn.classList.toggle('is-on', isKid);
    kidBtn.setAttribute('aria-pressed', isKid ? 'true' : 'false');
  }
  if (proBtn) {
    const isPro = mode === 'pro';
    proBtn.classList.toggle('is-on', isPro);
    proBtn.setAttribute('aria-pressed', isPro ? 'true' : 'false');
  }
}

function syncMeta() {
  syncAgeButtons();
  if (!st.el) return;
  const prog = getSavedProgress();
  const saveEl = st.el.querySelector('#hud-start-save');
  const newBtn = st.el.querySelector('#btn-start-new');
  const enterMain = st.el.querySelector('#hud-start-enter-main');
  if (saveEl) {
    saveEl.textContent = prog.hasProgress
      ? `已存档：${prog.phaseId}${prog.phaseName ? ` ${prog.phaseName}` : ''} · ${prog.pct}%`
      : '新工地就绪 · P0 场地清理';
    saveEl.classList.toggle('is-saved', prog.hasProgress);
  }
  if (newBtn) {
    newBtn.style.display = prog.hasProgress ? 'inline-flex' : 'none';
  }
  if (enterMain) {
    enterMain.textContent = prog.hasProgress ? '继续建造 · 进入工地' : '启动工地 · 进入游戏';
  }
}

function renderManual() {
  if (!st.el) return;
  const body = st.el.querySelector('#hud-start-manual-body');
  const items = MANUAL_CONTENT[st.tab] || MANUAL_CONTENT.goal;
  const tabBtns = st.el.querySelectorAll('.start-tab-btn');
  for (const btn of tabBtns) {
    const active = btn.dataset.tab === st.tab;
    btn.classList.toggle('is-on', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  }
  if (body) {
    body.innerHTML = `<div class="start-manual-grid">${items.map((item) => (
      `<article class="start-manual-card"><h3>${item.title}</h3><p>${item.body}</p></article>`
    )).join('')}</div>`;
  }
}

function syncManualCollapse() {
  if (!st.el) return;
  const wrap = st.el.querySelector('#hud-start-manual');
  const toggleBtn = st.el.querySelector('#hud-start-manual-toggle');
  const body = st.el.querySelector('#hud-start-manual-body');
  if (wrap) wrap.classList.toggle('is-collapsed', st.manualCollapsed);
  if (body) body.hidden = st.manualCollapsed;
  if (toggleBtn) {
    toggleBtn.textContent = st.manualCollapsed ? '展开须知 ▼' : '收起 ▲';
    toggleBtn.setAttribute('aria-expanded', st.manualCollapsed ? 'false' : 'true');
  }
}

function onStartKeyDown(e) {
  if (!st.open) return;
  if (e.code !== 'Enter' && e.key !== 'Enter') return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing) return;
  const interactive = e.target?.closest?.('button, [role="tab"], a, input, select, textarea');
  if (interactive && interactive.id !== 'btn-start-enter') return;
  e.preventDefault();
  e.stopPropagation();
  enter();
}

function bindEventsOnce() {
  if (typeof window !== 'undefined' && window.addEventListener && !st.keyBound) {
    st.keyBound = true;
    window.addEventListener('keydown', onStartKeyDown, true);
  }
  if (!st.ageUnsub) {
    st.ageUnsub = onAgeModeChange(() => {
      if (st.el) syncAgeButtons();
    });
  }
}

function ensureDom() {
  if (typeof document === 'undefined' || !document.body) return null;
  if (st.el && document.body.contains(st.el)) return st.el;

  const root = document.createElement('section');
  root.id = 'hud-start';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'hud-start-title');
  root.setAttribute('aria-hidden', 'true');
  root.style.display = 'none';

  const tabHtml = MANUAL_TABS.map(([key, label]) => (
    `<button id="btn-start-tab-${key}" class="hud-btn start-tab-btn" type="button" role="tab" data-tab="${key}" aria-selected="${key === st.tab ? 'true' : 'false'}">${label}</button>`
  )).join('');

  root.innerHTML = [
    `<img id="hud-start-poster" src="${posterUrl}" alt="工程机械：超市建造 游戏海报" decoding="async">`,
    '<div class="start-vignette" aria-hidden="true"></div>',
    '<div class="hazard start-hazard-top" aria-hidden="true"></div>',
    '<div class="start-shell">',
    '  <header class="start-hero">',
    '    <div class="start-eyebrow">3D 交互式工程科普沙盘 · P0–P7 全流程 · 8大机械协同</div>',
    '    <h1 id="hud-start-title" class="start-title">工程机械：超市建造</h1>',
    '    <p class="start-sub">从场地清理到鲜达超市开业 · 亲手接管驾驶 · 3D 零件解剖 · 24张双龄科普卡</p>',
    '  </header>',
    '  <div class="start-spacer" aria-hidden="true"></div>',
    '  <div class="start-dock">',
    '    <div class="start-meta-row">',
    '      <div class="start-age-group" role="group" aria-label="科普模式切换">',
    '        <button id="btn-start-age-kid" class="hud-btn start-age-btn" type="button">👶 萌娃启蒙</button>',
    '        <button id="btn-start-age-pro" class="hud-btn start-age-btn" type="button">🎓 进阶原理</button>',
    '      </div>',
    '      <div class="start-save-group">',
    '        <span id="hud-start-save" class="start-save-pill">新工地就绪 · P0 场地清理</span>',
    '        <button id="btn-start-new" class="hud-btn start-new-btn" type="button">从 P0 新开</button>',
    '      </div>',
    '    </div>',
    '    <button id="btn-start-enter" type="button">',
    '      <span class="start-enter-cap is-left" aria-hidden="true"></span>',
    '      <span class="start-enter-core">',
    '        <span id="hud-start-enter-main" class="start-enter-main">启动工地 · 进入游戏</span>',
    '        <span class="start-enter-sub">点击或按 Enter 开启 3D 施工沙盘</span>',
    '      </span>',
    '      <span class="start-enter-cap is-right" aria-hidden="true"></span>',
    '      <span class="start-enter-sheen" aria-hidden="true"></span>',
    '    </button>',
    '    <section id="hud-start-manual" class="hud-panel start-manual" aria-label="游戏须知">',
    '      <div class="start-manual-head">',
    '        <div class="start-manual-title">📋 游戏须知 · 工地操作说明书</div>',
    `        <div class="start-manual-tabs" role="tablist" aria-label="须知分类">${tabHtml}</div>`,
    '        <button id="hud-start-manual-toggle" class="hud-btn start-manual-toggle" type="button" aria-expanded="true">收起 ▲</button>',
    '      </div>',
    '      <div id="hud-start-manual-body" class="start-manual-body" role="tabpanel"></div>',
    '    </section>',
    '  </div>',
    '  <footer class="start-footer">',
    '    <span id="hud-start-copy">Copyright © 2026 Vincent-create-lab · All Rights Reserved · 工程机械：超市建造</span>',
    '  </footer>',
    '</div>',
    '<div class="hazard start-hazard-bot" aria-hidden="true"></div>'
  ].join('\n');

  document.body.appendChild(root);
  st.el = root;

  root.querySelector('#btn-start-age-kid').onclick = () => {
    window.EM?.audio?.playClick?.();
    setAgeMode('kid');
    syncAgeButtons();
    window.EM?.ui?.syncUi?.(true);
  };
  root.querySelector('#btn-start-age-pro').onclick = () => {
    window.EM?.audio?.playClick?.();
    setAgeMode('pro');
    syncAgeButtons();
    window.EM?.ui?.syncUi?.(true);
  };
  root.querySelector('#btn-start-new').onclick = () => {
    window.EM?.audio?.playClick?.();
    window.EM?.score?.resetAll?.();
    window.EM?.ai?.setPhase?.(0);
    window.EM?.ai?.snapStandbyToGarage?.();
    syncMeta();
    enter();
  };
  root.querySelector('#btn-start-enter').onclick = () => enter();
  root.querySelector('#hud-start-manual-toggle').onclick = () => {
    window.EM?.audio?.playClick?.();
    toggleManual();
  };
  for (const btn of root.querySelectorAll('.start-tab-btn')) {
    btn.onclick = () => {
      window.EM?.audio?.playClick?.();
      setManualTab(btn.dataset.tab);
    };
  }

  return root;
}

export function setManualTab(tabKey) {
  if (!MANUAL_CONTENT[tabKey]) return st.tab;
  st.tab = tabKey;
  renderManual();
  return st.tab;
}

export function toggleManual(force) {
  st.manualCollapsed = force === undefined ? !st.manualCollapsed : !!force;
  syncManualCollapse();
  return st.manualCollapsed;
}

export function open() {
  if (typeof clearTimeout === 'function') clearTimeout(st.leaveTm);
  const el = ensureDom();
  st.open = true;
  st.manualCollapsed = typeof window !== 'undefined' && window.innerHeight <= 480;

  if (el) {
    el.classList.remove('is-leaving');
    el.style.display = 'flex';
    el.setAttribute('aria-hidden', 'false');
  }
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.add('is-start-screen');
  }
  if (typeof window !== 'undefined' && window.EM?.core?.state) {
    window.EM.core.state.paused = true;
  }

  bindEventsOnce();
  syncMeta();
  renderManual();
  syncManualCollapse();
  return true;
}

export function enter({ silent = false } = {}) {
  if (!st.open) return false;
  st.open = false;
  if (typeof clearTimeout === 'function') clearTimeout(st.leaveTm);

  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.remove('is-start-screen');
  }
  if (typeof window !== 'undefined') {
    if (window.EM?.core?.state) {
      window.EM.core.state.paused = false;
    }
    window.EM?.ui?.syncUi?.(true);
    window.EM?.mobile?.sync?.(true);
    if (!silent) {
      window.EM?.audio?.init?.();
      window.EM?.audio?.playSfx?.('fanfare');
      window.EM?.polish?.triggerWelcome?.();
    }
  }

  if (st.el) {
    st.el.setAttribute('aria-hidden', 'true');
    if (silent) {
      st.el.classList.remove('is-leaving');
      st.el.style.display = 'none';
    } else {
      st.el.classList.add('is-leaving');
      st.leaveTm = setTimeout(() => {
        if (!st.open && st.el) {
          st.el.style.display = 'none';
          st.el.classList.remove('is-leaving');
        }
      }, 360);
    }
  }
  return true;
}

export function isOpen() {
  return st.open;
}

export function getState() {
  return {
    open: st.open,
    tab: st.tab,
    manualCollapsed: st.manualCollapsed,
    ageMode: getAgeMode()
  };
}

export function init() {
  try {
    if (typeof location !== 'undefined' && location.search) {
      const q = new URLSearchParams(location.search);
      if (q.get('autostart') === '1' || q.get('skipStart') === '1') {
        return false;
      }
    }
  } catch (_) {}
  return open({ initial: true });
}

export const startScreenApi = {
  init,
  open,
  enter,
  isOpen,
  setManualTab,
  toggleManual,
  getState
};
