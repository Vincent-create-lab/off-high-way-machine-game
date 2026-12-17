import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const SHOTS = path.join(ROOT, 'shots');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PROF = '/tmp/promo-poster-prof';
const PORT_CDP = 9249;

const POSTER_W = 1200;
const POSTER_H = 1760;
const POSTER_DPR = 2;
const GAME_URL = 'http://1.15.54.197/?v=2.6.0';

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
  '.svg': 'image/svg+xml'
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startDistServer() {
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
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function waitForDevtools() {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT_CDP}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch (_) {}
    await sleep(150);
  }
  throw new Error('Chrome DevTools timeout');
}

function connectCDP(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let seq = 1;
    const pending = new Map();
    ws.onopen = () => resolve({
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
      }
    };
    ws.onerror = reject;
  });
}

async function evalJs(cdp, expression) {
  const res = await cdp.call('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true
  });
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
  }
  return res.result?.value;
}

async function setViewport(cdp, width, height, deviceScaleFactor = 1) {
  await cdp.call('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor,
    mobile: false
  });
  await sleep(120);
}

async function waitFrames(cdp, count = 8) {
  await evalJs(cdp, `new Promise(r => {
    let n = 0;
    const step = () => (++n >= ${count} ? r(true) : requestAnimationFrame(step));
    requestAnimationFrame(step);
  })`);
}

async function capturePngBase64(cdp, width, height, deviceScaleFactor = 1.5) {
  await setViewport(cdp, width, height, deviceScaleFactor);
  await evalJs(cdp, `window.dispatchEvent(new Event('resize')); true;`);
  await waitFrames(cdp, 10);
  const { data } = await cdp.call('Page.captureScreenshot', { format: 'png' });
  return data;
}

async function captureGameShots(cdp, baseUrl) {
  await setViewport(cdp, 1600, 920, 1.5);
  await cdp.call('Page.navigate', { url: baseUrl });

  for (let i = 0; i < 60; i++) {
    const ready = await evalJs(cdp, `Boolean(window.EM && window.EM.startScreen && window.EM.ai && window.EM.studio && window.EM.props && window.EM.cameraCtrl)`);
    if (ready) break;
    await sleep(200);
  }

  // Enter game silently and inject zero-HUD print-capture CSS
  await evalJs(cdp, `(() => {
    window.EM.startScreen.enter({ silent: true });
    const st = document.createElement('style');
    st.id = 'promo-zero-hud';
    st.textContent = \`
      #hud-top,#hud-left,#hud-hint,#hud-toast,#hud-tools,#hud-cam,
      #hud-mob-quick,#hud-mob-pad,#hud-mob-joy,#hud-mob-acts,
      #hud-route-guide,#hud-onboard,#hud-guide,#hud-phase-banner,
      #hud-phase-pop,#hud-hover,#hud-gain,#hud-quick,#hud-result,
      #err-banner,#start-screen,.sd-top,.sd-side,.sd-overlay {
        display: none !important;
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      .sd-body { height: 100% !important; width: 100% !important; }
      .sd-stage { width: 100% !important; height: 100% !important; flex: 1 1 auto !important; }
      .sd-drawer { border: none !important; background: transparent !important; }
    \`;
    document.head.appendChild(st);
    window.EM.quality?.setPreset?.('high');
    return true;
  })()`);
  await sleep(900);

  // 1) Hero Diorama: P7 completed FRESH MART + all 8 machines in parade formation
  await evalJs(cdp, `(() => {
    EM.ai.setPhase(7);
    EM.props.setPhaseOverride(7);
    EM.ai.snapToParadeFormation();
    EM.cameraCtrl.reset();
    EM.cameraCtrl.orbit(-0.12, -0.14);
    EM.cameraCtrl.zoom(0.75);
    EM.cameraCtrl.pan(2, 7);
    return true;
  })()`);
  await sleep(750);
  const heroB64 = await capturePngBase64(cdp, 1600, 920, 1.5);

  // 2) Active Construction: P4 steel-structure active crane/mixer/excavator work
  await evalJs(cdp, `(() => {
    EM.ai.setPhase(4);
    EM.props.setPhaseOverride(4);
    EM.cameraCtrl.reset();
    EM.cameraCtrl.orbit(0.26, -0.24);
    EM.cameraCtrl.zoom(0.50);
    EM.cameraCtrl.pan(-3, -4);
    return true;
  })()`);
  await sleep(1400);
  const activeB64 = await capturePngBase64(cdp, 1000, 680, 1.5);

  // 3) 3D Exploded Anatomy: Pro mode excavator exploded on golden turntable
  await evalJs(cdp, `(() => {
    EM.edu.setAgeMode('pro');
    EM.studio.open('exc', 'exploded');
    EM.studio.setExplode(0.88);
    return true;
  })()`);
  await sleep(900);
  const explodedB64 = await capturePngBase64(cdp, 1000, 680, 1.5);

  // Close studio before Shot 4
  await evalJs(cdp, `(() => {
    EM.studio.close();
    return true;
  })()`);
  await sleep(400);

  // 4) Dual-Age Showcase / Sunlit Close-Up P2 Piling & Earthwork Construction
  await evalJs(cdp, `(() => {
    EM.ai.setPhase(2);
    EM.props.setPhaseOverride(2);
    EM.cameraCtrl.reset();
    EM.cameraCtrl.focusMachine('drl', 28);
    EM.cameraCtrl.orbit(-0.75, -0.22);
    return true;
  })()`);
  await sleep(1200);
  const closeupB64 = await capturePngBase64(cdp, 1000, 680, 1.5);

  return { heroB64, activeB64, explodedB64, closeupB64 };
}

function buildPosterHtml({ heroB64, activeB64, explodedB64, closeupB64, qrB64 }) {
  const machines = [
    { num: '1', name: '挖掘机', body: '#F2B418', accent: '#C48414' },
    { num: '2', name: '装载机', body: '#F5C438', accent: '#BF5810' },
    { num: '3', name: '旋挖钻机', body: '#F37A22', accent: '#A32D24' },
    { num: '4', name: '垃圾车', body: '#52A847', accent: '#13756E' },
    { num: '5', name: '压路机', body: '#F2B418', accent: '#E0483B' },
    { num: '6', name: '起重机', body: '#2E6BC6', accent: '#E0483B' },
    { num: '7', name: '搅拌车', body: '#FBF6EA', accent: '#F37A22' },
    { num: '8', name: '运沙车', body: '#E0483B', accent: '#2E6BC6' }
  ];

  const swatchHtml = machines.map((m) => `
    <div class="swatch-item">
      <div class="swatch-chip" style="background:${m.body};">
        <span class="swatch-accent" style="background:${m.accent};"></span>
        <span class="swatch-num">${m.num}</span>
      </div>
      <div class="swatch-name">${m.name}</div>
    </div>
  `).join('');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>工程机械：超市建造 — 宣传海报</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${POSTER_W}px;
    height: ${POSTER_H}px;
    overflow: hidden;
    background: #F6F1E5;
    color: #231B14;
    font-family: 'PingFang SC', 'Hiragino Sans GB', 'Helvetica Neue', sans-serif;
    -webkit-font-smoothing: antialiased;
  }

  .poster {
    position: relative;
    width: ${POSTER_W}px;
    height: ${POSTER_H}px;
    padding: 40px 52px 38px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background-color: #F6F1E5;
    background-image:
      radial-gradient(circle at 50% 24%, rgba(255, 252, 244, 0.72) 0%, rgba(246, 241, 229, 0.2) 60%, rgba(226, 216, 196, 0.42) 100%),
      linear-gradient(to right, rgba(46, 107, 198, 0.045) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(46, 107, 198, 0.045) 1px, transparent 1px),
      linear-gradient(to right, rgba(35, 27, 20, 0.032) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(35, 27, 20, 0.032) 1px, transparent 1px);
    background-size: 100% 100%, 96px 96px, 96px 96px, 24px 24px, 24px 24px;
  }

  /* Outer architectural sheet margin border */
  .sheet-border {
    position: absolute;
    inset: 18px;
    border: 1.5px solid rgba(35, 27, 20, 0.28);
    pointer-events: none;
  }

  /* Zone 1: Editorial Masthead */
  .masthead {
    position: relative;
    z-index: 2;
    padding-bottom: 14px;
    border-bottom: 2.5px solid #231B14;
  }

  .ruler-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
  }

  .stamp-group {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .stamp {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 5px 13px;
    background: #231B14;
    color: #F6F1E5;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .stamp-dot {
    width: 8px;
    height: 8px;
    background: #F2B418;
    display: inline-block;
  }

  .stamp-sub {
    padding: 4px 11px;
    border: 1.5px solid #2E6BC6;
    color: #2E6BC6;
    background: rgba(46, 107, 198, 0.06);
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.04em;
  }

  .ruler-ticks {
    flex: 1;
    height: 10px;
    margin: 0 18px;
    border-bottom: 1.5px solid rgba(35, 27, 20, 0.42);
    background-image: repeating-linear-gradient(
      to right,
      rgba(35, 27, 20, 0.42) 0,
      rgba(35, 27, 20, 0.42) 1.5px,
      transparent 1.5px,
      transparent 16px
    );
  }

  .spec-code {
    font-family: 'DIN Condensed', 'Avenir Next', sans-serif;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: #5C4D3F;
  }

  .title-block {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 20px;
  }

  .title-main {
    display: flex;
    align-items: center;
    gap: 18px;
  }

  .title-bar {
    width: 14px;
    height: 76px;
    background: linear-gradient(to bottom, #F2B418 0%, #F2B418 72%, #D94A38 72%, #D94A38 100%);
    border: 2px solid #231B14;
    flex-shrink: 0;
  }

  h1.poster-title {
    font-size: 74px;
    font-weight: 900;
    line-height: 1.04;
    letter-spacing: -0.01em;
    color: #231B14;
  }

  .title-meta {
    text-align: right;
    padding-bottom: 4px;
  }

  .meta-num {
    font-family: 'DIN Condensed', 'Avenir Next', sans-serif;
    font-size: 46px;
    font-weight: 700;
    line-height: 0.92;
    color: #D94A38;
    letter-spacing: 0.02em;
  }

  .meta-label {
    font-size: 13px;
    font-weight: 700;
    color: #5C4D3F;
    letter-spacing: 0.06em;
    margin-top: 2px;
  }

  .subtitle {
    margin-top: 12px;
    font-size: 20.5px;
    font-weight: 600;
    color: #4A3D31;
    letter-spacing: 0.03em;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .subtitle-badge {
    display: inline-block;
    padding: 2px 9px;
    background: #F2B418;
    border: 1.5px solid #231B14;
    color: #231B14;
    font-size: 13px;
    font-weight: 800;
  }

  /* Zone 2: Dominant Hero Visual Window */
  .hero-wrap {
    position: relative;
    z-index: 2;
    margin-top: 20px;
  }

  .crop {
    position: absolute;
    width: 16px;
    height: 16px;
    pointer-events: none;
    z-index: 5;
  }
  .crop::before, .crop::after {
    content: '';
    position: absolute;
    background: #231B14;
  }
  .crop::before { left: 7.5px; top: 0; width: 1.5px; height: 16px; }
  .crop::after { top: 7.5px; left: 0; height: 1.5px; width: 16px; }
  .crop-tl { top: -8px; left: -8px; }
  .crop-tr { top: -8px; right: -2px; }
  .crop-bl { bottom: -2px; left: -8px; }
  .crop-br { bottom: -2px; right: -2px; }

  .hero-frame {
    position: relative;
    width: 100%;
    height: 616px;
    border: 2.5px solid #231B14;
    box-shadow: 6px 6px 0 #231B14;
    background: #DCECF7;
    overflow: hidden;
  }

  .hero-frame img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 46%;
    display: block;
  }

  .hero-tag {
    position: absolute;
    top: 14px;
    left: 14px;
    padding: 6px 14px;
    background: #F6F1E5;
    border: 2px solid #231B14;
    box-shadow: 3px 3px 0 #231B14;
    font-size: 14px;
    font-weight: 800;
    color: #231B14;
    letter-spacing: 0.04em;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .hero-tag-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #D94A38;
    border: 1.5px solid #231B14;
  }

  .hero-scale-tag {
    position: absolute;
    bottom: 14px;
    right: 14px;
    padding: 5px 12px;
    background: rgba(246, 241, 229, 0.94);
    border: 1.5px solid #231B14;
    font-size: 13px;
    font-weight: 700;
    color: #231B14;
    letter-spacing: 0.04em;
  }

  /* Zone 3: 8-Machine Color Swatch Strip */
  .swatch-bar {
    position: relative;
    z-index: 2;
    margin-top: 20px;
    background: #FBF7EE;
    border: 2px solid #231B14;
    padding: 11px 14px;
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    gap: 10px;
  }

  .swatch-item {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }

  .swatch-chip {
    position: relative;
    height: 26px;
    border: 1.5px solid #231B14;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 6px;
    overflow: hidden;
  }

  .swatch-accent {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 10px;
    border-right: 1.5px solid #231B14;
  }

  .swatch-num {
    margin-left: auto;
    font-family: 'DIN Condensed', 'Avenir Next', sans-serif;
    font-size: 16px;
    font-weight: 700;
    color: #231B14;
    background: rgba(246, 241, 229, 0.86);
    padding: 0 5px;
    line-height: 18px;
    border: 1px solid rgba(35, 27, 20, 0.35);
  }

  .swatch-name {
    font-size: 13.5px;
    font-weight: 700;
    color: #231B14;
    text-align: center;
    letter-spacing: 0.02em;
  }

  /* Zone 4: 3-Panel Editorial Feature Strip */
  .features-grid {
    position: relative;
    z-index: 2;
    margin-top: 20px;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
  }

  .feat-card {
    background: #FFFDF8;
    border: 2px solid #231B14;
    box-shadow: 4px 4px 0 #231B14;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .feat-img-box {
    position: relative;
    width: 100%;
    height: 214px;
    border-bottom: 2px solid #231B14;
    overflow: hidden;
    background: #DCECF7;
  }

  .feat-img-box.is-studio {
    background: #2C313A;
  }

  .feat-img-box img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .feat-img-box.is-studio img {
    transform: scale(1.24);
    transform-origin: 50% 52%;
  }

  .feat-num {
    position: absolute;
    top: 10px;
    left: 10px;
    padding: 2px 9px;
    background: #F2B418;
    border: 1.5px solid #231B14;
    font-family: 'DIN Condensed', 'Avenir Next', sans-serif;
    font-size: 20px;
    font-weight: 700;
    line-height: 1.15;
    color: #231B14;
  }

  .feat-card:nth-child(2) .feat-num {
    background: #2E6BC6;
    color: #FFFDF8;
  }

  .feat-card:nth-child(3) .feat-num {
    background: #D94A38;
    color: #FFFDF8;
  }

  .feat-body {
    padding: 15px 15px 17px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .feat-title {
    font-size: 22px;
    font-weight: 800;
    color: #231B14;
    letter-spacing: 0.01em;
  }

  .feat-desc {
    font-size: 13.8px;
    font-weight: 500;
    line-height: 1.55;
    color: #4A3D31;
  }

  /* Zone 5: Bottom Ticket Footer */
  .ticket-footer {
    position: relative;
    z-index: 2;
    margin-top: 18px;
    padding-top: 22px;
    border-top: 2.5px dashed #231B14;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 28px;
  }

  .ticket-notch-l, .ticket-notch-r {
    position: absolute;
    top: -11px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #F6F1E5;
    border: 2px solid #231B14;
  }
  .ticket-notch-l { left: -44px; }
  .ticket-notch-r { right: -44px; }

  .ticket-left {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 13px;
  }

  .ticket-headline-row {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .ticket-headline {
    font-size: 32px;
    font-weight: 900;
    color: #231B14;
    letter-spacing: 0.02em;
  }

  .ticket-pill {
    padding: 4px 12px;
    background: #D94A38;
    color: #FFFDF8;
    border: 1.5px solid #231B14;
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.04em;
  }

  .url-box {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    padding: 11px 18px;
    background: #FFFDF8;
    border: 2px solid #231B14;
    box-shadow: 4px 4px 0 #F2B418;
    align-self: flex-start;
    max-width: 100%;
  }

  .url-label {
    font-size: 13px;
    font-weight: 800;
    color: #FFFDF8;
    background: #2E6BC6;
    padding: 3px 8px;
    letter-spacing: 0.05em;
    flex-shrink: 0;
  }

  .url-text {
    font-family: 'Menlo', 'SF Mono', monospace;
    font-size: 22px;
    font-weight: 700;
    color: #231B14;
    white-space: nowrap;
    letter-spacing: -0.01em;
  }

  .compat-line {
    font-size: 15.5px;
    font-weight: 700;
    color: #3E3227;
    letter-spacing: 0.03em;
  }

  .copyright-line {
    font-family: 'Avenir Next', 'PingFang SC', sans-serif;
    font-size: 13px;
    font-weight: 600;
    color: #6B5C4E;
    letter-spacing: 0.02em;
  }

  .ticket-right {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .qr-frame {
    position: relative;
    padding: 12px;
    background: #FFFFFF;
    border: 2.5px solid #231B14;
    box-shadow: 5px 5px 0 #231B14;
  }

  .qr-corner {
    position: absolute;
    width: 12px;
    height: 12px;
    border-color: #D94A38;
    border-style: solid;
  }
  .qr-c-tl { top: 4px; left: 4px; border-width: 2.5px 0 0 2.5px; }
  .qr-c-tr { top: 4px; right: 4px; border-width: 2.5px 2.5px 0 0; }
  .qr-c-bl { bottom: 4px; left: 4px; border-width: 0 0 2.5px 2.5px; }
  .qr-c-br { bottom: 4px; right: 4px; border-width: 0 2.5px 2.5px 0; }

  .qr-frame img {
    width: 164px;
    height: 164px;
    display: block;
    image-rendering: pixelated;
  }

  .qr-caption {
    font-size: 14px;
    font-weight: 800;
    color: #231B14;
    letter-spacing: 0.04em;
  }
</style>
</head>
<body>
  <div class="poster">
    <div class="sheet-border"></div>

    <!-- Zone 1: Editorial Masthead -->
    <header class="masthead">
      <div class="ruler-row">
        <div class="stamp-group">
          <span class="stamp"><span class="stamp-dot"></span>v2.6 · 免费在线 3D 沙盘</span>
          <span class="stamp-sub">3D 工程科普互动游戏</span>
        </div>
        <div class="ruler-ticks"></div>
        <span class="spec-code">8 MACHINES · P0–P7 BUILD</span>
      </div>
      <div class="title-block">
        <div class="title-main">
          <div class="title-bar"></div>
          <h1 class="poster-title">工程机械：超市建造</h1>
        </div>
        <div class="title-meta">
          <div class="meta-num">08</div>
          <div class="meta-label">全实机协同</div>
        </div>
      </div>
      <p class="subtitle">
        <span class="subtitle-badge">REAL-TIME 3D</span>
        <span>8 台工程机械协同施工 · 从荒地开挖到超市开业 · 手机电脑点开即玩</span>
      </p>
    </header>

    <!-- Zone 2: Dominant Hero Visual Window -->
    <section class="hero-wrap">
      <span class="crop crop-tl"></span>
      <span class="crop crop-tr"></span>
      <span class="crop crop-bl"></span>
      <span class="crop crop-br"></span>
      <div class="hero-frame">
        <img src="data:image/png;base64,${heroB64}" alt="鲜达超级大卖场 P7 竣工全阵容实机画面" />
        <div class="hero-tag">
          <span class="hero-tag-dot"></span>
          <span>实机 3D 渲染 · P0–P7 全流程</span>
        </div>
        <div class="hero-scale-tag">鲜达超级大卖场 · FRESH MART 竣工巡礼</div>
      </div>
    </section>

    <!-- Zone 3: 8-Machine Color Swatch Strip -->
    <section class="swatch-bar" aria-label="8台工程机械色卡">
      ${swatchHtml}
    </section>

    <!-- Zone 4: 3-Panel Editorial Feature Strip -->
    <section class="features-grid">
      <article class="feat-card">
        <div class="feat-img-box">
          <img src="data:image/png;base64,${activeB64}" alt="随时接管8机施工实景" />
          <span class="feat-num">01</span>
        </div>
        <div class="feat-body">
          <h2 class="feat-title">随时接管 8 机</h2>
          <p class="feat-desc">AI 协同干活，按 1–8 或触控摇杆随时亲自驾驶。</p>
        </div>
      </article>

      <article class="feat-card">
        <div class="feat-img-box is-studio">
          <img src="data:image/png;base64,${explodedB64}" alt="3D爆炸解剖实景" />
          <span class="feat-num">02</span>
        </div>
        <div class="feat-body">
          <h2 class="feat-title">3D 爆炸解剖</h2>
          <p class="feat-desc">33 组零件逐层拆解，透视外壳点哪看哪。</p>
        </div>
      </article>

      <article class="feat-card">
        <div class="feat-img-box">
          <img src="data:image/png;base64,${closeupB64}" alt="双龄科普与施工现场特写" />
          <span class="feat-num">03</span>
        </div>
        <div class="feat-body">
          <h2 class="feat-title">双龄科普卡与实验</h2>
          <p class="feat-desc">24 张萌娃/进阶双龄卡 + 8 组物理小实验 + 语音讲解。</p>
        </div>
      </article>
    </section>

    <!-- Zone 5: Bottom Ticket Footer -->
    <footer class="ticket-footer">
      <span class="ticket-notch-l"></span>
      <span class="ticket-notch-r"></span>
      <div class="ticket-left">
        <div class="ticket-headline-row">
          <div class="ticket-headline">扫码即玩 · 免下载免注册</div>
          <span class="ticket-pill">免费畅玩</span>
        </div>
        <div class="url-box">
          <span class="url-label">在线网址</span>
          <span class="url-text">${GAME_URL}</span>
        </div>
        <div class="compat-line">手机 · iPad · 电脑浏览器 · 支持离线 PWA</div>
        <div class="copyright-line">Copyright © 2026 Vincent-create-lab · All Rights Reserved</div>
      </div>
      <div class="ticket-right">
        <div class="qr-frame">
          <span class="qr-corner qr-c-tl"></span>
          <span class="qr-corner qr-c-tr"></span>
          <span class="qr-corner qr-c-bl"></span>
          <span class="qr-corner qr-c-br"></span>
          <img src="data:image/png;base64,${qrB64}" alt="扫码游玩二维码" />
        </div>
        <div class="qr-caption">微信 / 相机扫码直达</div>
      </div>
    </footer>
  </div>
</body>
</html>`;
}

async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('dist/index.html missing — run npm run build first');
  }
  const qrPath = path.join(SHOTS, 'qr-play.png');
  if (!fs.existsSync(qrPath)) {
    throw new Error('shots/qr-play.png missing');
  }
  const qrB64 = fs.readFileSync(qrPath).toString('base64');

  fs.rmSync(PROF, { recursive: true, force: true });
  fs.mkdirSync(PROF, { recursive: true });
  fs.mkdirSync(SHOTS, { recursive: true });

  const server = await startDistServer();
  const portHttp = server.address().port;
  const baseUrl = `http://127.0.0.1:${portHttp}/`;

  const chrome = spawn(CHROME, [
    '--headless=new',
    '--no-sandbox',
    `--user-data-dir=${PROF}`,
    `--remote-debugging-port=${PORT_CDP}`,
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--window-size=1600,920',
    'about:blank'
  ], { stdio: 'ignore' });

  let cdp;
  try {
    const wsUrl = await waitForDevtools();
    cdp = await connectCDP(wsUrl);
    await cdp.call('Page.enable');
    await cdp.call('Runtime.enable');

    console.log('[poster] Capturing 4 zero-HUD real 3D game shots...');
    const shots = await captureGameShots(cdp, baseUrl);

    console.log('[poster] Rendering editorial poster (1200x1760 @ 2x)...');
    const html = buildPosterHtml({ ...shots, qrB64 });
    const tmpHtml = path.join(PROF, 'poster.html');
    fs.writeFileSync(tmpHtml, html, 'utf8');

    await setViewport(cdp, POSTER_W, POSTER_H, POSTER_DPR);
    await cdp.call('Page.navigate', { url: `file://${tmpHtml}` });
    await evalJs(cdp, `document.fonts.ready.then(() => new Promise(r => setTimeout(r, 300)))`);

    const { data: posterB64 } = await cdp.call('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true
    });

    const outPng = path.join(SHOTS, 'promo-poster.png');
    const outJpg = path.join(SHOTS, 'promo-poster-web.jpg');
    fs.writeFileSync(outPng, Buffer.from(posterB64, 'base64'));

    execFileSync('sips', [
      '-Z', '1800',
      '-s', 'format', 'jpeg',
      '-s', 'formatOptions', '86',
      outPng,
      '--out', outJpg
    ]);

    const pngSize = fs.statSync(outPng).size;
    const jpgSize = fs.statSync(outJpg).size;
    console.log(`[poster] Generated ${outPng} (${pngSize} bytes) and ${outJpg} (${jpgSize} bytes)`);
  } finally {
    if (cdp) cdp.close();
    chrome.kill('SIGKILL');
    server.close();
    fs.rmSync(PROF, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
