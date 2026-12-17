import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

function setupMockDom() {
  const noop = () => {};
  const storageMap = new Map();
  globalThis.localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k)
  };
  globalThis.location = { search: '', href: 'http://localhost/' };

  const elMap = new Map();

  const voidTags = new Set(['img', 'br', 'hr', 'input', 'meta', 'link', 'source']);

  function toCamel(str) {
    return str.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  }

  function matchesSimple(el, sel) {
    if (!el || el.nodeType !== 1) return false;
    let s = sel.trim();
    if (!s) return false;
    const tagMatch = s.match(/^[a-zA-Z0-9-]+/);
    if (tagMatch) {
      if (el.tagName.toLowerCase() !== tagMatch[0].toLowerCase()) return false;
      s = s.slice(tagMatch[0].length);
    }
    const parts = s.match(/(#[-\w]+|\.[-\w]+|\[[^\]]+\])/g) || [];
    if (parts.join('') !== s) return false;
    for (const part of parts) {
      if (part.startsWith('#')) {
        if (el.id !== part.slice(1)) return false;
      } else if (part.startsWith('.')) {
        if (!el.classList.contains(part.slice(1))) return false;
      } else if (part.startsWith('[')) {
        const inner = part.slice(1, -1);
        const eqIdx = inner.indexOf('=');
        if (eqIdx === -1) {
          if (!el.hasAttribute(inner.trim())) return false;
        } else {
          const k = inner.slice(0, eqIdx).trim();
          const v = inner.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
          if (el.getAttribute(k) !== v) return false;
        }
      }
    }
    return true;
  }

  function matchSelector(el, selector) {
    return selector.split(',').some((group) => {
      const tokens = group.trim().split(/\s+/).filter(Boolean);
      if (!tokens.length) return false;
      if (!matchesSimple(el, tokens[tokens.length - 1])) return false;
      let cur = el.parentNode;
      for (let i = tokens.length - 2; i >= 0; i--) {
        while (cur && !matchesSimple(cur, tokens[i])) cur = cur.parentNode;
        if (!cur) return false;
        cur = cur.parentNode;
      }
      return true;
    });
  }

  function walkDescendants(root, fn) {
    for (const c of root.children) {
      fn(c);
      walkDescendants(c, fn);
    }
  }

  function unregisterTree(node) {
    if (node.id && elMap.get(node.id) === node) elMap.delete(node.id);
    for (const c of node.children) unregisterTree(c);
  }

  function registerTree(node) {
    if (node.id) elMap.set(node.id, node);
    for (const c of node.children) registerTree(c);
  }

  function parseHtmlInto(parent, html) {
    for (const c of parent.children) unregisterTree(c);
    parent.children = [];
    parent._text = '';
    const stack = [parent];
    const tokenRe = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9-]+)\s*>|<([a-zA-Z0-9-]+)((?:\s+[^<>]*?)?)(\/?)\s*>|([^<]+)/g;
    let m;
    while ((m = tokenRe.exec(html)) !== null) {
      if (m[1]) {
        const closeTag = m[1].toUpperCase();
        while (stack.length > 1 && stack[stack.length - 1].tagName !== closeTag) {
          stack.pop();
        }
        if (stack.length > 1) stack.pop();
      } else if (m[2]) {
        const tag = m[2].toLowerCase();
        const attrStr = m[3] || '';
        const selfClose = !!m[4] || voidTags.has(tag);
        const child = mkEl(tag);
        const attrRe = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
        let am;
        while ((am = attrRe.exec(attrStr)) !== null) {
          const k = am[1];
          const v = am[2] ?? am[3] ?? am[4] ?? '';
          child.setAttribute(k, v);
        }
        stack[stack.length - 1].appendChild(child);
        if (!selfClose) stack.push(child);
      } else if (m[5]) {
        const cur = stack[stack.length - 1];
        cur._text = (cur._text || '') + m[5];
      }
    }
  }

  function mkEl(tag = 'div', id = '') {
    const classes = new Set();
    const attrs = new Map();
    const listeners = new Map();
    let rawHtml = '';

    const datasetProxy = new Proxy({}, {
      get(_, prop) {
        if (typeof prop !== 'string') return undefined;
        const kebab = prop.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
        return attrs.get('data-' + kebab);
      },
      set(_, prop, val) {
        if (typeof prop !== 'string') return true;
        const kebab = prop.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
        attrs.set('data-' + kebab, String(val));
        return true;
      }
    });

    const el = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      parentNode: null,
      style: {},
      dataset: datasetProxy,
      children: [],
      _text: '',
      onclick: null,
      classList: {
        add: (...names) => names.forEach((n) => n && classes.add(n)),
        remove: (...names) => names.forEach((n) => classes.delete(n)),
        toggle: (n, force) => {
          if (force === undefined) {
            if (classes.has(n)) { classes.delete(n); return false; }
            classes.add(n);
            return true;
          }
          if (force) classes.add(n);
          else classes.delete(n);
          return !!force;
        },
        contains: (n) => classes.has(n)
      },
      get id() {
        return attrs.get('id') || '';
      },
      set id(val) {
        const prev = attrs.get('id');
        if (prev && elMap.get(prev) === el) elMap.delete(prev);
        attrs.set('id', String(val));
        if (val) elMap.set(String(val), el);
      },
      get className() {
        return Array.from(classes).join(' ');
      },
      set className(val) {
        classes.clear();
        String(val || '').split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
      },
      setAttribute(k, v) {
        const key = String(k).toLowerCase();
        const val = String(v);
        if (key === 'id') {
          el.id = val;
          return;
        }
        if (key === 'class') {
          el.className = val;
          return;
        }
        attrs.set(key, val);
        if (key === 'src') el.src = val;
        if (key === 'alt') el.alt = val;
        if (key === 'type') el.type = val;
      },
      getAttribute(k) {
        const key = String(k).toLowerCase();
        if (key === 'id') return el.id || null;
        if (key === 'class') return el.className;
        return attrs.has(key) ? attrs.get(key) : null;
      },
      hasAttribute(k) {
        const key = String(k).toLowerCase();
        if (key === 'id') return !!el.id;
        if (key === 'class') return classes.size > 0;
        return attrs.has(key);
      },
      removeAttribute(k) {
        const key = String(k).toLowerCase();
        attrs.delete(key);
      },
      get innerHTML() {
        return rawHtml;
      },
      set innerHTML(val) {
        rawHtml = String(val ?? '');
        parseHtmlInto(el, rawHtml);
      },
      get textContent() {
        let out = el._text || '';
        for (const c of el.children) out += c.textContent;
        return out;
      },
      set textContent(val) {
        for (const c of el.children) unregisterTree(c);
        el.children = [];
        el._text = String(val ?? '');
        rawHtml = el._text;
      },
      appendChild(c) {
        c.parentNode = el;
        el.children.push(c);
        registerTree(c);
        return c;
      },
      insertBefore(c, ref) {
        c.parentNode = el;
        const idx = ref ? el.children.indexOf(ref) : -1;
        if (idx >= 0) el.children.splice(idx, 0, c);
        else el.children.unshift(c);
        registerTree(c);
        return c;
      },
      remove() {
        if (el.parentNode) {
          const i = el.parentNode.children.indexOf(el);
          if (i >= 0) el.parentNode.children.splice(i, 1);
          el.parentNode = null;
        }
        unregisterTree(el);
      },
      contains(target) {
        if (target === el) return true;
        return el.children.some((c) => c.contains(target));
      },
      querySelector(sel) {
        let found = null;
        walkDescendants(el, (node) => {
          if (!found && matchSelector(node, sel)) found = node;
        });
        return found;
      },
      querySelectorAll(sel) {
        const out = [];
        walkDescendants(el, (node) => {
          if (matchSelector(node, sel)) out.push(node);
        });
        return out;
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        listeners.get(type)?.delete(fn);
      },
      click() {
        const ev = { type: 'click', target: el, currentTarget: el, preventDefault: noop, stopPropagation: noop };
        if (typeof el.onclick === 'function') el.onclick(ev);
        for (const fn of listeners.get('click') || []) fn(ev);
      },
      getContext: () => ({})
    };

    if (id) el.id = id;
    return el;
  }

  const head = mkEl('head');
  const body = mkEl('body');
  const docListeners = new Map();

  globalThis.document = {
    hidden: false,
    head,
    body,
    documentElement: { style: { setProperty: noop } },
    createElement: (tag) => mkEl(tag),
    getElementById: (id) => elMap.get(id) || null,
    querySelector: (sel) => body.querySelector(sel) || head.querySelector(sel),
    querySelectorAll: (sel) => [...body.querySelectorAll(sel), ...head.querySelectorAll(sel)],
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      docListeners.get(type)?.delete(fn);
    }
  };

  globalThis.window = globalThis.window || globalThis;
  globalThis.window.innerWidth = 1280;
  globalThis.window.innerHeight = 720;
  globalThis.window.devicePixelRatio = 1;
  globalThis.window.addEventListener = noop;
  globalThis.window.removeEventListener = noop;
  globalThis.window.EM = { machines: {} };
  return { elMap, storageMap };
}

setupMockDom();

const { getAgeMode, setAgeMode } = await import('../src/registries/eduRegistry.js');
const { uiApi } = await import('../src/ui/hud.js');
const { startScreenApi } = await import('../src/ui/startScreen.js');

describe('v2.6 Start Screen & Game Manual (游戏须知)', () => {
  beforeEach(() => {
    const EM = globalThis.window.EM;
    EM.core = {
      state: {
        paused: false,
        mode: 'Sandbox',
        data: { phases: [{ name: 'P0 清理场地' }, { name: 'P1 场平土方' }] }
      }
    };
    EM.ui = uiApi;
    EM.mobile = { sync: () => {} };
    EM.audio = { init: () => {}, playSfx: () => {}, speak: () => {} };
    EM.polish = { triggerWelcome: () => {} };
    EM.ai = { getPhase: () => ({ idx: 0 }), setPhase: () => {}, snapStandbyToGarage: () => {} };
    EM.score = {
      isDone: () => false,
      phaseCfg: () => ({ id: 'P0', nameZh: '清理场地', targetWork: 100 }),
      score: () => ({ work: 0, pct: 0, elapsedMin: 0, cardsFound: 0, targetWork: 100, elapsed: 0 }),
      cardMul: () => 1,
      challenge: () => false,
      resetAll: () => {}
    };
    EM.startScreen = startScreenApi;
    globalThis.location.search = '';
    globalThis.window.innerHeight = 720;
    setAgeMode('kid');
  });

  it('1. src/assets/start-poster.jpg exists and has non-zero size', () => {
    const posterPath = path.resolve(process.cwd(), 'src/assets/start-poster.jpg');
    expect(fs.existsSync(posterPath)).toBe(true);
    const stat = fs.statSync(posterPath);
    expect(stat.size).toBeGreaterThan(1024);
  });

  it('2. init() opens #hud-start, sets body.is-start-screen, pauses simulation, marks uiApi.isBusy(), & renders poster/buttons/manual/copyright', () => {
    startScreenApi.init();

    expect(startScreenApi.isOpen()).toBe(true);
    expect(document.body.classList.contains('is-start-screen')).toBe(true);
    expect(globalThis.window.EM.core.state.paused).toBe(true);
    expect(uiApi.isBusy()).toBe(true);

    const root = document.getElementById('hud-start');
    const poster = document.getElementById('hud-start-poster');
    const enterBtn = document.getElementById('btn-start-enter');
    const manual = document.getElementById('hud-start-manual');
    const copy = document.getElementById('hud-start-copy');

    expect(root).toBeTruthy();
    expect(poster).toBeTruthy();
    expect(String(poster.getAttribute('src') || poster.src || '').length).toBeGreaterThan(0);
    expect(enterBtn).toBeTruthy();
    expect(manual).toBeTruthy();
    expect(copy).toBeTruthy();
    expect(copy.textContent).toContain('Vincent-create-lab');

    // Manual should be placed below #btn-start-enter in DOM order
    const html = root.innerHTML;
    expect(html.indexOf('btn-start-enter')).toBeGreaterThan(-1);
    expect(html.indexOf('hud-start-manual')).toBeGreaterThan(html.indexOf('btn-start-enter'));
  });

  it('3. setManualTab() and toggleManual() update state and DOM content cleanly', () => {
    startScreenApi.open();
    const manualBody = document.getElementById('hud-start-manual-body');
    const manualRoot = document.getElementById('hud-start-manual');
    const toggleBtn = document.getElementById('hud-start-manual-toggle');
    expect(manualBody).toBeTruthy();
    expect(manualRoot).toBeTruthy();
    expect(toggleBtn).toBeTruthy();

    const contents = new Map();
    for (const tab of ['controls', 'machines', 'safety', 'goal']) {
      startScreenApi.setManualTab(tab);
      expect(startScreenApi.getState().tab).toBe(tab);
      const txt = manualBody.textContent.trim();
      expect(txt.length).toBeGreaterThan(10);
      contents.set(tab, txt);
    }
    expect(new Set(contents.values()).size).toBe(4);

    const collapsed0 = startScreenApi.getState().manualCollapsed;
    startScreenApi.toggleManual();
    const collapsed1 = startScreenApi.getState().manualCollapsed;
    expect(collapsed1).toBe(!collapsed0);
    expect(
      manualRoot.classList.contains('is-collapsed') ||
      manualBody.style.display === 'none' ||
      manualRoot.getAttribute('data-collapsed') === String(collapsed1)
    ).toBe(true);

    startScreenApi.toggleManual();
    expect(startScreenApi.getState().manualCollapsed).toBe(collapsed0);
  });

  it('4. age mode toggle updates getAgeMode() between kid and pro', () => {
    startScreenApi.open();
    const kidBtn = document.getElementById('btn-start-age-kid');
    const proBtn = document.getElementById('btn-start-age-pro');
    expect(kidBtn).toBeTruthy();
    expect(proBtn).toBeTruthy();
    expect(getAgeMode()).toBe('kid');

    proBtn.click();
    expect(getAgeMode()).toBe('pro');
    expect(startScreenApi.getState().ageMode).toBe('pro');

    kidBtn.click();
    expect(getAgeMode()).toBe('kid');
    expect(startScreenApi.getState().ageMode).toBe('kid');
  });

  it('5. enter({ silent: true }) closes #hud-start, removes body.is-start-screen, unpauses simulation, and clears uiApi.isBusy()', () => {
    startScreenApi.init();
    expect(startScreenApi.isOpen()).toBe(true);
    expect(uiApi.isBusy()).toBe(true);

    const closed = startScreenApi.enter({ silent: true });
    expect(closed).toBe(true);
    expect(startScreenApi.isOpen()).toBe(false);
    expect(document.body.classList.contains('is-start-screen')).toBe(false);
    expect(globalThis.window.EM.core.state.paused).toBe(false);
    expect(uiApi.isBusy()).toBe(false);
  });
});
