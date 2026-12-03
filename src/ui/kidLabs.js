import { PALETTE, hexToRgba } from '../geo/palette.js';

const LAB_W = 300;
const LAB_H = 185;

const TIER_META = {
  safe: { label: '😊 稳稳的', colorVar: 'var(--green)' },
  warn: { label: '😰 晃晃悠悠', colorVar: 'var(--yellow)' },
  danger: { label: '⚠️ 快停下', colorVar: 'var(--ui-warn)' }
};

function clampNum(val, min, max, def, decimals = 0) {
  if (val === undefined || val === null || val === '') return def;
  const n = Number(val);
  if (!Number.isFinite(n)) return def;
  const c = Math.max(min, Math.min(max, n));
  return decimals === 0 ? Math.round(c) : +c.toFixed(decimals);
}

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

function drawLabSky(ctx, groundY = 144) {
  const sky = ctx.createLinearGradient?.(0, 0, 0, groundY);
  if (sky?.addColorStop) {
    sky.addColorStop(0, PALETTE.SKY_TOP);
    sky.addColorStop(1, PALETTE.SKY_LOW);
    ctx.fillStyle = sky;
  } else {
    ctx.fillStyle = PALETTE.SKY_LOW;
  }
  ctx.fillRect(0, 0, LAB_W, LAB_H);

  ctx.fillStyle = PALETTE.CLOUD;
  ctx.beginPath();
  ctx.arc(52, 30, 11, 0, Math.PI * 2);
  ctx.arc(64, 27, 13, 0, Math.PI * 2);
  ctx.arc(76, 30, 10, 0, Math.PI * 2);
  ctx.fill();
}

function drawCabFace(ctx, x, y, tier, lightMode = false) {
  ctx.fillStyle = lightMode ? PALETTE.UI_INK : PALETTE.CLOUD;
  ctx.beginPath();
  ctx.arc(x - 3.5, y - 2, 1.8, 0, Math.PI * 2);
  ctx.arc(x + 3.5, y - 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lightMode ? PALETTE.INK_BROWN : PALETTE.YELLOW_LT;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (tier === 'safe') {
    ctx.arc(x, y, 3, 0.2, Math.PI - 0.2);
  } else if (tier === 'warn') {
    ctx.moveTo(x - 2.5, y + 2);
    ctx.lineTo(x + 2.5, y + 2);
  } else {
    ctx.arc(x, y + 3, 2.8, Math.PI + 0.2, -0.2);
  }
  ctx.stroke();
}

function drawDangerHalo(ctx, x, y, r, t, tier) {
  if (tier !== 'danger') return;
  const pulse = 0.24 + 0.22 * Math.sin(t * 10);
  ctx.fillStyle = hexToRgba(PALETTE.UI_WARN, pulse);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawMeterBar(ctx, x, y, w, ratio, tier, text) {
  ctx.fillStyle = PALETTE.UI_INK;
  roundRectPath(ctx, x, y, w, 14, 6);
  ctx.fill();
  const fillColor =
    tier === 'safe' ? PALETTE.GREEN : tier === 'warn' ? PALETTE.YELLOW : PALETTE.UI_WARN;
  ctx.fillStyle = fillColor;
  roundRectPath(ctx, x + 2, y + 2, Math.max(8, (w - 4) * Math.max(0, Math.min(1, ratio))), 10, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.CLOUD;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + w / 2, y + 25);
}

export function evalCraneKidLab(val) {
  const dist = Math.max(8, Math.min(36, Math.round(Number(val) || 15)));
  const rated = 480 / Math.max(6, dist);
  const pct = Math.round((12 / rated) * 100);
  if (pct < 55) {
    return {
      dist,
      rated: +rated.toFixed(1),
      pct,
      tier: 'safe',
      ...TIER_META.safe,
      voice: `胳膊伸出${dist}米，大吊车站得稳稳的，轻松拎起大重物！`
    };
  }
  if (pct < 75) {
    return {
      dist,
      rated: +rated.toFixed(1),
      pct,
      tier: 'warn',
      ...TIER_META.warn,
      voice: `胳膊伸到${dist}米啦，大吊车有点晃晃悠悠，小心别再伸远咯！`
    };
  }
  return {
    dist,
    rated: +rated.toFixed(1),
    pct,
    tier: 'danger',
    ...TIER_META.danger,
    voice: `哎呀！胳膊伸到${dist}米太远啦，快停下收回来，不然要往前栽倒啦！`
  };
}

export function evalKidLab(machId, val) {
  if (machId === 'exc') {
    const v = clampNum(val, 2.0, 5.5, 3.6, 1);
    const force = +(336 / Math.max(1.5, v)).toFixed(1);
    const tier = v <= 3.6 ? 'safe' : v < 4.7 ? 'warn' : 'danger';
    const hint =
      tier === 'safe'
        ? '大力挖土'
        : tier === 'warn'
          ? '胳膊伸远力气变小'
          : '伸太远挖不动啦';
    const voice =
      tier === 'safe'
        ? `挖土伸出${v}米，弯起胳膊大力挖土，力气足足的！`
        : tier === 'warn'
          ? `伸到${v}米啦，胳膊伸远力气变小，有点晃晃悠悠咯！`
          : `哎呀！伸到${v}米太远啦，快停下，伸太远挖不动啦！`;
    return { machId, val: v, force, tier, ...TIER_META[tier], summary: `${hint} · 力气 ${force}`, voice };
  }
  if (machId === 'loa') {
    const v = clampNum(val, 0.4, 3.4, 1.4, 1);
    const margin = Math.max(0, Math.round(100 - (v / 3.4) * 58));
    const tier = v <= 1.6 ? 'safe' : v < 2.5 ? 'warn' : 'danger';
    const voice =
      tier === 'safe'
        ? `铲斗举在${v}米低低抱着，重心稳稳的，跑起来超安心！`
        : tier === 'warn'
          ? `铲斗举到${v}米有点高啦，车子晃晃悠悠要慢点开哦！`
          : `快停下！铲斗举到${v}米太高啦，快放低抱在肚子前！`;
    return { machId, val: v, margin, tier, ...TIER_META[tier], summary: `稳稳余额 ${margin}%`, voice };
  }
  if (machId === 'drl') {
    const v = clampNum(val, 6, 36, 16, 0);
    const risk = Math.min(100, Math.max(0, Math.round((v - 12) * 3.8)));
    const tier = risk <= 25 ? 'safe' : risk <= 55 ? 'warn' : 'danger';
    const voice =
      tier === 'safe'
        ? `钻头每分钟转${v}圈，轻轻旋进沙层里，孔壁稳稳不塌方！`
        : tier === 'warn'
          ? `转到${v}圈有点快啦，沙粒在晃动，小心别塌孔咯！`
          : `快停下！转太快到${v}圈啦，沙子哗啦啦往下掉，要塌孔啦！`;
    return { machId, val: v, risk, tier, ...TIER_META[tier], summary: `塌孔风险 ${risk}%`, voice };
  }
  if (machId === 'gar') {
    const v = clampNum(val, 0, 12, 6.0, 1);
    const raw = +(v * 2).toFixed(1);
    const brakeM = +(4.2 + v * 0.75).toFixed(1);
    const tier = v <= 6 ? 'safe' : v < 9 ? 'warn' : 'danger';
    const voice =
      tier === 'safe'
        ? `装进${v}方压扁垃圾，相当于原来${raw}方，刹车距离${brakeM}米稳稳停住！`
        : tier === 'warn'
          ? `已经装了${v}方啦，车变重刹车需要${brakeM}米，要提前踩刹车哦！`
          : `快停下！装满${v}方太重啦，刹车要${brakeM}米，千万早早减速！`;
    return {
      machId,
      val: v,
      raw,
      brakeM,
      tier,
      ...TIER_META[tier],
      summary: `压前 ${raw}方 · 刹车 ${brakeM}米`,
      voice
    };
  }
  if (machId === 'rol') {
    const v = clampNum(val, 1, 10, 4, 0);
    const comp = Math.min(99, Math.round(52 + v * 8.2));
    const tier = v <= 6 ? 'safe' : v === 7 ? 'warn' : 'danger';
    const voice =
      tier === 'safe'
        ? `已经压了${v}遍，密实度达到${comp}%，路面平平光溜溜！`
        : tier === 'warn'
          ? `压到第${v}遍啦，路面已经很紧实，再多压就要开裂咯！`
          : `快停下！压到${v}遍过头啦，压太死会把路面震出裂缝！`;
    return { machId, val: v, comp, tier, ...TIER_META[tier], summary: `密实度 ${comp}%`, voice };
  }
  if (machId === 'mix') {
    const v = clampNum(val, 0, 60, 12, 0);
    const slump = Math.max(20, Math.round(180 - v * 2.5));
    const tier = v <= 15 ? 'safe' : v <= 35 ? 'warn' : 'danger';
    const voice =
      tier === 'safe'
        ? `才停转${v}分钟，混凝土还湿润顺滑，一浇就流进地基啦！`
        : tier === 'warn'
          ? `停转${v}分钟有点变干稠啦，赶紧转起大梨子罐子拌一拌！`
          : `快停下！停转${v}分钟水泥快结成大硬块啦，必须立刻高速搅拌！`;
    return { machId, val: v, slump, tier, ...TIER_META[tier], summary: `流动度 ${slump}`, voice };
  }
  if (machId === 'dmp') {
    const v = clampNum(val, 5, 55, 32, 0);
    const stability = Math.max(10, Math.round(100 - Math.max(0, v - 25) * 2.4));
    const tier = v <= 38 ? 'safe' : v <= 46 ? 'warn' : 'danger';
    const voice =
      tier === 'safe'
        ? `货斗举到${v}度，站在平地上稳稳当当，金沙顺滑梯哗啦倒出来！`
        : tier === 'warn'
          ? `举到${v}度好高呀，千万别在斜坡或拐弯时继续往高顶哦！`
          : `快停下！举到${v}度太高太斜啦，头重脚轻要晃倒啦！`;
    return { machId, val: v, stability, tier, ...TIER_META[tier], summary: `稳稳指数 ${stability}%`, voice };
  }
  const v = clampNum(val, 8, 32, 15, 0);
  const res = evalCraneKidLab(v);
  return { ...res, machId: 'crn', val: res.dist, summary: `稳度占 ${res.pct}% · 可吊 ${res.rated}吨` };
}

function drawExcLabCanvas(ctx, t, cur) {
  drawLabSky(ctx, 144);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 144, LAB_W, 41);
  ctx.fillStyle = PALETTE.DIRT_WET;
  ctx.fillRect(160, 140, 130, 14);

  const norm = (cur.val - 2.0) / 3.5;
  const cx = 66;
  const cy = 144;
  drawDangerHalo(ctx, cx + 12, cy - 24, 46, t, cur.tier);

  const vib = cur.tier === 'danger' ? Math.sin(t * 16) * 2.5 : cur.tier === 'warn' ? Math.sin(t * 8) * 1.2 : 0;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, -28, -12, 56, 12, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, -20, -38, 36, 25, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.GLASS;
  roundRectPath(ctx, -14, -34, 18, 14, 3);
  ctx.fill();
  drawCabFace(ctx, -5, -26, cur.tier, false);

  const elbowX = 32 + norm * 32;
  const elbowY = -58 + norm * 16;
  const tipX = 48 + norm * 124;
  const tipY = -6 + vib;
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, -28);
  ctx.lineTo(elbowX, elbowY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.fillStyle = PALETTE.IRON;
  roundRectPath(ctx, tipX - 6, tipY - 3, 16, 11, 3);
  ctx.fill();
  ctx.restore();

  drawMeterBar(ctx, 182, 16, 104, cur.force / 168, cur.tier, `挖土力气 ${cur.force}`);
  ctx.fillStyle = PALETTE.UI_INK;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`伸出 ${cur.val} 米`, 150, 174);
}

function drawLoaLabCanvas(ctx, t, cur) {
  drawLabSky(ctx, 144);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 144, LAB_W, 41);

  const norm = (cur.val - 0.4) / 3.0;
  const cx = 132;
  const cy = 144;
  drawDangerHalo(ctx, cx, cy - 36, 48, t, cur.tier);

  const tilt =
    cur.tier === 'danger'
      ? 0.14 + Math.sin(t * 10) * 0.04
      : cur.tier === 'warn'
        ? Math.sin(t * 5.5) * 0.045
        : 0;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, -34, -36, 56, 26, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.YELLOW_LT;
  roundRectPath(ctx, -22, -54, 26, 18, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.GLASS;
  roundRectPath(ctx, -18, -50, 18, 12, 3);
  ctx.fill();
  drawCabFace(ctx, -9, -43, cur.tier, false);
  ctx.fillStyle = PALETTE.ASPHALT;
  for (const wx of [-22, 12]) {
    ctx.beginPath();
    ctx.arc(wx, -9, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  const bucketY = -14 - norm * 88;
  ctx.strokeStyle = PALETTE.YELLOW_DK;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(14, -28);
  ctx.lineTo(44, bucketY + 4);
  ctx.stroke();
  ctx.fillStyle = PALETTE.STEEL;
  roundRectPath(ctx, 40, bucketY - 6, 22, 14, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.ROCK;
  ctx.beginPath();
  ctx.arc(51, bucketY - 7, 8, Math.PI, 0);
  ctx.fill();
  ctx.restore();

  drawMeterBar(ctx, 182, 16, 104, cur.margin / 100, cur.tier, `稳稳余额 ${cur.margin}%`);
  ctx.fillStyle = PALETTE.UI_INK;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`举高 ${cur.val} 米`, 150, 174);
}

function drawDrlLabCanvas(ctx, t, cur) {
  drawLabSky(ctx, 78);
  ctx.fillStyle = PALETTE.SKY_WARM;
  ctx.fillRect(0, 78, LAB_W, 107);

  drawDangerHalo(ctx, 118, 112, 52, t, cur.tier);

  // Borehole widening slightly when risk is high
  const cave = cur.tier === 'danger' ? 14 : cur.tier === 'warn' ? 5 : 0;
  ctx.fillStyle = PALETTE.RUST_DK;
  ctx.beginPath();
  ctx.moveTo(96 - cave, 78);
  ctx.lineTo(140 + cave, 78);
  ctx.lineTo(132, 162);
  ctx.lineTo(104, 162);
  ctx.closePath();
  ctx.fill();

  // Drill mast + cab
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, 46, 52, 38, 26, 5);
  ctx.fill();
  drawCabFace(ctx, 65, 65, cur.tier, true);
  ctx.fillStyle = PALETTE.STEEL;
  ctx.fillRect(114, 18, 8, 60);

  // Spinning auger at speed matching rpm
  const spin = t * (cur.val * 0.35);
  const jit = cur.tier === 'danger' ? Math.sin(t * 18) * 3 : 0;
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(118 + jit, 28);
  ctx.lineTo(118 + jit, 152);
  ctx.stroke();

  ctx.strokeStyle = PALETTE.STEEL;
  ctx.lineWidth = 2.5;
  for (let y = 86; y < 150; y += 14) {
    const dx = Math.sin(spin + y * 0.25) * 10;
    ctx.beginPath();
    ctx.moveTo(108 + jit, y);
    ctx.lineTo(118 + dx + jit, y + 6);
    ctx.lineTo(128 + jit, y + 10);
    ctx.stroke();
  }

  if (cur.tier !== 'safe') {
    const drops = cur.tier === 'danger' ? 6 : 2;
    for (let i = 0; i < drops; i++) {
      const p = (t * 2.2 + i * 0.16) % 1;
      const sx = i % 2 === 0 ? 96 + p * 12 : 140 - p * 12;
      ctx.fillStyle = PALETTE.DIRT_DRY;
      ctx.beginPath();
      ctx.arc(sx, 82 + p * 68, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawMeterBar(ctx, 182, 16, 104, cur.risk / 100, cur.tier, `塌孔风险 ${cur.risk}%`);
  ctx.fillStyle = PALETTE.UI_INK;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`转速 ${cur.val} 转/分`, 150, 176);
}

function drawGarLabCanvas(ctx, t, cur) {
  drawLabSky(ctx, 134);
  ctx.fillStyle = PALETTE.ASPHALT;
  ctx.fillRect(0, 134, LAB_W, 51);

  const norm = cur.val / 12;
  const tx = 44 + norm * 86;
  drawDangerHalo(ctx, tx + 32, 102, 46, t, cur.tier);

  // Stop line on right
  ctx.fillStyle = PALETTE.YELLOW_LT;
  ctx.fillRect(262, 134, 5, 51);

  ctx.save();
  ctx.translate(tx, 132);
  ctx.fillStyle = PALETTE.GREEN;
  roundRectPath(ctx, -20, -48, 76, 36, 7);
  ctx.fill();
  ctx.fillStyle = PALETTE.UI_INK;
  roundRectPath(ctx, -12, -41, 60, 22, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.SKY_WARM;
  roundRectPath(ctx, -10, -39, Math.max(0, 56 * norm), 18, 3);
  ctx.fill();

  ctx.fillStyle = PALETTE.CLOUD;
  roundRectPath(ctx, 56, -38, 28, 26, 5);
  ctx.fill();
  drawCabFace(ctx, 70, -25, cur.tier, true);
  ctx.fillStyle = PALETTE.ASPHALT;
  for (const wx of [-6, 38, 68]) {
    ctx.beginPath();
    ctx.arc(wx, -5, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Braking distance bar
  const bEnd = Math.min(286, tx + 68 + cur.brakeM * 7);
  ctx.strokeStyle = cur.tier === 'danger' ? PALETTE.UI_WARN : PALETTE.YELLOW_LT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(tx + 68, 152);
  ctx.lineTo(bEnd, 152);
  ctx.stroke();

  drawMeterBar(ctx, 178, 16, 108, norm, cur.tier, `原来体积 ${cur.raw} 方`);
  ctx.fillStyle = PALETTE.CLOUD;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`装 ${cur.val} 方 · 刹车需 ${cur.brakeM} 米`, 150, 174);
}

function drawRolLabCanvas(ctx, t, cur) {
  drawLabSky(ctx, 128);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 128, LAB_W, 57);

  // Pavement strip
  ctx.fillStyle = cur.tier === 'danger' ? PALETTE.ROCK_DK : PALETTE.ASPHALT;
  ctx.fillRect(14, 128, 272, 22);

  // Cracks appear at 8+ passes
  if (cur.tier === 'danger') {
    ctx.strokeStyle = PALETTE.UI_WARN;
    ctx.lineWidth = 2.2;
    for (const cx of [70, 150, 224]) {
      ctx.beginPath();
      ctx.moveTo(cx, 130);
      ctx.lineTo(cx + 10, 139);
      ctx.lineTo(cx + 3, 149);
      ctx.stroke();
    }
  }

  const rx = 148 + Math.sin(t * 2.1) * 76;
  drawDangerHalo(ctx, rx, 104, 42, t, cur.tier);
  ctx.save();
  ctx.translate(rx, 128);
  const vib = Math.sin(t * 24) * 1.4;
  ctx.fillStyle = PALETTE.STEEL;
  ctx.beginPath();
  ctx.arc(-18, -14 + vib, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, -6, -40, 34, 26, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.GLASS;
  roundRectPath(ctx, 0, -36, 20, 14, 3);
  ctx.fill();
  drawCabFace(ctx, 10, -29, cur.tier, false);
  ctx.fillStyle = PALETTE.ASPHALT;
  ctx.beginPath();
  ctx.arc(18, -9, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawMeterBar(ctx, 178, 16, 108, cur.comp / 100, cur.tier, `密实度 ${cur.comp}%`);
  ctx.fillStyle = PALETTE.UI_INK;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`碾压 ${cur.val} 遍`, 150, 174);
}

function drawCraneLabCanvas(ctx, t, evalRes) {
  drawLabSky(ctx, 140);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 144, LAB_W, 41);
  ctx.fillStyle = PALETTE.CONCRETE;
  ctx.fillRect(10, 144, LAB_W - 20, 10);

  const norm = (evalRes.dist - 8) / 28;
  const cx = 74;
  const cy = 144;
  const tipX = 116 + norm * 140;
  const tipY = 48 + norm * 18;

  ctx.strokeStyle = PALETTE.STEEL;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 16, 166);
  ctx.lineTo(tipX, 166);
  ctx.stroke();
  ctx.fillStyle = PALETTE.UI_INK;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`伸长 ${evalRes.dist} 米`, (cx + 16 + tipX) / 2, 179);

  drawDangerHalo(ctx, cx + 18, cy - 28, 48, t, evalRes.tier);

  let tilt = 0;
  if (evalRes.tier === 'warn') tilt = Math.sin(t * 5.2) * 0.045;
  else if (evalRes.tier === 'danger') tilt = 0.13 + Math.sin(t * 10) * 0.038;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  for (const dir of [-1, 1]) {
    const ox = dir * 34;
    ctx.strokeStyle = PALETTE.IRON;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(dir * 14, -12);
    ctx.lineTo(ox, -2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.STEEL;
    roundRectPath(ctx, ox - 7, -3, 14, 4, 2);
    ctx.fill();
  }

  ctx.fillStyle = PALETTE.YELLOW_DK;
  roundRectPath(ctx, -28, -18, 56, 10, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.ASPHALT;
  for (const wx of [-17, 0, 17]) {
    ctx.beginPath();
    ctx.arc(wx, -7, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, -18, -41, 34, 23, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.GLASS;
  roundRectPath(ctx, -13, -37, 17, 13, 3);
  ctx.fill();
  drawCabFace(ctx, -4.5, -30, evalRes.tier, false);

  const localTipX = tipX - cx;
  const localTipY = tipY - cy;
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, -34);
  ctx.lineTo(localTipX, localTipY);
  ctx.stroke();

  const sway = evalRes.tier === 'safe' ? Math.sin(t * 2) * 2 : Math.sin(t * 6.5) * 5;
  ctx.strokeStyle = PALETTE.IRON;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(localTipX, localTipY);
  ctx.lineTo(localTipX + sway, localTipY + 34);
  ctx.stroke();

  const wx = localTipX + sway;
  const wy = localTipY + 44;
  ctx.fillStyle = PALETTE.GREEN;
  ctx.beginPath();
  ctx.arc(wx, wy, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.INK_BROWN;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(wx, wy, 7, -1.1, 1.1);
  ctx.stroke();
  ctx.restore();
}

function drawMixLabCanvas(ctx, t, cur) {
  drawLabSky(ctx, 140);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 140, LAB_W, LAB_H - 140);

  drawDangerHalo(ctx, 112, 92, 48, t, cur.tier);
  ctx.save();
  ctx.translate(112, 96);
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, -64, 4, 42, 34, 6);
  ctx.fill();
  ctx.fillStyle = cur.tier === 'danger' ? PALETTE.ROCK_DK : PALETTE.UI_TEXT;
  ctx.beginPath();
  ctx.ellipse(6, -8, 38, 24, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.YELLOW;
  ctx.lineWidth = 4;
  const spd = cur.tier === 'safe' ? 3 : cur.tier === 'warn' ? 1.1 : 0;
  const shift = ((t * spd * 14) % 24 + 24) % 24;
  ctx.beginPath();
  ctx.moveTo(-14 + shift * 0.7, -26);
  ctx.lineTo(-4 + shift * 0.7, 10);
  ctx.stroke();
  drawCabFace(ctx, -44, 20, cur.tier, true);
  ctx.restore();
  drawMeterBar(ctx, 182, 16, 104, cur.slump / 180, cur.tier, `流动度 ${cur.slump}`);
}

function drawDmpLabCanvas(ctx, t, cur) {
  drawLabSky(ctx, 140);
  ctx.fillStyle = PALETTE.DIRT_DRY;
  ctx.fillRect(0, 140, LAB_W, LAB_H - 140);

  const ang = (cur.val * Math.PI) / 180;
  drawDangerHalo(ctx, 118, 92, 50, t, cur.tier);
  ctx.save();
  ctx.translate(116, 128);
  const wobble = cur.tier === 'danger' ? Math.sin(t * 9) * 0.08 : 0;
  ctx.rotate(wobble);
  ctx.fillStyle = PALETTE.YELLOW;
  roundRectPath(ctx, -66, -34, 34, 30, 5);
  ctx.fill();
  drawCabFace(ctx, -50, -18, cur.tier, true);
  ctx.fillStyle = PALETTE.IRON;
  ctx.fillRect(-64, -4, 104, 8);
  ctx.save();
  ctx.translate(32, -4);
  ctx.rotate(ang);
  ctx.fillStyle = PALETTE.YELLOW_LT;
  roundRectPath(ctx, -68, -28, 72, 26, 4);
  ctx.fill();
  ctx.restore();
  ctx.restore();
  drawMeterBar(ctx, 182, 16, 104, cur.stability / 100, cur.tier, `稳稳指数 ${cur.stability}%`);
}

const LAB_CFG = {
  exc: {
    title: '挖掘机伸胳膊挖土实验',
    paramLabel: '挖土伸多远：',
    unit: '米',
    min: 2.0,
    max: 5.5,
    step: 0.1,
    def: 3.6,
    minHint: '近：曲臂有力气',
    maxHint: '远：伸太长挖不动',
    draw: drawExcLabCanvas
  },
  loa: {
    title: '装载机抱高高稳度实验',
    paramLabel: '铲斗举多高：',
    unit: '米',
    min: 0.4,
    max: 3.4,
    step: 0.1,
    def: 1.4,
    minHint: '低：抱肚子最稳',
    maxHint: '高：举高高易晃',
    draw: drawLoaLabCanvas
  },
  drl: {
    title: '旋挖钻机沙层钻孔实验',
    paramLabel: '钻头转多快：',
    unit: '转/分',
    min: 6,
    max: 36,
    step: 1,
    def: 16,
    minHint: '慢：轻轻转不塌',
    maxHint: '快：沙子哗啦塌',
    draw: drawDrlLabCanvas
  },
  gar: {
    title: '垃圾车压实与刹车实验',
    paramLabel: '装进多少垃圾：',
    unit: '方',
    min: 0,
    max: 12,
    step: 0.5,
    def: 6.0,
    minHint: '轻：刹车距离短',
    maxHint: '重：提前踩刹车',
    draw: drawGarLabCanvas
  },
  rol: {
    title: '压路机压实遍数实验',
    paramLabel: '来回压几遍：',
    unit: '遍',
    min: 1,
    max: 10,
    step: 1,
    def: 4,
    minHint: '少：再压压紧实',
    maxHint: '多：过头会压裂',
    draw: drawRolLabCanvas
  },
  crn: {
    title: '大吊车拎西瓜实验',
    paramLabel: '伸胳膊远近：',
    unit: '米',
    min: 8,
    max: 32,
    step: 1,
    def: 15,
    minHint: '近：抱紧更稳',
    maxHint: '远：伸太长会晃哦',
    draw: drawCraneLabCanvas
  },
  mix: {
    title: '搅拌车防结块实验',
    paramLabel: '停转多长时间：',
    unit: '分钟',
    min: 0,
    max: 60,
    step: 2,
    def: 12,
    minHint: '短：不停转动最顺滑',
    maxHint: '久：水泥变硬块',
    draw: drawMixLabCanvas
  },
  dmp: {
    title: '运沙车举斗倾角实验',
    paramLabel: '货斗举多高：',
    unit: '度',
    min: 5,
    max: 55,
    step: 1,
    def: 32,
    minHint: '低：稳稳装沙出发',
    maxHint: '高：太斜注意防翻',
    draw: drawDmpLabCanvas
  }
};

export function renderKidLab(container, machId, { val, onChange, onSpeak } = {}) {
  const cfg = LAB_CFG[machId];
  if (!container || !cfg) return false;

  let cur = evalKidLab(machId, val ?? cfg.def);
  let lastTier = cur.tier;
  const readVal = (c) => (machId === 'crn' ? c.dist : c.val);

  container.innerHTML = `
    <div class="sd-card">
      <div class="sd-row">
        <strong style="font-size:15px;color:var(--yellow-lt)">${cfg.title}</strong>
        <span class="sd-tag">萌娃实验</span>
      </div>
      <canvas id="sd-kid-lab-cv" width="300" height="185" style="width:100%;height:auto;border:2px solid var(--steel);border-radius:8px;display:block"></canvas>
      <div id="sd-kid-lab-lamp" style="padding:10px 12px;border-radius:8px;text-align:center;font-size:18px;font-weight:900;color:var(--ui-ink);background:${cur.colorVar};border:2px solid var(--ink-brown)">${cur.label}</div>
      <div class="sd-row" style="font-size:15px;font-weight:700">
        <span>${cfg.paramLabel}</span>
        <strong id="sd-kid-lab-dist" style="color:var(--yellow-lt)">${readVal(cur)} ${cfg.unit}</strong>
      </div>
      <div id="sd-kid-lab-summary" style="font-size:12px;color:var(--yellow-lt);font-weight:700;text-align:right">${cur.summary || ''}</div>
      <input id="sd-kid-lab-slider" class="sd-kid-range" type="range" min="${cfg.min}" max="${cfg.max}" step="${cfg.step}" value="${readVal(cur)}" />
      <div class="sd-row" style="font-size:12px;opacity:0.85">
        <span>${cfg.minHint}</span>
        <span>${cfg.maxHint}</span>
      </div>
      <button id="sd-kid-lab-speak" type="button" class="sd-btn is-active" style="padding:10px 12px;font-size:15px;border-radius:8px">🔊 听听结果</button>
    </div>`;

  const cv = container.querySelector?.('#sd-kid-lab-cv');
  const lampEl = container.querySelector?.('#sd-kid-lab-lamp');
  const distEl = container.querySelector?.('#sd-kid-lab-dist');
  const summaryEl = container.querySelector?.('#sd-kid-lab-summary');
  const sliderEl = container.querySelector?.('#sd-kid-lab-slider');
  const speakBtn = container.querySelector?.('#sd-kid-lab-speak');

  const ctx = cv?.getContext?.('2d');
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
  if (cv && ctx) {
    cv.width = LAB_W * dpr;
    cv.height = LAB_H * dpr;
  }

  let disposed = false;
  let rafId = 0;
  const startT = typeof performance !== 'undefined' ? performance.now() : Date.now();

  function drawFrame(nowMs) {
    if (disposed || !ctx) return;
    const t = ((nowMs || 0) - startT) / 1000;
    ctx.save();
    ctx.setTransform?.(1, 0, 0, 1, 0, 0);
    ctx.scale?.(dpr, dpr);
    cfg.draw(ctx, t, cur);
    ctx.restore();
  }

  function tick(now) {
    if (disposed) return;
    drawFrame(now);
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }
  }

  function triggerSpeak(keyPrefix) {
    if (typeof window !== 'undefined') window.EM?.audio?.cancelVoice?.();
    const key = `${keyPrefix}:${machId}:${cur.tier}:${Date.now()}`;
    if (typeof onSpeak === 'function') {
      onSpeak(cur.voice, { pri: 2, key });
    } else if (typeof window !== 'undefined') {
      window.EM?.audio?.speak?.(cur.voice, { pri: 2, key });
    }
  }

  if (sliderEl) {
    sliderEl.oninput = (e) => {
      const nv = Number(e.target.value);
      cur = evalKidLab(machId, nv);
      const dispVal = readVal(cur);
      if (distEl) distEl.textContent = `${dispVal} ${cfg.unit}`;
      if (summaryEl) summaryEl.textContent = cur.summary || '';
      if (lampEl) {
        lampEl.textContent = cur.label;
        lampEl.style.background = cur.colorVar;
      }
      onChange?.(dispVal);
      if (cur.tier !== lastTier) {
        lastTier = cur.tier;
        triggerSpeak('kid:lab:tier');
      }
      drawFrame(typeof performance !== 'undefined' ? performance.now() : Date.now());
    };
  }

  if (speakBtn) {
    speakBtn.onclick = () => {
      if (typeof window !== 'undefined') window.EM?.audio?.playClick?.();
      triggerSpeak('kid:lab:btn');
    };
  }

  drawFrame(startT);
  if (typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(tick);
  }

  return {
    dispose() {
      disposed = true;
      if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };
}
