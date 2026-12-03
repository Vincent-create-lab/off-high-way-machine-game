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
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  let filePath = path.join(DIST, cleanUrl === '/' ? 'index.html' : cleanUrl);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST, 'index.html');
  }
  const ext = path.extname(filePath);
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
  const sels = ['#hud-top', '#hud-left', '#hud-mob-joy', '#hud-mob-acts', '#hud-tools', '#hud-quick', '#hud-phase-pop'];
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
      const ok = await evalJS('!!(window.EM && window.EM.mobile && window.EM.quality && window.EM.machines?.dmp?.getRig?.() && window.EM.render?.getStats?.().calls > 0)');
      if (ok) return;
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error('App failed to reach ready state');
  };

  const setViewport = async (width, height, touch, scale = 1.5) => {
    await cdp.call('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: touch ? scale : 1, mobile: touch,
      screenOrientation: { type: width > height ? 'landscapePrimary' : 'portraitPrimary', angle: width > height ? 90 : 0 }
    });
    await cdp.call('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
  };

  // 1. Desktop 1280x720 (8 machines, High Tier)
  cdp.errs.length = 0;
  await setViewport(1280, 720, false);
  await cdp.call('Page.navigate', { url: baseUrl });
  await waitReady();
  await new Promise((r) => setTimeout(r, 450));
  const desk = await evalJS(PROBE_EXPR);
  assert(cdp.errs.length === 0, `desktop errors: ${JSON.stringify(cdp.errs)}`);
  assert(desk.machineCount === 8, `desktop machineCount=${desk.machineCount}`);
  assert(desk.overlaps.length === 0, `desktop overlaps: ${JSON.stringify(desk.overlaps)}`);
  assert(desk.quality.tier === 'high', `desktop tier=${desk.quality.tier}`);
  assert(desk.render.calls <= 340, `desktop calls ${desk.render.calls} > 340`);
  fs.writeFileSync(path.join(SHOTS, 'v21-final-desktop.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  console.log(`DESKTOP 1280x720 OK: machines=${desk.machineCount}, tier=${desk.quality.tier}, calls=${desk.render.calls}, overlaps=0`);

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
  await new Promise((r) => setTimeout(r, 400));
  const ipadP = await evalJS(PROBE_EXPR);
  assert(cdp.errs.length === 0, `ipad portrait errors: ${JSON.stringify(cdp.errs)}`);
  assert(ipadP.overlaps.length === 0, `ipad portrait overlaps: ${JSON.stringify(ipadP.overlaps)}`);
  fs.writeFileSync(path.join(SHOTS, 'v21-final-ipad-port.png'), Buffer.from((await cdp.call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  console.log(`IPAD PORTRAIT 768x1024 OK: class=${ipadP.mobile.deviceClass}, calls=${ipadP.render.calls}, overlaps=0`);

  // 4. Phone Landscape 844x390 (Balanced Tier + All 8 Machines Drivable)
  cdp.errs.length = 0;
  await setViewport(844, 390, true, 1.5);
  await cdp.call('Page.navigate', { url: baseUrl });
  await waitReady();
  await new Promise((r) => setTimeout(r, 450));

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

  // 5. Phone Portrait 390x844 + 3D Studio Drawer (mix) + PWA Offline Reload
  cdp.errs.length = 0;
  await setViewport(390, 844, true, 1.5);
  await cdp.call('Page.navigate', { url: baseUrl });
  await waitReady();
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
  await cdp.call('Page.reload', { ignoreCache: false });
  await waitReady();
  await cdp.call('Network.emulateNetworkConditions', {
    offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0
  });
  cdp.errs.length = 0;
  await cdp.call('Page.reload', { ignoreCache: true });
  await waitReady();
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
