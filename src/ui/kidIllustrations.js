import { PALETTE, hexToRgba } from '../geo/palette.js';

const LOGICAL_W = 320;
const LOGICAL_H = 176;

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawEllipse(ctx, x, y, rx, ry, rot = 0, start = 0, end = Math.PI * 2) {
  ctx.beginPath();
  if (typeof ctx.ellipse === 'function') {
    ctx.ellipse(x, y, rx, ry, rot, start, end);
  } else {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.scale(rx || 1, ry || 1);
    ctx.arc(0, 0, 1, start, end);
    ctx.restore();
  }
}

function drawPill(ctx, cx, y, text, bg, fg) {
  ctx.save();
  ctx.font = 'bold 11px system-ui, sans-serif';
  const tw = ctx.measureText ? ctx.measureText(text).width : text.length * 9;
  const pw = tw + 16;
  const ph = 20;
  ctx.fillStyle = bg;
  roundRectPath(ctx, cx - pw / 2, y, pw, ph, 10);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + ph / 2 + 0.5);
  ctx.restore();
}

function drawSparkle(ctx, x, y, r, color) {
  if (r <= 0.2) return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.38;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCloud(ctx, x, y, s) {
  ctx.save();
  ctx.fillStyle = PALETTE.CLOUD;
  ctx.beginPath();
  ctx.arc(x, y, 12 * s, 0, Math.PI * 2);
  ctx.arc(x + 12 * s, y - 4 * s, 14 * s, 0, Math.PI * 2);
  ctx.arc(x + 26 * s, y, 11 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCuteEyes(ctx, x, y, happy = true) {
  ctx.save();
  ctx.fillStyle = PALETTE.UI_INK;
  if (happy) {
    ctx.beginPath();
    ctx.arc(x - 5, y, 2.1, 0, Math.PI * 2);
    ctx.arc(x + 5, y, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BROWN;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y + 2, 3.6, 0.15, Math.PI - 0.15);
    ctx.stroke();
  } else {
    ctx.strokeStyle = PALETTE.UI_INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 7, y - 2);
    ctx.lineTo(x - 3, y);
    ctx.lineTo(x - 7, y + 2);
    ctx.moveTo(x + 7, y - 2);
    ctx.lineTo(x + 3, y);
    ctx.lineTo(x + 7, y + 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y + 5, 3, Math.PI + 0.3, -0.3);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSky(ctx, h) {
  const sky = ctx.createLinearGradient?.(0, 0, 0, h);
  if (sky?.addColorStop) {
    sky.addColorStop(0, PALETTE.SKY_TOP);
    sky.addColorStop(1, PALETTE.SKY_LOW);
    ctx.fillStyle = sky;
  } else {
    ctx.fillStyle = PALETTE.SKY_LOW;
  }
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
}

function drawSplitLine(ctx, x = LOGICAL_W / 2) {
  ctx.save();
  ctx.setLineDash?.([5, 4]);
  ctx.strokeStyle = hexToRgba(PALETTE.CLOUD, 0.85);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, 10);
  ctx.lineTo(x, LOGICAL_H - 10);
  ctx.stroke();
  ctx.restore();
}

function drawWatermelon(ctx, mx, my, r = 9) {
  ctx.save();
  ctx.fillStyle = PALETTE.GREEN;
  ctx.beginPath();
  ctx.arc(mx, my, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.INK_BROWN;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(mx, my, r * 0.65, -1.1, 1.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mx, my, r * 0.65, Math.PI - 1.1, Math.PI + 1.1);
  ctx.stroke();
  ctx.restore();
}

function drawKidBuilder(ctx, bx, by, stretch, t, happy = true) {
  ctx.save();
  ctx.translate(bx, by);
  ctx.fillStyle = PALETTE.WATER;
  roundRectPath(ctx, -9, -24, 18, 22, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.SKY_WARM;
  ctx.beginPath();
  ctx.arc(0, -34, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.YELLOW;
  ctx.beginPath();
  ctx.arc(0, -38, 12, Math.PI, 0);
  ctx.fill();
  roundRectPath(ctx, -14, -40, 28, 4, 2);
  ctx.fill();
  drawCuteEyes(ctx, 1, -33, happy);

  const armLen = 10 + stretch * 22;
  const wobbleY = stretch > 0.55 ? Math.sin(t * 14) * 2.4 * stretch : 0;
  ctx.strokeStyle = PALETTE.SKY_WARM;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, -18);
  ctx.lineTo(6 + armLen, -20 + wobbleY);
  ctx.stroke();
  drawWatermelon(ctx, 12 + armLen, -22 + wobbleY, 9);
  ctx.restore();
}

function drawCuteCab(ctx, x, y, w, h, color, happy = true) {
  ctx.fillStyle = color;
  roundRectPath(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.GLASS;
  roundRectPath(ctx, x + 4, y + 4, w - 10, h - 10, 3);
  ctx.fill();
  drawCuteEyes(ctx, x + (w - 2) / 2, y + h / 2, happy);
}

// 1. exc_arm: bendy arm scoop vs straight pull
function drawExcArmScene(ctx, t, state) {
  drawSky(ctx, 130);
  drawCloud(ctx, 50 + Math.sin(t * 0.4) * 4, 28, 0.78);
  drawCloud(ctx, 250 - Math.sin(t * 0.3) * 4, 30, 0.72);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 126, LOGICAL_W, 50);
  drawSplitLine(ctx);

  drawPill(ctx, 80, 10, '弯胳膊收土 · 超有力', PALETTE.GREEN, PALETTE.CLOUD);
  drawPill(ctx, 240, 10, '伸直胳膊 · 费力抖', PALETTE.UI_WARN, PALETTE.UI_INK);

  // Left: Bent arm scoop
  const scoop = 0.5 + 0.5 * Math.sin(t * 2.2 + state.leftBounce * 3);
  ctx.save();
  ctx.translate(48, 126);
  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, -22, -10, 44, 11, 5);
  ctx.fill();
  drawCuteCab(ctx, -16, -34, 30, 23, PALETTE.YELLOW, true);
  // Bent boom + stick pulling in
  const elbowX = 24;
  const elbowY = -42 - scoop * 6;
  const tipX = 40 - scoop * 10;
  const tipY = -12 + scoop * 4;
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, -24);
  ctx.lineTo(elbowX, elbowY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  // Bucket full of dirt
  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, tipX - 6, tipY - 2, 16, 11, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.DIRT_WET;
  ctx.beginPath();
  ctx.arc(tipX + 2, tipY - 3, 7, Math.PI, 0);
  ctx.fill();
  if (state.leftBounce > 0.05) {
    drawSparkle(ctx, tipX + 6, tipY - 14, 6 * state.leftBounce, PALETTE.YELLOW_LT);
  }
  ctx.restore();

  // Right: Stretched straight arm struggling
  const shake = Math.sin(t * 16) * (1.5 + state.rightSplash * 2.5);
  ctx.save();
  ctx.translate(202, 126);
  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, -20, -10, 40, 11, 5);
  ctx.fill();
  drawCuteCab(ctx, -14, -34, 28, 23, PALETTE.YELLOW_DK, false);
  ctx.strokeStyle = PALETTE.YELLOW;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, -24);
  ctx.lineTo(78, -14 + shake);
  ctx.stroke();
  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, 74, -15 + shake, 13, 9, 2);
  ctx.fill();
  // Sweat drop
  ctx.fillStyle = PALETTE.WATER_LT;
  ctx.beginPath();
  ctx.arc(-18, -32 + Math.abs(Math.sin(t * 4)) * 5, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 2. exc_tracks: keep Phase A polished scene
function drawExcTracksScene(ctx, t, state) {
  drawSky(ctx, 125);
  drawCloud(ctx, 42 + Math.sin(t * 0.3) * 4, 28, 0.85);
  drawCloud(ctx, 240 - Math.sin(t * 0.25) * 4, 34, 0.75);

  ctx.fillStyle = PALETTE.DIRT_WET;
  ctx.fillRect(0, 122, LOGICAL_W, 54);
  ctx.fillStyle = PALETTE.RUST;
  ctx.beginPath();
  ctx.moveTo(0, 122);
  for (let x = 0; x <= LOGICAL_W; x += 16) {
    ctx.lineTo(x, 122 + Math.sin(x * 0.08 + t * 1.2) * 2);
  }
  ctx.lineTo(LOGICAL_W, 132);
  ctx.lineTo(0, 132);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.RUST_DK;
  drawEllipse(ctx, 240, 138, 46, 12);
  ctx.fill();

  drawSplitLine(ctx);
  drawPill(ctx, 80, 10, '宽铁鞋 · 稳稳走', PALETTE.GREEN, PALETTE.CLOUD);
  drawPill(ctx, 240, 10, '细鞋跟 · 陷泥里', PALETTE.UI_WARN, PALETTE.UI_INK);

  const lx = 80 + Math.sin(t * 1.5) * 20;
  const bounce = state.leftBounce > 0 ? Math.sin(state.leftBounce * Math.PI) * 9 : 0;
  const ly = 112 - bounce;

  ctx.save();
  ctx.translate(lx, ly);
  ctx.fillStyle = hexToRgba(PALETTE.INK_BROWN, 0.25);
  drawEllipse(ctx, 0, 13 + bounce, 34, 4);
  ctx.fill();

  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, -34, -2, 68, 16, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.YELLOW_DK;
  for (let i = -26; i <= 26; i += 13) ctx.fillRect(i - 3, 12, 6, 3);
  ctx.fillStyle = PALETTE.STEEL;
  for (const wx of [-22, -7, 8, 22]) {
    ctx.beginPath();
    ctx.arc(wx, 6, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  drawCuteCab(ctx, -20, -28, 38, 26, PALETTE.YELLOW, true);
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(14, -18);
  ctx.lineTo(28, -32);
  ctx.lineTo(36, -18);
  ctx.stroke();
  ctx.restore();

  const spAlpha = 0.65 + 0.35 * Math.sin(t * 4);
  drawSparkle(ctx, lx - 40, 108 - bounce, 5, hexToRgba(PALETTE.YELLOW_LT, spAlpha));
  drawSparkle(ctx, lx + 42, 102 - bounce, 4, hexToRgba(PALETTE.YELLOW_LT, spAlpha));

  const rx = 240;
  const sink = 16 + Math.sin(t * 2.8) * 3 + state.rightSplash * 8;
  ctx.save();
  ctx.translate(rx, 104 + sink);
  ctx.rotate(Math.sin(t * 4.5) * 0.08);
  drawCuteCab(ctx, -12, -32, 24, 20, PALETTE.STEEL, false);
  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, -4, -12, 8, 34, 3);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = PALETTE.RUST_DK;
  drawEllipse(ctx, 240, 141, 22, 6, 0, 0, Math.PI);
  ctx.fill();

  for (let i = 0; i < 4; i++) {
    const phase = (t * 2.2 + i * 0.25) % 1;
    const dir = i % 2 === 0 ? -1 : 1;
    const dx = rx + dir * (10 + phase * 20 + state.rightSplash * 10);
    const dy = 132 - Math.sin(phase * Math.PI) * (16 + state.rightSplash * 12);
    ctx.fillStyle = i % 2 === 0 ? PALETTE.DIRT_WET : PALETTE.RUST;
    ctx.beginPath();
    ctx.arc(dx, dy, 3.2 * (1 - phase * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
}

// 3. exc_steps: stair-step digging pit vs steep cliff
function drawExcStepsScene(ctx, t, state) {
  drawSky(ctx, 130);
  drawCloud(ctx, 64 + Math.sin(t * 0.3) * 3, 28, 0.72);
  drawSplitLine(ctx);

  drawPill(ctx, 80, 10, '小台阶挖坑 · 稳稳哒', PALETTE.GREEN, PALETTE.CLOUD);
  drawPill(ctx, 240, 10, '直直悬崖 · 易滑坡', PALETTE.UI_WARN, PALETTE.UI_INK);

  // Left: neat 3-step terrace
  ctx.fillStyle = PALETTE.DIRT_WET;
  ctx.beginPath();
  ctx.moveTo(0, 88);
  ctx.lineTo(74, 88);
  ctx.lineTo(74, 112);
  ctx.lineTo(106, 112);
  ctx.lineTo(106, 136);
  ctx.lineTo(138, 136);
  ctx.lineTo(138, 156);
  ctx.lineTo(160, 156);
  ctx.lineTo(160, LOGICAL_H);
  ctx.lineTo(0, LOGICAL_H);
  ctx.closePath();
  ctx.fill();

  // Happy excavator on top bench
  const bounce = state.leftBounce * 6;
  ctx.save();
  ctx.translate(44, 88 - bounce);
  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, -20, -9, 40, 9, 4);
  ctx.fill();
  drawCuteCab(ctx, -14, -31, 28, 21, PALETTE.YELLOW, true);
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, -22);
  ctx.lineTo(28, -32);
  ctx.lineTo(38 + Math.sin(t * 2) * 4, -8);
  ctx.stroke();
  ctx.restore();

  if (state.pulse > 0.05) {
    drawSparkle(ctx, 90, 104, 6 * state.pulse, PALETTE.YELLOW_LT);
    drawSparkle(ctx, 122, 128, 6 * state.pulse, PALETTE.YELLOW_LT);
  }

  // Right: steep straight cut crumbling pebbles
  ctx.fillStyle = PALETTE.RUST;
  ctx.beginPath();
  ctx.moveTo(160, 88);
  ctx.lineTo(234, 88);
  ctx.lineTo(234, 156);
  ctx.lineTo(320, 156);
  ctx.lineTo(320, LOGICAL_H);
  ctx.lineTo(160, LOGICAL_H);
  ctx.closePath();
  ctx.fill();

  // Worried excavator near edge
  const wobble = Math.sin(t * 8) * (0.04 + state.rightSplash * 0.08);
  ctx.save();
  ctx.translate(204, 88);
  ctx.rotate(wobble);
  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, -18, -9, 36, 9, 4);
  ctx.fill();
  drawCuteCab(ctx, -13, -30, 26, 20, PALETTE.STEEL, false);
  ctx.restore();

  // Sliding pebbles
  for (let i = 0; i < 4; i++) {
    const p = (t * 1.4 + i * 0.25) % 1;
    ctx.fillStyle = PALETTE.ROCK;
    ctx.beginPath();
    ctx.arc(238 + p * 28 + state.rightSplash * 8, 96 + p * 56, 4 - p * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 4. loa_bend: articulated waist bending vs stiff truck
function drawLoaBendScene(ctx, t, state) {
  drawSky(ctx, 42);
  ctx.fillStyle = PALETTE.CONCRETE;
  ctx.fillRect(0, 38, LOGICAL_W, LOGICAL_H - 38);
  drawSplitLine(ctx);

  drawPill(ctx, 80, 10, '腰部折弯 · 灵巧转弯', PALETTE.GREEN, PALETTE.CLOUD);
  drawPill(ctx, 240, 10, '直腰卡车 · 绕大圈', PALETTE.UI_WARN, PALETTE.UI_INK);

  // Left: top-down articulated loader bending smoothly around cone
  const bend = Math.sin(t * 2.2) * 0.48 + state.pulse * 0.25;
  ctx.save();
  ctx.translate(82, 108);
  // Swept arc guide
  ctx.strokeStyle = hexToRgba(PALETTE.GREEN, 0.55);
  ctx.lineWidth = 3;
  ctx.setLineDash?.([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 36, 36, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.setLineDash?.([]);

  // Rear half
  ctx.save();
  ctx.rotate(-bend * 0.55);
  ctx.fillStyle = PALETTE.YELLOW_DK;
  roundRectPath(ctx, -14, 2, 28, 28, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.ASPHALT;
  ctx.fillRect(-19, 8, 5, 14);
  ctx.fillRect(14, 8, 5, 14);
  ctx.restore();

  // Front half
  ctx.save();
  ctx.rotate(bend * 0.75);
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, -14, -30, 28, 28, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.ASPHALT;
  ctx.fillRect(-19, -22, 5, 14);
  ctx.fillRect(14, -22, 5, 14);
  // Bucket
  ctx.fillStyle = PALETTE.STEEL;
  roundRectPath(ctx, -18, -40, 36, 10, 3);
  ctx.fill();
  ctx.restore();

  // Glowing center waist hinge
  ctx.fillStyle = PALETTE.YELLOW_LT;
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.INK_BROWN;
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Right: stiff long truck forced into wide arc
  const ang = Math.sin(t * 1.5) * 0.22;
  ctx.save();
  ctx.translate(242, 108);
  ctx.strokeStyle = hexToRgba(PALETTE.UI_WARN, 0.7);
  ctx.lineWidth = 3;
  ctx.setLineDash?.([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 44, 58, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.setLineDash?.([]);

  ctx.rotate(ang);
  ctx.fillStyle = PALETTE.STEEL;
  roundRectPath(ctx, -14, -36, 28, 68, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.ASPHALT;
  for (const wy of [-26, 16]) {
    ctx.fillRect(-19, wy, 5, 13);
    ctx.fillRect(14, wy, 5, 13);
  }
  ctx.restore();
}

// 5. loa_belly: hugging heavy load low vs high wobble
function drawLoaBellyScene(ctx, t, state) {
  drawSky(ctx, 132);
  drawCloud(ctx, 148 + Math.sin(t * 0.35) * 5, 28, 0.75);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 132, LOGICAL_W, 44);
  drawSplitLine(ctx);

  drawPill(ctx, 80, 10, '低低抱肚子 · 稳稳跑', PALETTE.GREEN, PALETTE.CLOUD);
  drawPill(ctx, 240, 10, '举高高 · 摇摇晃晃', PALETTE.UI_WARN, PALETTE.UI_INK);

  // Left: Loader hugging bucket low
  const runX = 72 + Math.sin(t * 2) * 14;
  ctx.save();
  ctx.translate(runX, 132 - state.leftBounce * 6);
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, -26, -34, 44, 24, 6);
  ctx.fill();
  drawCuteCab(ctx, -20, -48, 22, 16, PALETTE.YELLOW_LT, true);
  ctx.fillStyle = PALETTE.ASPHALT;
  for (const wx of [-16, 10]) {
    ctx.beginPath();
    ctx.arc(wx, -8, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Low hugged arm & bucket
  ctx.strokeStyle = PALETTE.YELLOW_DK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(8, -24);
  ctx.lineTo(28, -14);
  ctx.stroke();
  ctx.fillStyle = PALETTE.STEEL;
  roundRectPath(ctx, 24, -19, 18, 12, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.ROCK;
  ctx.beginPath();
  ctx.arc(33, -20, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Right: Loader raising heavy bucket high & wobbling
  const wobble = Math.sin(t * 6.5) * (0.1 + state.rightSplash * 0.08);
  ctx.save();
  ctx.translate(238, 132);
  ctx.rotate(wobble);
  ctx.fillStyle = PALETTE.YELLOW_DK;
  roundRectPath(ctx, -24, -34, 42, 24, 6);
  ctx.fill();
  drawCuteCab(ctx, -18, -48, 22, 16, PALETTE.STEEL, false);
  ctx.fillStyle = PALETTE.ASPHALT;
  for (const wx of [-15, 10]) {
    ctx.beginPath();
    ctx.arc(wx, -8, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.YELLOW;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(8, -26);
  ctx.lineTo(24, -74);
  ctx.stroke();
  ctx.fillStyle = PALETTE.STEEL;
  roundRectPath(ctx, 18, -86, 18, 12, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.ROCK;
  ctx.beginPath();
  ctx.arc(27, -87, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 6. loa_vrun: V-shape shuttle between dirt pile and dump truck
function drawLoaVrunScene(ctx, t, state) {
  drawSky(ctx, 46);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 42, LOGICAL_W, LOGICAL_H - 42);
  drawPill(ctx, 160, 10, 'V字小折返 · 少绕路快装车', PALETTE.GREEN, PALETTE.CLOUD);

  // Dirt pile top-left
  ctx.fillStyle = PALETTE.RUST;
  ctx.beginPath();
  ctx.arc(62, 74, 28, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = PALETTE.UI_INK;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('土堆', 62, 68);

  // Dump truck top-right
  ctx.fillStyle = PALETTE.WATER;
  roundRectPath(ctx, 226, 48, 56, 28, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.CLOUD;
  ctx.fillText('大卡车', 254, 65);

  // Bright V path
  const vx = 160;
  const vy = 148;
  ctx.save();
  ctx.setLineDash?.([6, 5]);
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(76, 80);
  ctx.lineTo(vx, vy);
  ctx.lineTo(240, 80);
  ctx.stroke();
  ctx.restore();

  // Animated loader shuttling on V
  const speed = 1.6 + state.pulse * 1.4;
  const phase = (t * speed) % 4;
  let lx = vx;
  let ly = vy;
  if (phase < 1) {
    lx = 160 - (160 - 82) * phase;
    ly = vy - (vy - 86) * phase;
  } else if (phase < 2) {
    const k = phase - 1;
    lx = 82 + (160 - 82) * k;
    ly = 86 + (vy - 86) * k;
  } else if (phase < 3) {
    const k = phase - 2;
    lx = 160 + (236 - 160) * k;
    ly = vy - (vy - 86) * k;
  } else {
    const k = phase - 3;
    lx = 236 - (236 - 160) * k;
    ly = 86 + (vy - 86) * k;
  }

  ctx.save();
  ctx.translate(lx, ly);
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, -16, -12, 32, 22, 6);
  ctx.fill();
  drawCuteEyes(ctx, 0, -2, true);
  ctx.restore();

  if (state.pulse > 0.05) {
    drawSparkle(ctx, lx, ly - 20, 6 * state.pulse, PALETTE.YELLOW_LT);
  }
}

// 7. drl_sand: gentle swirl in sand vs rough slam
function drawDrlSandScene(ctx, t, state) {
  drawSky(ctx, 64);
  ctx.fillStyle = PALETTE.SKY_WARM;
  ctx.fillRect(0, 64, LOGICAL_W, 112);
  drawSplitLine(ctx);

  drawPill(ctx, 80, 10, '轻轻转 · 沙墙不塌', PALETTE.GREEN, PALETTE.CLOUD);
  drawPill(ctx, 240, 10, '猛砸晃 · 沙子塌下来', PALETTE.UI_WARN, PALETTE.UI_INK);

  // Left: neat hole & gentle swirling spiral
  ctx.fillStyle = PALETTE.RUST_DK;
  roundRectPath(ctx, 62, 64, 36, 94, 4);
  ctx.fill();
  const spin = t * 5 + state.pulse * 4;
  ctx.strokeStyle = PALETTE.STEEL;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(80, 38);
  ctx.lineTo(80, 146);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 2.5;
  for (let y = 78; y < 142; y += 14) {
    const dx = Math.sin(spin + y * 0.2) * 10;
    ctx.beginPath();
    ctx.moveTo(80 - 11, y);
    ctx.lineTo(80 + dx, y + 7);
    ctx.lineTo(80 + 11, y + 10);
    ctx.stroke();
  }

  // Right: jerky drill + collapsing sand
  const jit = Math.sin(t * 18) * (3 + state.rightSplash * 3);
  ctx.fillStyle = PALETTE.RUST_DK;
  ctx.beginPath();
  ctx.moveTo(208, 64);
  ctx.lineTo(272, 64);
  ctx.lineTo(256, 156);
  ctx.lineTo(224, 156);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.IRON;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(240 + jit, 40);
  ctx.lineTo(240 + jit, 144);
  ctx.stroke();
  // Falling sand drops
  for (let i = 0; i < 6; i++) {
    const p = (t * 2 + i * 0.17) % 1;
    const sx = i % 2 === 0 ? 216 + p * 14 : 264 - p * 14;
    ctx.fillStyle = PALETTE.DIRT_DRY;
    ctx.beginPath();
    ctx.arc(sx, 72 + p * 74, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 8. drl_collar: steel collar ring holding pit mouth
function drawDrlCollarScene(ctx, t, state) {
  drawSky(ctx, 68);
  drawCloud(ctx, 56 + Math.sin(t * 0.3) * 4, 28, 0.72);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 68, LOGICAL_W, 34);
  ctx.fillStyle = PALETTE.RUST;
  ctx.fillRect(0, 102, LOGICAL_W, 74);

  drawPill(ctx, 160, 10, '大铁护筒像围脖 · 锁住松软洞口', PALETTE.YELLOW, PALETTE.UI_INK);

  // Borehole
  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, 134, 68, 52, 98, 4);
  ctx.fill();

  // Steel collar sleeve protecting top mouth
  const glow = 1 + state.pulse * 0.15;
  ctx.save();
  ctx.translate(160, 86);
  ctx.scale(glow, 1);
  ctx.fillStyle = PALETTE.STEEL;
  roundRectPath(ctx, -32, -24, 64, 46, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.YELLOW;
  ctx.fillRect(-32, -24, 64, 7);
  ctx.fillStyle = PALETTE.GLASS;
  roundRectPath(ctx, -22, -14, 44, 34, 3);
  ctx.fill();
  ctx.restore();

  // Drill kelly bar inside collar
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(160, 36);
  ctx.lineTo(160, 152);
  ctx.stroke();

  // Cute pebbles bouncing harmlessly off collar sides
  for (const dir of [-1, 1]) {
    const p = (t * 1.6 + (dir > 0 ? 0.4 : 0)) % 1;
    ctx.fillStyle = PALETTE.ROCK;
    ctx.beginPath();
    ctx.arc(160 + dir * (36 + p * 12), 78 - Math.sin(p * Math.PI) * 10, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.pulse > 0.05) {
    drawSparkle(ctx, 124, 72, 6 * state.pulse, PALETTE.YELLOW_LT);
    drawSparkle(ctx, 196, 72, 6 * state.pulse, PALETTE.YELLOW_LT);
  }
}

// 9. drl_lift: lifting spiral bit to dump mud
function drawDrlLiftScene(ctx, t, state) {
  drawSky(ctx, 108);
  drawCloud(ctx, 252, 30, 0.72);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 108, LOGICAL_W, 68);
  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, 76, 108, 48, 60, 4);
  ctx.fill();

  drawPill(ctx, 160, 10, '提上来转一转 · 甩出泥土堆', PALETTE.GREEN, PALETTE.CLOUD);

  // Drill mast + cab
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, 30, 82, 36, 26, 5);
  ctx.fill();
  drawCuteEyes(ctx, 48, 95, true);
  ctx.fillStyle = PALETTE.STEEL;
  ctx.fillRect(96, 36, 8, 72);

  // Lifting & spinning bucket
  const cycle = (t * 0.8 + state.pulse) % 2;
  const liftY = cycle < 1 ? 128 - cycle * 66 : 62 + (cycle - 1) * 66;
  const spinX = cycle > 0.75 && cycle < 1.3 ? Math.sin(t * 24) * 5 : 0;

  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(100, 38);
  ctx.lineTo(100 + spinX, liftY);
  ctx.stroke();
  ctx.fillStyle = PALETTE.YELLOW_DK;
  roundRectPath(ctx, 86 + spinX, liftY, 28, 22, 4);
  ctx.fill();

  // Spoil mud pile & flung mud balls
  ctx.fillStyle = PALETTE.RUST;
  ctx.beginPath();
  ctx.arc(236, 114, 34, Math.PI, 0);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const p = (t * 1.8 + i * 0.25) % 1;
    const mx = 114 + p * 108;
    const my = 72 - Math.sin(p * Math.PI) * 26 + p * 26;
    ctx.fillStyle = PALETTE.DIRT_WET;
    ctx.beginPath();
    ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 10. gar_press: big tummy press squashing boxes 2:1
function drawGarPressScene(ctx, t, state) {
  drawSky(ctx, 132);
  drawCloud(ctx, 52, 28, 0.75);
  ctx.fillStyle = PALETTE.CONCRETE;
  ctx.fillRect(0, 132, LOGICAL_W, 44);
  drawPill(ctx, 160, 10, '大肚子推板压一压 · 2车变1车', PALETTE.GREEN, PALETTE.CLOUD);

  const press = 0.5 + 0.5 * Math.sin(t * 2.2 + state.pulse * 3);
  const plateX = 96 + press * 84;

  // Truck body cutaway
  ctx.fillStyle = PALETTE.GREEN;
  roundRectPath(ctx, 74, 48, 178, 70, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.UI_INK;
  roundRectPath(ctx, 84, 58, 158, 50, 6);
  ctx.fill();

  // Cab on left
  drawCuteCab(ctx, 32, 68, 42, 46, PALETTE.CLOUD, true);
  ctx.fillStyle = PALETTE.ASPHALT;
  for (const wx of [54, 196, 226]) {
    ctx.beginPath();
    ctx.arc(wx, 124, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Push plate inside
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, plateX - 10, 60, 12, 46, 3);
  ctx.fill();

  // Fluffy boxes getting squashed to half width!
  const boxAreaW = 236 - plateX;
  const cols = 4;
  const bw = Math.max(8, (boxAreaW - 10) / cols);
  for (let i = 0; i < cols; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.SKY_WARM : PALETTE.DIRT_DRY;
    roundRectPath(ctx, plateX + 6 + i * bw, 68, bw - 3, 36, 3);
    ctx.fill();
  }

  if (press > 0.85 || state.pulse > 0.1) {
    drawSparkle(ctx, 256, 62, 6, PALETTE.YELLOW_LT);
  }
}

// 11. gar_box: ribbed green box locking juice inside
function drawGarBoxScene(ctx, t, state) {
  drawSky(ctx, 134);
  drawCloud(ctx, 244, 28, 0.72);
  ctx.fillStyle = PALETTE.CONCRETE;
  ctx.fillRect(0, 134, LOGICAL_W, 42);
  drawPill(ctx, 160, 10, '肋骨绿箱紧锁门 · 汤汁不漏出', PALETTE.GREEN, PALETTE.CLOUD);

  // Ribbed green sealed hopper
  ctx.fillStyle = PALETTE.GREEN;
  roundRectPath(ctx, 64, 54, 184, 68, 10);
  ctx.fill();
  // Strengthening ribs
  ctx.fillStyle = PALETTE.YELLOW_DK;
  for (let rx = 86; rx <= 220; rx += 32) {
    roundRectPath(ctx, rx, 52, 8, 72, 3);
    ctx.fill();
  }
  // Cutaway window showing droplets bouncing safely inside
  ctx.fillStyle = PALETTE.GLASS;
  roundRectPath(ctx, 98, 66, 112, 44, 6);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const dx = 114 + i * 24 + Math.sin(t * 3 + i) * 5;
    const dy = 88 + Math.cos(t * 4 + i * 1.4) * 10;
    ctx.fillStyle = PALETTE.WATER_LT;
    ctx.beginPath();
    ctx.arc(dx, dy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tightly sealed rear door & lock badge
  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, 240, 62, 10, 56, 4);
  ctx.fill();
  const lockScale = 1 + state.pulse * 0.25;
  ctx.save();
  ctx.translate(256, 88);
  ctx.scale(lockScale, lockScale);
  ctx.fillStyle = PALETTE.YELLOW_LT;
  roundRectPath(ctx, -9, -7, 18, 14, 4);
  ctx.fill();
  ctx.restore();

  // Happy flower outside staying clean
  ctx.fillStyle = PALETTE.YELLOW;
  ctx.beginPath();
  ctx.arc(288, 116, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.GREEN;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(288, 122);
  ctx.lineTo(288, 134);
  ctx.stroke();
}

// 12. gar_brake: heavy truck braking early before stop line
function drawGarBrakeScene(ctx, t, state) {
  drawSky(ctx, 118);
  drawCloud(ctx, 64, 28, 0.72);
  ctx.fillStyle = PALETTE.ASPHALT;
  ctx.fillRect(0, 118, LOGICAL_W, 58);

  // Stop line on right
  ctx.fillStyle = PALETTE.YELLOW_LT;
  ctx.fillRect(272, 118, 6, 58);
  drawPill(ctx, 160, 10, '满载重量大 · 提前刹车稳停线前', PALETTE.UI_WARN, PALETTE.UI_INK);

  // Truck driving & braking early smoothly
  const cycle = (t * 0.55 + state.pulse) % 2;
  const easeOut = 1 - Math.pow(1 - Math.min(1, cycle), 2.5);
  const tx = 58 + easeOut * 145;
  const braking = cycle > 0.35 && cycle < 1.15;

  ctx.save();
  ctx.translate(tx, 116);
  ctx.fillStyle = PALETTE.GREEN;
  roundRectPath(ctx, -46, -42, 68, 32, 6);
  ctx.fill();
  drawCuteCab(ctx, 22, -34, 28, 24, PALETTE.CLOUD, true);
  ctx.fillStyle = PALETTE.ASPHALT;
  for (const wx of [-32, 0, 34]) {
    ctx.beginPath();
    ctx.arc(wx, -4, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glowing red-orange brake tail lights
  if (braking) {
    ctx.fillStyle = PALETTE.UI_WARN;
    ctx.beginPath();
    ctx.arc(-47, -18, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Early braking zone dashed arrows
  ctx.save();
  ctx.setLineDash?.([5, 4]);
  ctx.strokeStyle = PALETTE.YELLOW;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(118, 146);
  ctx.lineTo(268, 146);
  ctx.stroke();
  ctx.restore();
}

// 13. rol_vib: buzzing drum shaking pebbles tight
function drawRolVibScene(ctx, t, state) {
  drawSky(ctx, 104);
  drawCloud(ctx, 246, 26, 0.72);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 104, LOGICAL_W, 72);
  drawPill(ctx, 160, 10, '大铁轮嗡嗡抖 · 小石子挤紧紧', PALETTE.YELLOW, PALETTE.UI_INK);

  // Vibrating steel drum with spinning eccentric weight inside
  const vib = Math.sin(t * 28) * (2.2 + state.pulse * 2.5);
  ctx.save();
  ctx.translate(160, 82 + vib);
  ctx.fillStyle = PALETTE.STEEL;
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.IRON;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  const ang = t * 14;
  ctx.fillStyle = PALETTE.YELLOW_LT;
  ctx.beginPath();
  ctx.arc(Math.cos(ang) * 11, Math.sin(ang) * 11, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Vibration ripples
  for (let i = 0; i < 3; i++) {
    const p = (t * 2.2 + i * 0.33) % 1;
    ctx.strokeStyle = hexToRgba(PALETTE.YELLOW, 1 - p);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(160, 114, 16 + p * 44, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  // Pebbles packing snugly downward
  const pack = Math.min(1, 0.5 + state.pulse * 0.5);
  for (let i = 0; i < 10; i++) {
    const px = 88 + i * 16;
    const py = 136 + (i % 2) * (10 - pack * 5) + Math.sin(t * 20 + i) * 1.2;
    ctx.fillStyle = i % 2 === 0 ? PALETTE.ROCK : PALETTE.ROCK_DK;
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 14. rol_cushion: rubber pillows protecting smiling cab
function drawRolCushionScene(ctx, t, state) {
  drawSky(ctx, 134);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 134, LOGICAL_W, 42);
  drawPill(ctx, 160, 10, '黑橡胶软枕头 · 挡住震动护司机', PALETTE.GREEN, PALETTE.CLOUD);

  const shake = Math.sin(t * 26) * (3 + state.pulse * 3);
  // Vibrating lower drum
  ctx.fillStyle = PALETTE.STEEL;
  ctx.beginPath();
  ctx.arc(160, 114 + shake, 22, 0, Math.PI * 2);
  ctx.fill();

  // 3 Bouncy black rubber cushions absorbing shake
  for (const cx of [132, 160, 188]) {
    ctx.fillStyle = PALETTE.ASPHALT;
    roundRectPath(ctx, cx - 10, 84 + shake * 0.35, 20, 12, 5);
    ctx.fill();
    ctx.strokeStyle = PALETTE.YELLOW_LT;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Calm smiling cab staying rock-steady on top!
  drawCuteCab(ctx, 130, 44, 60, 38, PALETTE.YELLOW, true);
  // Little full tea cup on cab roof staying level
  ctx.fillStyle = PALETTE.CLOUD;
  roundRectPath(ctx, 154, 34, 12, 9, 2);
  ctx.fill();
}

// 15. rol_crack: 4-6 passes smooth vs 8+ passes cracks
function drawRolCrackScene(ctx, t, state) {
  drawSky(ctx, 114);
  drawCloud(ctx, 84, 28, 0.72);
  drawSplitLine(ctx);

  drawPill(ctx, 80, 10, '压4~6遍 · 平平光溜溜', PALETTE.GREEN, PALETTE.CLOUD);
  drawPill(ctx, 240, 10, '压8遍以上 · 压出裂缝', PALETTE.UI_WARN, PALETTE.UI_INK);

  // Left: smooth glossy road
  ctx.fillStyle = PALETTE.ASPHALT;
  ctx.fillRect(0, 114, 160, 62);
  const rx = 80 + Math.sin(t * 1.8) * 32;
  ctx.save();
  ctx.translate(rx, 114);
  ctx.fillStyle = PALETTE.STEEL;
  ctx.beginPath();
  ctx.arc(-14, -12, 12, 0, Math.PI * 2);
  ctx.fill();
  drawCuteCab(ctx, -4, -34, 26, 20, PALETTE.YELLOW, true);
  ctx.restore();
  drawSparkle(ctx, 44, 134, 5 + state.leftBounce * 4, PALETTE.YELLOW_LT);

  // Right: over-rolled cracked road
  ctx.fillStyle = PALETTE.ROCK_DK;
  ctx.fillRect(160, 114, 160, 62);
  const pulse = 0.7 + 0.3 * Math.sin(t * 5) + state.rightSplash * 0.5;
  ctx.strokeStyle = PALETTE.UI_WARN;
  ctx.lineWidth = 2.4 * Math.min(1.5, pulse);
  ctx.beginPath();
  ctx.moveTo(192, 120);
  ctx.lineTo(212, 136);
  ctx.lineTo(202, 154);
  ctx.moveTo(256, 118);
  ctx.lineTo(244, 138);
  ctx.lineTo(268, 158);
  ctx.stroke();

  ctx.save();
  ctx.translate(240 + Math.sin(t * 12) * 2, 114);
  ctx.fillStyle = PALETTE.STEEL;
  ctx.beginPath();
  ctx.arc(-14, -12, 12, 0, Math.PI * 2);
  ctx.fill();
  drawCuteCab(ctx, -4, -34, 26, 20, PALETTE.YELLOW_DK, false);
  ctx.restore();
}

// 16. crn_melon: short-arm vs long-arm holding watermelon
function drawCrnMelonScene(ctx, t, state) {
  drawSky(ctx, 134);
  drawCloud(ctx, 154, 28, 0.75);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 134, LOGICAL_W, 42);
  drawSplitLine(ctx);

  drawPill(ctx, 80, 10, '近近抱西瓜 · 轻松省力', PALETTE.GREEN, PALETTE.CLOUD);
  drawPill(ctx, 240, 10, '伸远拎西瓜 · 重得直抖', PALETTE.UI_WARN, PALETTE.UI_INK);

  const pulseScale = state.pulse * 0.1;
  drawKidBuilder(ctx, 56, 134 - state.leftBounce * 6, 0.08 + pulseScale, t, true);
  drawKidBuilder(ctx, 204, 134, 0.95, t, false);
}

// 17. crn_legs: keep Phase A polished scene
function drawCrnLegsScene(ctx, t, state) {
  drawSky(ctx, 134);
  drawCloud(ctx, 118 + Math.sin(t * 0.35) * 5, 28, 0.8);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 134, LOGICAL_W, 42);
  ctx.fillStyle = PALETTE.CONCRETE;
  ctx.fillRect(10, 134, LOGICAL_W - 20, 12);

  const stretch = state.userToggled
    ? state.stretched
      ? 1
      : 0
    : 0.5 - 0.5 * Math.cos(t * 1.4);

  drawKidBuilder(ctx, 54, 134, stretch, t, stretch < 0.55);
  drawPill(
    ctx,
    68,
    10,
    stretch > 0.55 ? '伸直胳膊好累呀' : '抱紧西瓜更省力',
    stretch > 0.55 ? PALETTE.UI_WARN : PALETTE.GREEN,
    stretch > 0.55 ? PALETTE.UI_INK : PALETTE.CLOUD
  );

  const cx = 228;
  const cy = 134;
  const legSpread = 38 + state.pulse * 4;
  ctx.save();
  for (const dir of [-1, 1]) {
    for (const row of [0, 1]) {
      const ox = cx + dir * (legSpread - row * 12);
      const oy = cy + row * 4;
      ctx.strokeStyle = PALETTE.IRON;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx + dir * 16, cy - 12);
      ctx.lineTo(ox, oy - 3);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.YELLOW;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + dir * 22, cy - 9);
      ctx.lineTo(ox - dir * 5, oy - 5);
      ctx.stroke();
      ctx.fillStyle = PALETTE.STEEL;
      roundRectPath(ctx, ox - 8, oy - 4, 16, 5, 2);
      ctx.fill();
    }
  }
  ctx.restore();

  if (state.pulse > 0.05) {
    drawSparkle(ctx, cx - legSpread, cy - 8, 6 * state.pulse, PALETTE.YELLOW_LT);
    drawSparkle(ctx, cx + legSpread, cy - 8, 6 * state.pulse, PALETTE.YELLOW_LT);
  }

  ctx.fillStyle = PALETTE.YELLOW_DK;
  roundRectPath(ctx, cx - 28, cy - 19, 56, 10, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.ASPHALT;
  for (const wx of [cx - 18, cx, cx + 18]) {
    ctx.beginPath();
    ctx.arc(wx, cy - 8, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  drawCuteCab(ctx, cx - 18, cy - 42, 34, 22, PALETTE.YELLOW, true);

  const tipX = cx + 44;
  const tipY = cy - 78;
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 8, cy - 36);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  const sway = Math.sin(t * 2) * 2.5;
  ctx.strokeStyle = PALETTE.IRON;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX + sway, tipY + 26);
  ctx.stroke();

  ctx.fillStyle = PALETTE.STEEL;
  roundRectPath(ctx, tipX + sway - 14, tipY + 26, 28, 9, 3);
  ctx.fill();
  drawPill(ctx, 228, 10, '4条大铁腿稳稳站住！', PALETTE.YELLOW, PALETTE.UI_INK);
}

// 18. crn_sway: gentle swing settling calmly vs wild pendulum
function drawCrnSwayScene(ctx, t, state) {
  drawSky(ctx, 134);
  drawCloud(ctx, 152, 28, 0.72);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 134, LOGICAL_W, 42);
  drawSplitLine(ctx);

  drawPill(ctx, 80, 10, '慢慢停一停 · 吊物稳稳落', PALETTE.GREEN, PALETTE.CLOUD);
  drawPill(ctx, 240, 10, '急转猛停 · 晃成大秋千', PALETTE.UI_WARN, PALETTE.UI_INK);

  // Left: calm gentle micro sway
  const calmAng = Math.sin(t * 1.6) * (0.04 + state.leftBounce * 0.04);
  ctx.save();
  ctx.translate(80, 44);
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-26, 12);
  ctx.lineTo(0, 0);
  ctx.stroke();
  ctx.rotate(calmAng);
  ctx.strokeStyle = PALETTE.IRON;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 56);
  ctx.stroke();
  ctx.fillStyle = PALETTE.STEEL;
  roundRectPath(ctx, -16, 56, 32, 12, 3);
  ctx.fill();
  ctx.restore();

  // Right: wild big pendulum swing
  const wildAng = Math.sin(t * 4.2) * (0.48 + state.rightSplash * 0.18);
  ctx.save();
  ctx.translate(240, 44);
  ctx.strokeStyle = PALETTE.YELLOW_DK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-26, 12);
  ctx.lineTo(0, 0);
  ctx.stroke();
  ctx.rotate(wildAng);
  ctx.strokeStyle = PALETTE.IRON;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 56);
  ctx.stroke();
  ctx.fillStyle = PALETTE.UI_WARN;
  roundRectPath(ctx, -16, 56, 32, 12, 3);
  ctx.fill();
  ctx.restore();
}

// 19. mix_drum: spinning drum keeps mix smooth vs stopped clump
function drawMixDrumScene(ctx, t, state) {
  drawSky(ctx, 134);
  ctx.fillStyle = PALETTE.CONCRETE;
  ctx.fillRect(0, 134, LOGICAL_W, 42);
  drawSplitLine(ctx);
  drawPill(ctx, 80, 10, '一直转圈 · 均匀顺滑', PALETTE.GREEN, PALETTE.CLOUD);
  drawPill(ctx, 240, 10, '停太久 · 变成硬石块', PALETTE.UI_WARN, PALETTE.UI_INK);

  // Left spinning drum
  ctx.save();
  ctx.translate(80, 95);
  ctx.fillStyle = PALETTE.UI_TEXT;
  ctx.beginPath();
  ctx.ellipse(0, 0, 36, 24, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.YELLOW;
  ctx.lineWidth = 4;
  const phase = (t * 2.4 + state.leftBounce * 2) % 1;
  ctx.beginPath();
  ctx.moveTo(-24 + phase * 36, -18);
  ctx.lineTo(-10 + phase * 36, 18);
  ctx.stroke();
  drawCuteCab(ctx, 36, -8, 22, 22, PALETTE.YELLOW, true);
  ctx.restore();

  // Right stopped clump drum
  ctx.save();
  ctx.translate(240, 95);
  ctx.fillStyle = PALETTE.ROCK;
  ctx.beginPath();
  ctx.ellipse(0, 0, 36, 24, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ROCK_DK;
  roundRectPath(ctx, -16, -8, 22, 16, 4);
  ctx.fill();
  drawCuteCab(ctx, 36, -8, 22, 22, PALETTE.YELLOW_DK, false);
  ctx.restore();
}

// 20. mix_reverse: forward mixes inside vs reverse spirals concrete out
function drawMixReverseScene(ctx, t, state) {
  drawSky(ctx, 134);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 134, LOGICAL_W, 42);
  drawSplitLine(ctx);
  drawPill(ctx, 80, 10, '正转 · 往里搅拌', PALETTE.WATER, PALETTE.CLOUD);
  drawPill(ctx, 240, 10, '反转 · 螺旋吐料', PALETTE.YELLOW, PALETTE.UI_INK);

  for (const [cx, rev] of [[80, false], [240, true]]) {
    ctx.save();
    ctx.translate(cx, 96);
    ctx.fillStyle = PALETTE.UI_TEXT;
    roundRectPath(ctx, -32, -20, 56, 36, 14);
    ctx.fill();
    ctx.strokeStyle = rev ? PALETTE.UI_WARN : PALETTE.GREEN;
    ctx.lineWidth = 3;
    const shift = ((t * (rev ? 18 : -18) + (rev ? state.rightSplash * 12 : state.leftBounce * 12)) % 18 + 18) % 18;
    for (let x = -22 + shift; x <= 14; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, -14);
      ctx.lineTo(x + 6, 12);
      ctx.stroke();
    }
    if (rev) {
      ctx.fillStyle = PALETTE.CONCRETE;
      ctx.beginPath();
      ctx.arc(34, 14 + Math.abs(Math.sin(t * 5)) * 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// 21. mix_chute: swinging chute guides concrete into foundation pit
function drawMixChuteScene(ctx, t, state) {
  drawSky(ctx, 128);
  ctx.fillStyle = PALETTE.DIRT_WET;
  ctx.fillRect(0, 128, LOGICAL_W, 48);
  drawPill(ctx, 160, 10, '长长铁滑梯 · 精准送进地基洞', PALETTE.YELLOW, PALETTE.UI_INK);

  ctx.fillStyle = PALETTE.UI_INK;
  roundRectPath(ctx, 185, 128, 76, 42, 4);
  ctx.fill();
  const swing = Math.sin(t * 2 + state.leftBounce * 2) * 8;
  ctx.strokeStyle = PALETTE.YELLOW;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(140, 88);
  ctx.lineTo(220 + swing, 126);
  ctx.stroke();

  ctx.fillStyle = PALETTE.CONCRETE;
  ctx.fillRect(190, 144, 66, 22);
  ctx.fillStyle = PALETTE.UI_TEXT;
  roundRectPath(ctx, 64, 58, 78, 46, 16);
  ctx.fill();
  drawCuteCab(ctx, 36, 74, 30, 34, PALETTE.YELLOW, true);
}

// 22. dmp_hoist: telescopic cylinder tilts dump bed into a sand slide
function drawDmpHoistScene(ctx, t, state) {
  drawSky(ctx, 134);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 134, LOGICAL_W, 42);
  drawPill(ctx, 160, 10, '大力铁柱顶高高 · 金沙哗啦滑下来', PALETTE.YELLOW, PALETTE.UI_INK);

  const ang = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.8 + state.leftBounce * 2));
  ctx.save();
  ctx.translate(155, 120);
  drawCuteCab(ctx, -64, -22, 34, 34, PALETTE.YELLOW, true);
  ctx.fillStyle = PALETTE.IRON;
  ctx.fillRect(-58, 4, 96, 10);
  // Telescopic cylinder
  ctx.strokeStyle = PALETTE.STEEL;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-26, 4);
  ctx.lineTo(-26, -Math.sin(ang) * 58 - 10);
  ctx.stroke();

  ctx.save();
  ctx.translate(30, 0);
  ctx.rotate(ang);
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, -78, -32, 82, 30, 4);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = PALETTE.YELLOW_LT;
  ctx.beginPath();
  ctx.moveTo(188 - 155, 14);
  ctx.lineTo(232 - 155, 14);
  ctx.lineTo(210 - 155, -8 - ang * 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// 23. dmp_slope: level flat tipping vs tilted tip danger
function drawDmpSlopeScene(ctx, t, state) {
  drawSky(ctx, 134);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 134, LOGICAL_W, 42);
  drawSplitLine(ctx);
  drawPill(ctx, 80, 10, '平地停稳 · 安心卸沙', PALETTE.GREEN, PALETTE.CLOUD);
  drawPill(ctx, 240, 10, '边跑边拐 · 摇摇欲倒', PALETTE.UI_WARN, PALETTE.UI_INK);

  ctx.save();
  ctx.translate(80, 114);
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, -30, -34, 48, 24, 4);
  ctx.fill();
  drawCuteCab(ctx, -46, -24, 22, 22, PALETTE.YELLOW, true);
  ctx.restore();

  const wobble = Math.sin(t * 7 + state.rightSplash * 3) * 0.22;
  ctx.save();
  ctx.translate(240, 114);
  ctx.rotate(wobble);
  ctx.fillStyle = PALETTE.UI_WARN;
  roundRectPath(ctx, -30, -48, 48, 24, 4);
  ctx.fill();
  drawCuteCab(ctx, -46, -24, 22, 22, PALETTE.YELLOW_DK, false);
  ctx.restore();
}

// 24. dmp_relay: loader + dump truck relay at sand yard
function drawDmpRelayScene(ctx, t, state) {
  drawSky(ctx, 134);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 134, LOGICAL_W, 42);
  drawPill(ctx, 160, 10, '装沙接力 · 护顶铁檐守安全', PALETTE.YELLOW, PALETTE.UI_INK);

  // Golden sand bunker on left
  ctx.fillStyle = PALETTE.YELLOW_LT;
  ctx.beginPath();
  ctx.moveTo(18, 134);
  ctx.lineTo(54, 88);
  ctx.lineTo(96, 134);
  ctx.closePath();
  ctx.fill();

  // Loader scoop arc
  const lift = Math.abs(Math.sin(t * 1.8 + state.leftBounce * 2)) * 22;
  drawCuteCab(ctx, 98, 92, 28, 28, PALETTE.YELLOW, true);
  ctx.strokeStyle = PALETTE.YELLOW_DK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(118, 106);
  ctx.lineTo(150, 96 - lift);
  ctx.stroke();

  // Dump truck with cab rock shield
  drawCuteCab(ctx, 224, 92, 28, 28, PALETTE.YELLOW, true);
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, 158, 86, 62, 34, 4);
  ctx.fill();
  ctx.fillRect(216, 82, 24, 6);
}

const SCENES = {
  exc_arm: drawExcArmScene,
  exc_tracks: drawExcTracksScene,
  exc_steps: drawExcStepsScene,
  loa_bend: drawLoaBendScene,
  loa_belly: drawLoaBellyScene,
  loa_vrun: drawLoaVrunScene,
  drl_sand: drawDrlSandScene,
  drl_collar: drawDrlCollarScene,
  drl_lift: drawDrlLiftScene,
  gar_press: drawGarPressScene,
  gar_box: drawGarBoxScene,
  gar_brake: drawGarBrakeScene,
  rol_vib: drawRolVibScene,
  rol_cushion: drawRolCushionScene,
  rol_crack: drawRolCrackScene,
  crn_melon: drawCrnMelonScene,
  crn_legs: drawCrnLegsScene,
  crn_sway: drawCrnSwayScene,
  mix_drum: drawMixDrumScene,
  mix_reverse: drawMixReverseScene,
  mix_chute: drawMixChuteScene,
  dmp_hoist: drawDmpHoistScene,
  dmp_slope: drawDmpSlopeScene,
  dmp_relay: drawDmpRelayScene
};

const INTERACT_MSGS = {
  exc_arm: [
    '收紧弯胳膊像掰手腕一样，一铲下去力量超大！',
    '哎呀！胳膊伸太直啦，挖远处的土就会摇晃没劲儿！'
  ],
  exc_tracks: [
    '咔嚓咔嚓！宽宽大铁鞋把重量铺开，踩软泥稳稳不陷脚！',
    '扑通！鞋底太细压强太大，一脚就陷进泥坑里啦！'
  ],
  exc_steps: [
    '一层一层挖成小台阶，挖掘机站在上面稳稳当当！',
    '直直的悬崖土壁容易滚石子，不能这样陡着挖哦！'
  ],
  loa_bend: ['扭扭腰部转轴！前后轮走同心弧线，小场地也能灵巧拐弯！'],
  loa_belly: [
    '把大石头抱在肚子前面低低跑，重心低最稳啦！',
    '举得太高就像头顶大西瓜跑，歪一点就要晃倒啦！'
  ],
  loa_vrun: ['沿着V字来回小跑！少转圈多省油，装满大卡车超快！'],
  drl_sand: [
    '在沙层里轻轻旋挖，沙墙乖乖站稳不塌方！',
    '猛砸乱晃会让沙粒哗啦啦往下掉，一定要稳住转速！'
  ],
  drl_collar: ['咔嗒套上大铁护筒，就像给洞口戴了结实小围脖！'],
  drl_lift: ['螺旋钻头提上来转两圈，把泥土干净甩到土堆上！'],
  gar_press: ['呼哧——大肚子推板一压，松松的纸盒立刻压扁成一半！'],
  gar_box: ['看这些强壮的绿箱小肋骨！还能紧紧锁住汤汁不洒一路！'],
  gar_brake: ['装满垃圾车好重呀，看见路口提前轻踩刹车才稳妥！'],
  rol_vib: ['大铁轮里面有偏心小转锤，嗡嗡震动把小石子摇进缝隙！'],
  rol_cushion: ['黑橡胶软枕头挡住震动，驾驶室稳稳的，杯里的水都不洒！'],
  rol_crack: [
    '压4到6遍最合适，路面平平光溜溜！',
    '压8遍以上就过头啦，压太死反而会把路面震裂！'
  ],
  crn_melon: ['抱紧西瓜靠身前最省力！吊车伸短臂就能拎更重的东西！'],
  crn_legs: [
    '伸直胳膊拎西瓜好累！大吊车伸长臂时更要先撑好四条大铁腿！',
    '咔嗒！抱紧西瓜省力多啦，四条大铁腿也牢牢撑住地面！'
  ],
  crn_sway: [
    '慢慢转弯停一停等摇晃消散，钢梁就能精准落位！',
    '猛地急转急停，挂钩就会像大秋千一样乱荡很危险！'
  ],
  mix_drum: [
    '搅拌罐咕噜咕噜一直转，水泥沙子永远水润润不结块！',
    '停下来太久不管它，水泥会硬化成大石头再也倒不出啦！'
  ],
  mix_reverse: [
    '正转往罐子深处使劲搅拌，怎么晃都拌得匀匀的！',
    '反转过来，螺旋叶片就像大滑梯一样把混凝土送出来！'
  ],
  mix_chute: ['左右摇摆长滑梯，就像喂小鸟一样精准浇筑地基！'],
  dmp_hoist: ['嘶——大力铁柱顶起大货斗，金黄沙子哗啦啦滑出山坡！'],
  dmp_slope: [
    '停在平平的地面上举斗卸沙，车身稳稳的像小山！',
    '举着高高货斗快跑急拐弯，头重脚轻差点要侧倒啦！'
  ],
  dmp_relay: ['装载机铲沙、运沙车装满，驾驶室还有铁护檐保护超安全！']
};

export function startKidIllustration(canvas, illustrationId, { onInteract } = {}) {
  if (!canvas) return { dispose: () => {} };
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return { dispose: () => {} };

  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
  canvas.width = LOGICAL_W * dpr;
  canvas.height = LOGICAL_H * dpr;

  let disposed = false;
  let rafId = 0;
  const startT = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const state = {
    leftBounce: 0,
    rightSplash: 0,
    userToggled: false,
    stretched: false,
    pulse: 0
  };
  const drawScene = SCENES[illustrationId] || drawExcTracksScene;

  function drawFrame(nowMs) {
    if (disposed) return;
    const t = ((nowMs || 0) - startT) / 1000;
    state.leftBounce = Math.max(0, state.leftBounce - 0.035);
    state.rightSplash = Math.max(0, state.rightSplash - 0.03);
    state.pulse = Math.max(0, state.pulse - 0.03);

    ctx.save();
    ctx.setTransform?.(1, 0, 0, 1, 0, 0);
    ctx.scale?.(dpr, dpr);
    drawScene(ctx, t, state);
    ctx.restore();
  }

  function tick(now) {
    if (disposed) return;
    drawFrame(now);
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }
  }

  function handleClick(e) {
    if (disposed) return;
    if (typeof window !== 'undefined') window.EM?.audio?.playClick?.();
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, width: LOGICAL_W };
    const cx = e?.clientX ?? rect.left + LOGICAL_W / 4;
    const lx = ((cx - rect.left) / (rect.width || LOGICAL_W)) * LOGICAL_W;
    const msgs = INTERACT_MSGS[illustrationId] || INTERACT_MSGS.exc_tracks;

    if (illustrationId === 'crn_legs') {
      state.userToggled = true;
      state.stretched = !state.stretched;
      state.pulse = 1;
      onInteract?.(state.stretched ? msgs[0] : msgs[1]);
    } else if (msgs.length > 1) {
      if (lx < LOGICAL_W / 2) {
        state.leftBounce = 1;
        state.pulse = 1;
        onInteract?.(msgs[0]);
      } else {
        state.rightSplash = 1;
        state.pulse = 1;
        onInteract?.(msgs[1]);
      }
    } else {
      state.leftBounce = 1;
      state.pulse = 1;
      onInteract?.(msgs[0]);
    }
  }

  canvas.addEventListener?.('click', handleClick);
  drawFrame(startT);
  if (typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(tick);
  }

  return {
    dispose() {
      disposed = true;
      if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      rafId = 0;
      canvas.removeEventListener?.('click', handleClick);
    }
  };
}
