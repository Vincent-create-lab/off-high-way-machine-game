import { getMachine } from '../registries/machineRegistry.js';

const JOY_RADIUS = 42;
const JOY_DEADZONE = 0.22;
const TOUCH_PAD_KEY = 'em_touch_pad_v21';
const DEFAULT_ACTIONS = [{ id: 'work', label: '作业', icon: '⚙', key: 'Space', mode: 'hold', primary: true, vibrate: 18 }];

export function computeJoystickKeys(nx, ny, deadzone = JOY_DEADZONE) {
  const x = Math.max(-1, Math.min(1, Number(nx) || 0));
  const y = Math.max(-1, Math.min(1, Number(ny) || 0));
  return {
    KeyW: y < -deadzone,
    KeyS: y > deadzone,
    KeyA: x < -deadzone,
    KeyD: x > deadzone
  };
}

export function detectDeviceLayout(env = {}) {
  const w = env.width ?? (typeof window !== 'undefined' ? window.innerWidth : 1280) ?? 1280;
  const h = env.height ?? (typeof window !== 'undefined' ? window.innerHeight : 720) ?? 720;
  const qp = env.search ?? (typeof location !== 'undefined' ? location.search : '');
  const params = new URLSearchParams(qp || '');
  const qMob = params.get('mobile');
  const qTab = params.get('tablet');
  const coarse =
    env.coarsePointer !== undefined
      ? !!env.coarsePointer
      : (typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)')?.matches);
  const touchPts = env.maxTouchPoints ?? (typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0);
  const ua = env.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '') ?? '';
  const hasTouch = coarse || touchPts > 0 || /iPad|Android|Tablet|Mobile|iPhone|iPod/i.test(ua);

  const minDim = Math.min(w, h);
  const isTouchTablet = hasTouch && minDim >= 560 && w <= 1366;
  const mobileUi =
    qMob === '1'
      ? true
      : qMob === '0' || qTab === '1'
        ? false
        : minDim <= 540 || (!isTouchTablet && (w <= 900 || h <= 460));
  const tabletUi = !mobileUi && (qTab === '1' || isTouchTablet);
  const deviceClass = mobileUi ? 'phone' : (tabletUi ? 'tablet' : 'desktop');
  return {
    mobileUi,
    tabletUi,
    hasTouch,
    landscape: w > h,
    deviceClass
  };
}

export function createTouchControls({ getEM } = {}) {
  const st = {
    inited: false,
    mobileUi: false,
    tabletUi: false,
    deviceClass: 'desktop',
    landscape: true,
    operating: false,
    toolsOpen: false,
    touchOverride: null,
    touchPadOn: false,
    padEl: null,
    joyEl: null,
    knobEl: null,
    actsEl: null,
    quickEl: null,
    toolsBtn: null,
    builtMach: '',
    joyPtr: null,
    joyX: 0,
    joyY: 0,
    joyActive: false,
    actStates: new Map()
  };

  const em = () => getEM?.() || (typeof window !== 'undefined' ? window.EM : null);

  function loadTouchOverride() {
    if (st.touchOverride !== null) return st.touchOverride;
    try {
      if (typeof localStorage !== 'undefined') {
        const v = localStorage.getItem(TOUCH_PAD_KEY);
        if (v === '1') st.touchOverride = true;
        else if (v === '0') st.touchOverride = false;
      }
    } catch (_) {}
    return st.touchOverride;
  }

  function vibrate(ms) {
    try {
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.vibrate === 'function' &&
        navigator.userActivation?.hasBeenActive
      ) {
        navigator.vibrate(ms);
      }
    } catch (_) {}
  }

  function detectViewport() {
    if (typeof window === 'undefined') return;
    const info = detectDeviceLayout();
    st.mobileUi = info.mobileUi;
    st.tabletUi = info.tabletUi;
    st.deviceClass = info.deviceClass;
    st.landscape = info.landscape;
    const ov = loadTouchOverride();
    st.touchPadOn = ov !== null ? ov : (info.mobileUi || info.tabletUi);
  }

  function applyJoyVector(nx, ny) {
    const mag = Math.hypot(nx, ny);
    const cx = mag > 1 ? nx / mag : nx;
    const cy = mag > 1 ? ny / mag : ny;
    const wasActive = st.joyActive;
    st.joyX = +cx.toFixed(3);
    st.joyY = +cy.toFixed(3);
    const kv = computeJoystickKeys(cx, cy, JOY_DEADZONE);
    st.joyActive = kv.KeyW || kv.KeyS || kv.KeyA || kv.KeyD;
    if (!wasActive && st.joyActive) vibrate(10);
    if (st.knobEl) {
      st.knobEl.style.transform = `translate(${(cx * JOY_RADIUS).toFixed(1)}px, ${(cy * JOY_RADIUS).toFixed(1)}px)`;
    }
    st.joyEl?.classList.toggle('is-active', st.joyActive);
    em()?.input?.setVirtualKeys?.(kv);
  }

  function releaseAllActionButtons() {
    const inp = em()?.input;
    for (const [el, info] of st.actStates.entries()) {
      el.classList.remove('is-pressed');
      if (info.tapTimer) {
        clearTimeout(info.tapTimer);
        info.tapTimer = 0;
      }
      if (info.heldKey) {
        inp?.setVirtualKey?.(info.heldKey, false);
        info.heldKey = '';
      }
      info.ptrId = null;
    }
  }

  function resetControls() {
    st.joyPtr = null;
    st.joyActive = false;
    st.joyX = 0;
    st.joyY = 0;
    if (st.knobEl) st.knobEl.style.transform = 'translate(0px, 0px)';
    st.joyEl?.classList.remove('is-active');
    releaseAllActionButtons();
    em()?.input?.clearVirtualKeys?.();
  }

  function bindJoystick() {
    if (!st.joyEl) return;
    const updateFromPointer = (e) => {
      const r = st.joyEl.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.5;
      applyJoyVector((e.clientX - cx) / JOY_RADIUS, (e.clientY - cy) / JOY_RADIUS);
    };
    const endStick = (e) => {
      if (st.joyPtr !== null && e.pointerId !== st.joyPtr) return;
      st.joyPtr = null;
      applyJoyVector(0, 0);
    };
    st.joyEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      st.joyPtr = e.pointerId;
      try { st.joyEl.setPointerCapture(e.pointerId); } catch (_) {}
      updateFromPointer(e);
    });
    st.joyEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== st.joyPtr) return;
      e.preventDefault();
      updateFromPointer(e);
    });
    st.joyEl.addEventListener('pointerup', endStick);
    st.joyEl.addEventListener('pointercancel', endStick);
    st.joyEl.addEventListener('lostpointercapture', endStick);
  }

  function formatBtnHtml(act, alt) {
    const lbl = alt && act.altLabel ? act.altLabel : act.label;
    return `<span class="mob-act-ico">${act.icon || ''}</span><span class="mob-act-lbl">${lbl}</span>`;
  }

  function rebuildActions(machineId) {
    if (!st.actsEl) return;
    releaseAllActionButtons();
    st.actStates.clear();
    st.actsEl.innerHTML = '';
    const plugin = getMachine(machineId);
    const schema = plugin?.controlSchema?.length ? plugin.controlSchema : DEFAULT_ACTIONS;
    st.builtMach = machineId || '';
    st.actsEl.dataset.count = String(schema.length);
    for (const act of schema) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `hud-mob-act-${act.id}`;
      btn.className = `hud-btn mob-act-btn${act.primary ? ' is-primary' : ''}`;
      btn.setAttribute('aria-label', act.label);
      btn.innerHTML = formatBtnHtml(act, false);
      const info = { act, alt: false, ptrId: null, heldKey: '', tapTimer: 0 };
      st.actStates.set(btn, info);

      const releaseBtn = (e) => {
        if (info.ptrId !== null && e && e.pointerId !== info.ptrId) return;
        info.ptrId = null;
        btn.classList.remove('is-pressed');
        if (info.heldKey) {
          em()?.input?.setVirtualKey?.(info.heldKey, false);
          info.heldKey = '';
          if (act.mode === 'cycle-hold' && act.altKey) {
            info.alt = !info.alt;
            btn.innerHTML = formatBtnHtml(act, info.alt);
          }
        }
      };

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        vibrate(act.vibrate || 12);
        if (act.action === 'horn') {
          btn.classList.add('is-pressed');
          em()?.audio?.playSfx?.('horn');
          em()?.toast?.('嘀嘀！安全警示鸣笛');
          return;
        }
        if (act.action === 'camReset') {
          btn.classList.add('is-pressed');
          em()?.cameraCtrl?.reset?.();
          em()?.toast?.('视角已归位');
          return;
        }
        const key = act.mode === 'cycle-hold' && info.alt && act.altKey ? act.altKey : act.key;
        if (!key) return;
        info.ptrId = e.pointerId;
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
        btn.classList.add('is-pressed');
        if (act.mode === 'tap') {
          em()?.input?.setVirtualKey?.(key, true);
          info.heldKey = key;
          clearTimeout(info.tapTimer);
          info.tapTimer = setTimeout(() => {
            em()?.input?.setVirtualKey?.(key, false);
            if (info.heldKey === key) info.heldKey = '';
            btn.classList.remove('is-pressed');
          }, 120);
        } else {
          info.heldKey = key;
          em()?.input?.setVirtualKey?.(key, true);
        }
      });
      btn.addEventListener('pointerup', releaseBtn);
      btn.addEventListener('pointercancel', releaseBtn);
      btn.addEventListener('lostpointercapture', releaseBtn);
      st.actsEl.appendChild(btn);
    }
  }

  function ensureDom() {
    if (typeof document === 'undefined' || !document.body) return;
    const topGrp = document.querySelector('#hud-top .hud-group');
    if (topGrp && !document.getElementById('hud-mob-tools-btn')) {
      const tb = document.createElement('button');
      tb.id = 'hud-mob-tools-btn';
      tb.type = 'button';
      tb.className = 'hud-btn';
      tb.setAttribute('aria-label', '工具栏');
      tb.textContent = '⚙';
      tb.onclick = (e) => {
        e.stopPropagation();
        st.toolsOpen = !st.toolsOpen;
        document.body.classList.toggle('is-tools-open', st.toolsOpen);
        tb.classList.toggle('is-on', st.toolsOpen);
      };
      topGrp.appendChild(tb);
      st.toolsBtn = tb;
    }
    if (!document.getElementById('hud-mob-pad')) {
      const pad = document.createElement('div');
      pad.id = 'hud-mob-pad';
      pad.innerHTML =
        '<div id="hud-mob-joy" aria-label="虚拟方向摇杆"><div class="mob-joy-cross"></div><div id="hud-mob-knob"></div></div>' +
        '<div id="hud-mob-acts" aria-label="机械动作键"></div>';
      document.body.appendChild(pad);
      st.padEl = pad;
      st.joyEl = pad.querySelector('#hud-mob-joy');
      st.knobEl = pad.querySelector('#hud-mob-knob');
      st.actsEl = pad.querySelector('#hud-mob-acts');
      bindJoystick();
    }
    if (!document.getElementById('hud-mob-quick')) {
      const q = document.createElement('div');
      q.id = 'hud-mob-quick';
      q.setAttribute('aria-label', '快捷视角操作');
      const items = [
        { id: 'mode', label: '平移', icon: '✋', fn: () => {
          const cur = em()?.cameraCtrl?.getDragMode?.() || 'pan';
          em()?.cameraCtrl?.setDragMode?.(cur === 'pan' ? 'orbit' : 'pan');
          const nxt = em()?.cameraCtrl?.getDragMode?.();
          em()?.toast?.(nxt === 'pan' ? '单指拖动：移动图面' : '单指拖动：旋转视角');
        }},
        { id: 'zoom_in', label: '放大', icon: '＋', fn: () => em()?.cameraCtrl?.zoom?.(0.8) },
        { id: 'zoom_out', label: '缩小', icon: '－', fn: () => em()?.cameraCtrl?.zoom?.(1.25) },
        { id: 'overview', label: '全览', icon: '🗺', fn: () => { em()?.cameraCtrl?.reset?.(); em()?.toast?.('已回到工地全览'); } },
        { id: 'lead', label: '主力', icon: '★', fn: () => {
          const lead = em()?.score?.phaseCfg?.()?.lead || 'exc';
          em()?.cameraCtrl?.focusMachine?.(lead, 34);
          em()?.toast?.('已定位当前阶段主力机');
        }}
      ];
      for (const it of items) {
        const b = document.createElement('button');
        b.type = 'button';
        b.id = `mob-q-${it.id}`;
        b.className = 'hud-btn mob-q-btn';
        b.dataset.qid = it.id;
        b.innerHTML = `<span>${it.icon}</span><span class="mob-q-lbl">${it.label}</span>`;
        b.addEventListener('pointerdown', (e) => e.stopPropagation());
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          vibrate(10);
          em()?.audio?.playClick?.();
          it.fn();
          sync(false);
        });
        q.appendChild(b);
      }
      document.body.appendChild(q);
      st.quickEl = q;
    }
  }

  function sync(force) {
    detectViewport();
    const curEm = em();
    const wasOp = st.operating;
    st.operating = curEm?.core?.state?.mode === 'Operating';
    if (st.operating && !wasOp && st.toolsOpen) {
      st.toolsOpen = false;
    }
    if (typeof document === 'undefined' || !document.body) return;
    ensureDom();
    const cl = document.body.classList;
    cl.toggle('is-mobile-ui', st.mobileUi);
    cl.toggle('is-tablet-ui', st.tabletUi);
    cl.toggle('has-touch-pad', st.touchPadOn);
    cl.toggle('is-landscape', st.landscape);
    cl.toggle('is-portrait', !st.landscape);
    cl.toggle('is-operating', st.operating);
    cl.toggle('is-tools-open', (st.mobileUi || st.tabletUi) && st.toolsOpen);
    if (st.toolsBtn) st.toolsBtn.classList.toggle('is-on', (st.mobileUi || st.tabletUi) && st.toolsOpen);

    const activeId = curEm?.activeCtrl || curEm?.selectedId || 'exc';
    if (force || st.builtMach !== activeId) {
      rebuildActions(activeId);
    }

    const busy = !!curEm?.ui?.isBusy?.() || !!curEm?.studio?.isOpen?.() || !!curEm?.inspect?.isCab?.();
    const showPad = st.touchPadOn && st.operating && !busy;
    if (st.padEl) {
      st.padEl.style.display = showPad ? 'flex' : 'none';
    }
    if (st.quickEl) {
      const showQuick = (st.mobileUi || st.tabletUi || st.touchPadOn) && !busy;
      st.quickEl.style.display = showQuick ? 'flex' : 'none';
      const dm = curEm?.cameraCtrl?.getDragMode?.() || 'pan';
      const modeBtn = st.quickEl.querySelector('#mob-q-mode');
      if (modeBtn) {
        modeBtn.classList.toggle('is-on', dm === 'pan' && !st.operating);
        modeBtn.style.display = st.operating ? 'none' : 'flex';
        modeBtn.innerHTML = dm === 'pan' ? '<span>✋</span><span class="mob-q-lbl">平移</span>' : '<span>↻</span><span class="mob-q-lbl">旋转</span>';
      }
      const ovBtn = st.quickEl.querySelector('#mob-q-overview');
      const ldBtn = st.quickEl.querySelector('#mob-q-lead');
      if (ovBtn) ovBtn.style.display = st.operating ? 'none' : 'flex';
      if (ldBtn) ldBtn.style.display = st.operating ? 'none' : 'flex';
    }
    if (!showPad && (st.joyActive || st.joyPtr !== null)) {
      resetControls();
    }
  }

  function toggleTouchPad(force) {
    const next = force === undefined ? !st.touchPadOn : !!force;
    st.touchOverride = next;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(TOUCH_PAD_KEY, next ? '1' : '0');
    } catch (_) {}
    sync(true);
    return st.touchPadOn;
  }

  function init() {
    if (st.inited) {
      sync(true);
      return;
    }
    st.inited = true;
    ensureDom();
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => sync(false));
      window.addEventListener('orientationchange', () => {
        st.toolsOpen = false;
        resetControls();
        setTimeout(() => sync(true), 60);
      });
      window.addEventListener('blur', resetControls);
    }
    sync(true);
  }

  function getState() {
    return {
      mobileUi: st.mobileUi,
      tabletUi: st.tabletUi,
      deviceClass: st.deviceClass,
      touchPadOn: st.touchPadOn,
      orientation: st.landscape ? 'landscape' : 'portrait',
      operating: st.operating,
      padVisible: !!(st.padEl && st.padEl.style.display !== 'none'),
      activeMachine: st.builtMach,
      actionCount: st.actsEl?.children?.length || 0,
      toolsOpen: st.toolsOpen,
      joy: { x: st.joyX, y: st.joyY, active: st.joyActive }
    };
  }

  return {
    init,
    sync,
    rebuildActions,
    resetControls,
    toggleTouchPad,
    isTouchPadOn: () => st.touchPadOn,
    setJoyVector: applyJoyVector,
    getState
  };
}

export const touchControlsApi = createTouchControls();
