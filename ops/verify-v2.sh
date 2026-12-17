#!/usr/bin/env bash
set -euo pipefail

export PATH="/Users/wanglikun/.local/node/bin:$PATH"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "[1/4] Running lint:rules..."
npm run lint:rules

echo "[2/4] Running unit tests (vitest)..."
npm test

echo "[3/4] Building PWA (dist/) & singlefile (dist-single/)..."
npm run build
npm run build:single

echo "[4/4] Running 5-viewport (Desktop + iPad + Phone) + 8-machine touch + PWA offline verification..."
node - <<'MJS'
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const SHOTS = path.join(ROOT, 'shots');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PROF = '/tmp/v21-verify-prof';
fs.rmSync(PROF, { recursive: true, force: true });
fs.mkdirSync(PROF, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav'
};

const server = http.createServer((req, res) => {
  const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = path.join(DIST, cleanUrl === '/' ? 'index.html' : cleanUrl);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    if (cleanUrl.startsWith('/audio/')) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    filePath = path.join(DIST, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const portHttp = server.address().port;
const baseUrl = `http://127.0.0.1:${portHttp}/`;

const portCdp = 9243;
const chrome = spawn(CHROME, [
  '--headless=new',
  '--no-sandbox',
  `--user-data-dir=${PROF}`,
  `--remote-debugging-port=${portCdp}`,
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--window-size=1280,1040',
  'about:blank'
], { stdio: 'ignore' });

async function waitForDevtools() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${portCdp}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch (_) {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Chrome devtools timeout');
}

function connectCDP(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let seq = 1;
    const pending = new Map();
    const errs = [];
    ws.onopen = () => resolve({
      errs,
      call(method, params = {}) {
        const id = seq++;
        return new Promise((res, rej) => {
          pending.set(id, { res, rej });
          ws.send(JSON.stringify({ id, method, params }));
        });
      },
      close() { ws.close(); }
    });
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.rej(new Error(msg.error.message));
        else p.res(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        errs.push(msg.params?.exceptionDetails?.text || 'exception');
      } else if (msg.method === 'Log.entryAdded' && msg.params?.entry?.level === 'error') {
        errs.push(msg.params.entry.text || 'console error');
      }
    };
    ws.onerror = reject;
  });
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

const PROBE_EXPR = `(() => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const sels = ['#hud-top', '#hud-left', '#hud-mob-joy', '#hud-mob-acts', '#hud-mob-quick', '#hud-route-guide', '#hud-toast', '#hud-tools', '#hud-quick', '#hud-phase-pop'];
  const rects = [];
  for (const s of sels) {
    const el = document.querySelector(s);
    if (!el) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    rects.push({ id: s, l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) });
  }
  const overlaps = [];
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i], b = rects[j];
      const ox = Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l));
      const oy = Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
      if (ox > 1 && oy > 1) overlaps.push([a.id, b.id, ox, oy]);
    }
  }
  const area = rects.reduce((acc, r) => acc + r.w * r.h, 0);
  const clearRatio = +(1 - area / (vw * vh)).toFixed(3);
  return {
    vw, vh, overlaps, clearRatio,
    machineCount: Object.keys(window.EM?.machines || {}).length,
    render: window.EM?.render?.getStats?.(),
    quality: window.EM?.quality?.getState?.(),
    mobile: window.EM?.mobile?.getState?.()
  };
})()`;

let cdp;
try {
  const wsUrl = await waitForDevtools();
  cdp = await connectCDP(wsUrl);
  await cdp.call('Page.enable');
  await cdp.call('Runtime.enable');
  await cdp.call('Log.enable');
  await cdp.call('Network.enable');

  const evalJS = async (expression) => {
    const res = await cdp.call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text);
    return res.result?.value;
  };

  const waitReady = async () => {
    for (let i = 0; i < 60; i++) {
      try {
        const ok = await evalJS('!!(window.EM && window.EM.mobile && window.EM.quality && window.EM.machines?.dmp?.getRig?.() && window.EM.render?.getStats?.().calls > 0)');
        if (ok) return;
      } catch (_) {}
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error('App failed to reach ready state');
  };

  const reloadAndWait = async (ignoreCache) => {
    await evalJS('window.__emReloadToken = 1');
    await cdp.call('Page.reload', { ignoreCache });
    for (let i = 0; i < 80; i++) {
      await new Promise((r) => setTimeout(r, 150));
      try {
        const ok = await evalJS('!window.__emReloadToken && !!(window.EM && window.EM.mobile && window.EM.quality && window.EM.machines?.dmp?.getRig?.() && window.EM.render?.getStats?.().calls > 0)');
        if (ok) return;
      } catch (_) {}
    }
    throw new Error('App failed to reach ready state after reload');
  };

  const setViewport = async (width, height, touch, scale = 1.5) => {
    await cdp.call('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: touch ? scale : 1, mobile: touch,
      screenOrientation: { type: width > height ? 'landscapePrimary' : 'portraitPrimary', angle: width > height ? 90 : 0 }
    });
    await cdp.call('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
  };

  // 1. Desktop 1280x720 (Start Screen + 8 machines, High Tier)
  cdp.errs.length = 0;
  await setViewport(1280, 720, false);
  await cdp.call('Page.navigate', { url: baseUrl });
  await waitReady();
  await new Promise((r) => setTimeout(r, 350));
  const startDesk = await evalJS(`(() => {
    const startEl = document.getElementById('hud-start');
    const poster = document.getElementById('hud-start-poster');
    const enterBtn = document.getElementById('btn-start-enter');
    const manualEl = document.getElementById('hud-start-manual');
    const copyEl = document.getElementById('hud-start-copy');
    const isVis = (el) => {
      if (!el) return false;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0 && r.width > 0 && r.height > 0;
    };
    const enterRect = enterBtn ? enterBtn.getBoundingClientRect() : null;
    const manualRect = manualEl ? manualEl.getBoundingClientRect() : null;
    return {
      isOpen: !!window.EM?.startScreen?.isOpen?.(),
      hasBodyClass: document.body.classList.contains('is-start-screen'),
      paused: !!window.EM?.core?.state?.paused,
      startVisible: isVis(startEl),
      posterOk: !!(poster && poster.complete && poster.naturalWidth > 0),
      enterVisible: isVis(enterBtn),
      manualVisible: isVis(manualEl),
      enterRect: enterRect ? { top: enterRect.top, bottom: enterRect.bottom, left: enterRect.left, right: enterRect.right, cx: enterRect.left + enterRect.width / 2, cy: enterRect.top + enterRect.height / 2 } : null,
      manualRect: manualRect ? { top: manualRect.top, bottom: manualRect.bottom } : null,
      copyText: copyEl ? copyEl.textContent : ''
    };
  })()`);
  assert(cdp.errs.length === 0, `desktop start screen errors: ${JSON.stringify(cdp.errs)}`);
  assert(startDesk.isOpen === true, 'desktop startScreen.isOpen() should be true');
  assert(startDesk.hasBodyClass === true, 'body.is-start-screen missing on start');
  assert(startDesk.paused === true, 'EM.core.state.paused should be true on start screen');
  assert(startDesk.posterOk === true, '#hud-start-poster failed to load');
  assert(startDesk.enterVisible === true, '#btn-start-enter should be visible');
  assert(startDesk.manualVisible === true, '#hud-start-manual should be visible');
  assert(startDesk.manualRect && startDesk.enterRect && startDesk.manualRect.top >= startDesk.enterRect.bottom - 2,
    `#hud-start-manual (${JSON.stringify(startDesk.manualRect)}) should be below #btn-start-enter (${JSON.stringify(startDesk.enterRect)})`);
  assert(startDesk.copyText.includes('Vincent-create-lab'), `copyright missing Vincent-create-lab: ${startDesk.copyText}`);
  fs.writeFileSync(path.join(SHOTS, 'v26-start-desktop.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  console.log(`START SCREEN DESKTOP 1280x720 OK: poster=${startDesk.posterOk}, manualTop=${Math.round(startDesk.manualRect.top)} >= enterBottom=${Math.round(startDesk.enterRect.bottom)}`);

  await cdp.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: startDesk.enterRect.cx, y: startDesk.enterRect.cy, button: 'left', clickCount: 1 });
  await cdp.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: startDesk.enterRect.cx, y: startDesk.enterRect.cy, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 450));
  const afterEnter = await evalJS(`({ isOpen: !!EM.startScreen?.isOpen?.(), paused: !!EM.core?.state?.paused })`);
  assert(!afterEnter.isOpen && !afterEnter.paused, `start screen failed to close on enter click: ${JSON.stringify(afterEnter)}`);

  const desk = await evalJS(PROBE_EXPR);
  assert(cdp.errs.length === 0, `desktop errors: ${JSON.stringify(cdp.errs)}`);
  assert(desk.machineCount === 8, `desktop machineCount=${desk.machineCount}`);
  assert(desk.overlaps.length === 0, `desktop overlaps: ${JSON.stringify(desk.overlaps)}`);
  assert(desk.quality.tier === 'high', `desktop tier=${desk.quality.tier}`);
  assert(desk.render.calls <= 340, `desktop calls ${desk.render.calls} > 340`);
  fs.writeFileSync(path.join(SHOTS, 'v21-final-desktop.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  console.log(`DESKTOP 1280x720 OK: machines=${desk.machineCount}, tier=${desk.quality.tier}, calls=${desk.render.calls}, overlaps=0`);

  // 1b. v2.2 AI 10s collision-check + Exploded View + Pro Card/Lab + P7 Parade
  await evalJS(`(() => { EM.core.state.timeScale = 4; })()`);
  await new Promise((r) => setTimeout(r, 2500)); // 4x * 2.5s = 10s simulation time
  const aiCheck = await evalJS(`(() => {
    EM.core.state.timeScale = 1;
    const g = EM.score.getGrade();
    return { safety: g.safety, hits: g.hits };
  })()`);
  assert(aiCheck.safety >= 90, `AI 10s safety too low: ${JSON.stringify(aiCheck)}`);
  console.log(`V2.2 AI AVOIDANCE 10s OK: safety=${aiCheck.safety}, hits=${JSON.stringify(aiCheck.hits)}`);

  await evalJS(`(() => { EM.edu.setAgeMode('pro'); EM.studio.open('exc', 'exploded'); EM.studio.setExplode(1); })()`);
  await new Promise((r) => setTimeout(r, 600));
  fs.writeFileSync(path.join(SHOTS, 'v22-exploded.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

  await evalJS(`(() => { EM.studio.open('exc', 'cards', 0); })()`);
  await new Promise((r) => setTimeout(r, 400));
  fs.writeFileSync(path.join(SHOTS, 'v22-pro-card.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

  await evalJS(`(() => { EM.studio.open('crn', 'lab'); })()`);
  await new Promise((r) => setTimeout(r, 400));
  fs.writeFileSync(path.join(SHOTS, 'v22-pro-lab.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

  await evalJS(`(() => {
    EM.studio.close();
    EM.ai.setPhase(7);
    EM.props.setPhaseOverride(7);
    EM.ai.snapToParadeFormation();
    EM.cameraCtrl.reset();
    const s = EM.cameraCtrl.getState();
    EM.cameraCtrl.orbit(0 - s.yaw, 0.62 - s.pitch);
    EM.cameraCtrl.zoom(0.68);
    EM.cameraCtrl.pan(3 - s.panX, 12 - s.panZ);
  })()`);
  await new Promise((r) => setTimeout(r, 550));
  fs.writeFileSync(path.join(SHOTS, 'v22-p7-parade.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  console.log('V2.2 SHOTS OK: v22-exploded.png, v22-pro-card.png, v22-pro-lab.png, v22-p7-parade.png');

  // 2. iPad Landscape 1024x768 (Tablet UI + Touch Pad in Operating Mode)
  cdp.errs.length = 0;
  await setViewport(1024, 768, true, 1.5);
  await cdp.call('Page.navigate', { url: baseUrl + '?tablet=1' });
  await waitReady();
  await evalJS(`EM.takeoverMachine('mix')`);
  await new Promise((r) => setTimeout(r, 400));
  const ipadL = await evalJS(PROBE_EXPR);
  assert(cdp.errs.length === 0, `ipad landscape errors: ${JSON.stringify(cdp.errs)}`);
  assert(ipadL.mobile.deviceClass === 'tablet', `ipad deviceClass=${ipadL.mobile.deviceClass}`);
  assert(ipadL.mobile.padVisible === true, `ipad touch pad should be visible in Operating`);
  assert(ipadL.overlaps.length === 0, `ipad landscape overlaps: ${JSON.stringify(ipadL.overlaps)}`);
  fs.writeFileSync(path.join(SHOTS, 'v21-final-ipad-land.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  console.log(`IPAD LANDSCAPE 1024x768 OK: class=${ipadL.mobile.deviceClass}, padVisible=${ipadL.mobile.padVisible}, calls=${ipadL.render.calls}, overlaps=0`);

  // 3. iPad Portrait 768x1024 (Tablet Portrait Sandbox)
  cdp.errs.length = 0;
  await setViewport(768, 1024, true, 1.5);
  await cdp.call('Page.navigate', { url: baseUrl + '?tablet=1' });
  await waitReady();
  await evalJS('EM.startScreen.enter({ silent: true })');
  await new Promise((r) => setTimeout(r, 400));
  const ipadP = await evalJS(PROBE_EXPR);
  assert(cdp.errs.length === 0, `ipad portrait errors: ${JSON.stringify(cdp.errs)}`);
  assert(ipadP.overlaps.length === 0, `ipad portrait overlaps: ${JSON.stringify(ipadP.overlaps)}`);
  fs.writeFileSync(path.join(SHOTS, 'v21-final-ipad-port.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  console.log(`IPAD PORTRAIT 768x1024 OK: class=${ipadP.mobile.deviceClass}, calls=${ipadP.render.calls}, overlaps=0`);

  // 4. Phone Landscape 844x390 (Start Screen + Balanced Tier + All 8 Machines Drivable)
  cdp.errs.length = 0;
  await setViewport(844, 390, true, 1.5);
  await cdp.call('Page.navigate', { url: baseUrl });
  await waitReady();
  await new Promise((r) => setTimeout(r, 350));
  const startMobL = await evalJS(`(() => {
    const enterBtn = document.getElementById('btn-start-enter');
    const cs = enterBtn ? getComputedStyle(enterBtn) : null;
    const r = enterBtn ? enterBtn.getBoundingClientRect() : null;
    return {
      isOpen: !!window.EM?.startScreen?.isOpen?.(),
      vh: window.innerHeight,
      enterVisible: !!(enterBtn && cs && cs.display !== 'none' && cs.visibility !== 'hidden' && r && r.width > 0 && r.height > 0),
      enterTop: r ? r.top : -1,
      enterBottom: r ? r.bottom : 9999
    };
  })()`);
  assert(cdp.errs.length === 0, `mobile landscape start screen errors: ${JSON.stringify(cdp.errs)}`);
  assert(startMobL.isOpen === true, 'mobile landscape startScreen.isOpen() should be true');
  assert(startMobL.enterVisible && startMobL.enterTop >= 0 && startMobL.enterBottom <= startMobL.vh + 1,
    `mobile landscape #btn-start-enter outside viewport height: ${JSON.stringify(startMobL)}`);
  fs.writeFileSync(path.join(SHOTS, 'v26-start-mobile-land.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  console.log(`START SCREEN PHONE LANDSCAPE 844x390 OK: enterBottom=${Math.round(startMobL.enterBottom)} <= vh=${startMobL.vh}`);
  await evalJS('EM.startScreen.enter({ silent: true })');
  await new Promise((r) => setTimeout(r, 200));

  const mResults = [];
  for (const id of ['loa', 'drl', 'gar', 'rol', 'crn', 'mix', 'dmp', 'exc']) {
    const r = await evalJS(`(() => {
      EM.takeoverMachine('${id}');
      if ('${id}' === 'crn' && EM.machines.crn.getDebug().outriggers < 0.95) {
        EM.input.setVirtualKey('KeyX', true);
        EM.machines.crn.update(0.05, EM.input.keys);
        EM.input.setVirtualKey('KeyX', false);
      }
      const rig = EM.machines['${id}'].getRig();
      const p0 = { x: rig.root.position.x, z: rig.root.position.z };
      const yaw0 = rig.root.rotation.y + (rig.turret ? rig.turret.rotation.y : 0);
      const dbg0 = EM.machines['${id}'].getDebug?.() || {};
      EM.mobile.setJoyVector(0, -1);
      for (let i = 0; i < 16; i++) EM.machines['${id}'].update(0.05, EM.input.keys);
      EM.mobile.setJoyVector(0.8, 0);
      for (let i = 0; i < 10; i++) EM.machines['${id}'].update(0.05, EM.input.keys);
      EM.mobile.setJoyVector(0, 0);
      const p1 = rig.root.position;
      const yaw1 = rig.root.rotation.y + (rig.turret ? rig.turret.rotation.y : 0);
      const dbg1 = EM.machines['${id}'].getDebug?.() || {};
      const btns = [...document.querySelectorAll('.mob-act-btn')].map((b) => {
        const br = b.getBoundingClientRect();
        return { id: b.id, w: Math.round(br.width), h: Math.round(br.height) };
      });
      return {
        id: '${id}',
        moved: +Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(3),
        yawDelta: +Math.abs(yaw1 - yaw0).toFixed(3),
        luffDelta: +(Math.abs((dbg1.luff || 0) - (dbg0.luff || 0))).toFixed(3),
        btns
      };
    })()`);
    assert(r.btns.length >= 3 && r.btns.length <= 4, `${id} action btn count ${r.btns.length}`);
    for (const b of r.btns) assert(b.w >= 48 && b.h >= 48, `${id} btn ${b.id} too small: ${b.w}x${b.h}`);
    assert(r.moved > 0.05 || r.yawDelta > 0.05 || r.luffDelta > 0.05, `${id} did not respond to joystick: ${JSON.stringify(r)}`);
    mResults.push(`${id}:btns=${r.btns.length}`);
  }
  await evalJS(`EM.takeoverMachine('dmp')`);
  await new Promise((r) => setTimeout(r, 350));
  const mobL = await evalJS(PROBE_EXPR);
  assert(cdp.errs.length === 0, `mobile landscape errors: ${JSON.stringify(cdp.errs)}`);
  assert(mobL.overlaps.length === 0, `mobile landscape overlaps: ${JSON.stringify(mobL.overlaps)}`);
  assert(mobL.clearRatio >= 0.80, `mobile landscape clearRatio ${mobL.clearRatio} < 0.80`);
  assert(mobL.quality.tier === 'balanced', `mobile tier expected balanced, got ${mobL.quality.tier}`);
  assert(mobL.render.calls <= 260, `mobile balanced calls ${mobL.render.calls} > 260`);
  fs.writeFileSync(path.join(SHOTS, 'v21-final-mobile-land.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  console.log(`PHONE LANDSCAPE 844x390 OK: tier=${mobL.quality.tier}, calls=${mobL.render.calls}, clearRatio=${mobL.clearRatio}, 8-machines=[${mResults.join(', ')}]`);

  // 5. Phone Portrait 390x844 (Start Screen + 3D Studio Drawer + PWA Offline Reload)
  cdp.errs.length = 0;
  await setViewport(390, 844, true, 1.5);
  await cdp.call('Page.navigate', { url: baseUrl });
  await waitReady();
  await new Promise((r) => setTimeout(r, 350));
  const startMobP = await evalJS(`(() => {
    const enterBtn = document.getElementById('btn-start-enter');
    const manualEl = document.getElementById('hud-start-manual');
    const isVis = (el) => {
      if (!el) return false;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0 && r.width > 0 && r.height > 0;
    };
    return {
      isOpen: !!window.EM?.startScreen?.isOpen?.(),
      enterVisible: isVis(enterBtn),
      manualVisible: isVis(manualEl),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth
    };
  })()`);
  assert(cdp.errs.length === 0, `mobile portrait start screen errors: ${JSON.stringify(cdp.errs)}`);
  assert(startMobP.isOpen === true, 'mobile portrait startScreen.isOpen() should be true');
  assert(startMobP.enterVisible && startMobP.manualVisible, `mobile portrait start elements not visible: ${JSON.stringify(startMobP)}`);
  assert(startMobP.scrollWidth <= startMobP.innerWidth + 1, `mobile portrait horizontal overflow: ${startMobP.scrollWidth} > ${startMobP.innerWidth}`);
  fs.writeFileSync(path.join(SHOTS, 'v26-start-mobile-port.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  console.log(`START SCREEN PHONE PORTRAIT 390x844 OK: scrollWidth=${startMobP.scrollWidth} <= innerWidth=${startMobP.innerWidth}`);
  await evalJS('EM.startScreen.enter({ silent: true })');
  await new Promise((r) => setTimeout(r, 400));
  const mobP = await evalJS(PROBE_EXPR);
  assert(mobP.overlaps.length === 0, `portrait overlaps: ${JSON.stringify(mobP.overlaps)}`);
  assert(mobP.render.calls <= 260, `portrait balanced calls ${mobP.render.calls} > 260`);
  fs.writeFileSync(path.join(SHOTS, 'v21-final-mobile-port.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

  await evalJS(`EM.studio.open('mix', 'cards', 0)`);
  await new Promise((r) => setTimeout(r, 350));
  fs.writeFileSync(path.join(SHOTS, 'v21-final-studio-mix.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  assert(cdp.errs.length === 0, `portrait/studio errors: ${JSON.stringify(cdp.errs)}`);
  console.log(`PHONE PORTRAIT 390x844 OK: tier=${mobP.quality.tier}, calls=${mobP.render.calls}, overlaps=0`);

  const swReady = await evalJS(`(async () => {
    if (!('serviceWorker' in navigator)) return { ok: false };
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, rej) => setTimeout(() => rej(new Error('sw timeout')), 6000))
    ]);
    return { ok: !!(reg && (reg.active || reg.installing || reg.waiting)) };
  })()`);
  assert(swReady.ok, 'SW registration failed');
  await reloadAndWait(false);
  await cdp.call('Network.emulateNetworkConditions', {
    offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0
  });
  cdp.errs.length = 0;
  await reloadAndWait(true);
  const offProbe = await evalJS(`(() => ({
    controlled: !!navigator.serviceWorker?.controller,
    machines: Object.keys(EM.machines || {}).length,
    calls: EM.render.getStats().calls
  }))()`);
  assert(cdp.errs.length === 0, `PWA offline errors: ${JSON.stringify(cdp.errs)}`);
  assert(offProbe.machines === 8, `PWA offline machines=${offProbe.machines}`);
  console.log(`PWA OFFLINE RELOAD OK: controlled=${offProbe.controlled}, machines=${offProbe.machines}, calls=${offProbe.calls}, errs=0`);
} finally {
  if (cdp) cdp.close();
  chrome.kill('SIGKILL');
  server.close();
}
MJS
echo "VERIFY_V21 ALL PASSED!"
