import { PALETTE, hexToRgba } from '../geo/palette.js';

function drawBlueprintGrid(ctx, W, H) {
  ctx.fillStyle = PALETTE.UI_INK;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = hexToRgba(PALETTE.STEEL, 0.22);
  ctx.lineWidth = 1;
  for (let x = 20; x < W; x += 20) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 20; y < H; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
}

function drawArrow(ctx, x1, y1, x2, y2, color, lw = 2.5, label = '') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 8 * Math.cos(a - 0.45), y2 - 8 * Math.sin(a - 0.45));
  ctx.lineTo(x2 - 8 * Math.cos(a + 0.45), y2 - 8 * Math.sin(a + 0.45));
  ctx.closePath();
  ctx.fill();
  if (label) {
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, (x1 + x2) * 0.5, Math.min(y1, y2) - 6);
  }
  ctx.restore();
}

function drawTag(ctx, x, y, text, color = PALETTE.YELLOW_LT) {
  ctx.save();
  ctx.font = 'bold 11px sans-serif';
  const w = (ctx.measureText ? ctx.measureText(text).width : text.length * 9) + 10;
  ctx.fillStyle = hexToRgba(PALETTE.UI_PLATE, 0.9);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.fillRect(x - w * 0.5, y - 9, w, 18);
  ctx.strokeRect(x - w * 0.5, y - 9, w, 18);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function renderProCardFrame(ctx, W, H, mId, kind, t) {
  drawBlueprintGrid(ctx, W, H);
  const pulse = Math.sin(t * 2.4);
  const cyc = (t * 0.55) % 1;

  if (mId === 'exc') {
    if (kind === 'principle') {
      const a = 0.25 + 0.28 * pulse;
      const sx = 86, sy = 126;
      const bx = sx + 74, by = sy - 58;
      const kx = bx + Math.cos(a) * 68, ky = by + Math.sin(a) * 58 + 30;
      ctx.fillStyle = PALETTE.IRON; ctx.fillRect(50, 128, 70, 18);
      ctx.strokeStyle = PALETTE.YELLOW; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(bx, by); ctx.lineTo(kx, ky); ctx.stroke();
      drawArrow(ctx, sx + 22, sy - 6, bx - 12, by + 22, PALETTE.GREEN, 2.5, '液压推力');
      drawArrow(ctx, kx, ky, kx - 32, ky + 12, PALETTE.UI_WARN, 2.5, '斗齿切削');
      drawTag(ctx, 245, 32, '收斗杆 = 力臂增效');
    } else if (kind === 'structure') {
      ctx.fillStyle = PALETTE.DIRT_DRY; ctx.fillRect(20, 124, W - 40, 32);
      ctx.fillStyle = PALETTE.IRON; ctx.fillRect(55, 102, 92, 22);
      ctx.fillStyle = PALETTE.YELLOW; ctx.fillRect(72, 74, 58, 28);
      ctx.fillStyle = PALETTE.STEEL; ctx.fillRect(210, 108, 24, 24);
      ctx.fillStyle = PALETTE.STEEL; ctx.fillRect(256, 108, 24, 24);
      for (const px of [70, 92, 114, 136]) drawArrow(ctx, px, 126, px, 146, PALETTE.GREEN, 2);
      drawArrow(ctx, 222, 134, 222, 154, PALETTE.UI_WARN, 3);
      drawArrow(ctx, 268, 134, 268, 154, PALETTE.UI_WARN, 3);
      drawTag(ctx, 100, 42, '履带接地面积大 → 低比压');
      drawTag(ctx, 246, 74, '窄轮深陷');
    } else {
      ctx.fillStyle = PALETTE.DIRT_DRY; ctx.fillRect(24, 48, W - 48, 108);
      ctx.fillStyle = PALETTE.UI_INK;
      ctx.beginPath();
      ctx.moveTo(76, 48); ctx.lineTo(106, 86); ctx.lineTo(126, 120); ctx.lineTo(226, 120); ctx.lineTo(248, 86); ctx.lineTo(278, 48);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = PALETTE.GREEN; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(76, 48); ctx.lineTo(126, 120); ctx.stroke();
      const layerY = 58 + cyc * 58;
      ctx.strokeStyle = PALETTE.YELLOW_LT; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(92, layerY); ctx.lineTo(262, layerY); ctx.stroke();
      ctx.setLineDash([]);
      drawTag(ctx, 176, 28, '分层 2m 开挖 · 留设安全坡角');
    }
  } else if (mId === 'loa') {
    if (kind === 'principle') {
      const ang = 0.38 * Math.sin(t * 2);
      ctx.strokeStyle = hexToRgba(PALETTE.STEEL, 0.5); ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(160, 120, 62, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); ctx.translate(160, 96);
      ctx.fillStyle = PALETTE.YELLOW; ctx.fillRect(-34, -14, 30, 28);
      ctx.save(); ctx.rotate(ang); ctx.fillStyle = PALETTE.YELLOW_LT; ctx.fillRect(0, -14, 34, 28);
      ctx.fillStyle = PALETTE.IRON; ctx.fillRect(34, -10, 12, 20); ctx.restore();
      ctx.fillStyle = PALETTE.UI_WARN; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      drawTag(ctx, 160, 28, '中部液压铰接折腰 · 前后轮迹重合');
    } else if (kind === 'structure') {
      const h = 36 + 44 * (0.5 + 0.5 * pulse);
      const safe = h < 62;
      ctx.fillStyle = PALETTE.DIRT_DRY; ctx.fillRect(20, 134, W - 40, 22);
      ctx.fillStyle = PALETTE.YELLOW; ctx.fillRect(96, 100, 66, 28);
      ctx.strokeStyle = PALETTE.IRON; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(156, 108); ctx.lineTo(214, 130 - h); ctx.stroke();
      ctx.fillStyle = safe ? PALETTE.GREEN : PALETTE.UI_WARN;
      ctx.beginPath(); ctx.arc(146, 114 - h * 0.45, 7, 0, Math.PI * 2); ctx.fill();
      drawArrow(ctx, 146, 114 - h * 0.45, 146, 136, safe ? PALETTE.GREEN : PALETTE.UI_WARN, 2.5);
      drawTag(ctx, 160, 28, safe ? '低斗行驶 · 重心稳' : '高举重斗 · 侧翻预警!', safe ? PALETTE.GREEN : PALETTE.UI_WARN);
    } else {
      ctx.strokeStyle = PALETTE.YELLOW_LT; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(64, 130); ctx.lineTo(160, 56); ctx.lineTo(256, 130); ctx.stroke();
      const bx = cyc < 0.5 ? 64 + cyc * 2 * 96 : 160 + (cyc - 0.5) * 2 * 96;
      const by = cyc < 0.5 ? 130 - cyc * 2 * 74 : 56 + (cyc - 0.5) * 2 * 74;
      ctx.fillStyle = PALETTE.YELLOW; ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.fill();
      drawTag(ctx, 76, 148, '料堆铲装'); drawTag(ctx, 160, 32, 'V型倒车换向'); drawTag(ctx, 248, 148, '卡车卸料');
    }
  } else if (mId === 'drl') {
    if (kind === 'principle') {
      const fast = pulse > 0;
      ctx.fillStyle = PALETTE.DIRT_DRY; ctx.fillRect(40, 54, W - 80, 96);
      ctx.fillStyle = PALETTE.UI_INK; ctx.fillRect(142, 54, 36, 96);
      ctx.strokeStyle = PALETTE.YELLOW_LT; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(160, 28); ctx.lineTo(160, 140); ctx.stroke();
      if (fast) {
        drawArrow(ctx, 116, 92, 140, 96, PALETTE.UI_WARN, 2.5);
        drawArrow(ctx, 204, 92, 180, 96, PALETTE.UI_WARN, 2.5);
      }
      drawTag(ctx, 160, 24, '砂层宜高转速 + 低钻压防塌孔', fast ? PALETTE.UI_WARN : PALETTE.GREEN);
    } else if (kind === 'structure') {
      ctx.fillStyle = PALETTE.DIRT_DRY; ctx.fillRect(40, 74, W - 80, 76);
      ctx.fillStyle = PALETTE.STEEL; ctx.fillRect(134, 62, 10, 44); ctx.fillRect(176, 62, 10, 44);
      ctx.fillStyle = PALETTE.UI_INK; ctx.fillRect(144, 62, 32, 88);
      ctx.fillStyle = PALETTE.YELLOW; ctx.fillRect(152, 26, 16, 20 + cyc * 70);
      drawTag(ctx, 84, 54, '孔口钢护筒'); drawTag(ctx, 238, 54, '伸缩钻杆传扭');
    } else {
      const liftY = 128 - cyc * 88;
      ctx.fillStyle = PALETTE.UI_INK; ctx.fillRect(140, 48, 40, 104);
      ctx.strokeStyle = PALETTE.STEEL; ctx.strokeRect(140, 48, 40, 104);
      ctx.fillStyle = PALETTE.YELLOW_LT; ctx.fillRect(148, liftY, 24, 24);
      drawArrow(ctx, 198, 120, 198, 56, PALETTE.GREEN, 3, '分段提钻清渣');
    }
  } else if (mId === 'gar') {
    if (kind === 'principle') {
      const pushX = 76 + cyc * 108;
      ctx.strokeStyle = PALETTE.STEEL; ctx.lineWidth = 3; ctx.strokeRect(56, 56, 208, 72);
      ctx.fillStyle = PALETTE.GREEN; ctx.fillRect(pushX + 14, 60, 260 - (pushX + 14), 64);
      ctx.fillStyle = PALETTE.YELLOW_LT; ctx.fillRect(pushX, 60, 14, 64);
      drawArrow(ctx, 64, 92, pushX - 4, 92, PALETTE.YELLOW, 3);
      drawTag(ctx, 160, 28, '双向液压推板 2:1 高压缩比');
    } else if (kind === 'structure') {
      ctx.fillStyle = PALETTE.UI_PLATE; ctx.fillRect(58, 58, 204, 68);
      ctx.strokeStyle = PALETTE.YELLOW; ctx.lineWidth = 3; ctx.strokeRect(58, 58, 204, 68);
      for (let rx = 82; rx <= 236; rx += 30) {
        ctx.fillStyle = PALETTE.STEEL; ctx.fillRect(rx, 54, 7, 76);
      }
      drawArrow(ctx, 160, 92, 160, 52, PALETTE.UI_WARN, 2.5);
      drawTag(ctx, 160, 28, '竖向加强肋抗内壁膨胀反力');
    } else {
      const d = 70 + 130 * (0.5 + 0.5 * pulse);
      ctx.fillStyle = PALETTE.DIRT_DRY; ctx.fillRect(20, 126, W - 40, 20);
      ctx.fillStyle = PALETTE.YELLOW; ctx.fillRect(42, 92, 52, 32);
      ctx.strokeStyle = PALETTE.UI_WARN; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(96, 124); ctx.lineTo(96 + d, 124); ctx.stroke();
      drawTag(ctx, 160, 34, '满载质量倍增 → 制动距离拉长', PALETTE.UI_WARN);
    }
  } else if (mId === 'rol') {
    if (kind === 'principle') {
      const ang = t * 6;
      ctx.strokeStyle = PALETTE.YELLOW; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(160, 82, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = PALETTE.UI_WARN;
      ctx.beginPath(); ctx.arc(160 + Math.cos(ang) * 16, 82 + Math.sin(ang) * 16, 8, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = hexToRgba(PALETTE.YELLOW_LT, 0.7 - i * 0.2); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(160, 122, 14 + i * 12 + (cyc * 10), 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
      }
      drawTag(ctx, 160, 26, '偏心质量高速旋转 → 周期激振嵌挤');
    } else if (kind === 'structure') {
      ctx.fillStyle = PALETTE.YELLOW; ctx.fillRect(66, 76, 68, 44);
      ctx.fillStyle = PALETTE.IRON; ctx.fillRect(142, 86, 18, 26);
      ctx.fillStyle = PALETTE.STEEL; ctx.fillRect(168, 72, 76, 50);
      drawTag(ctx, 151, 50, '橡胶减振块隔离高频振动', PALETTE.GREEN);
    } else {
      for (let i = 0; i < 8; i++) {
        const bx = 36 + i * 32;
        const h = Math.min(76, 24 + i * 9);
        ctx.fillStyle = i >= 6 ? PALETTE.UI_WARN : PALETTE.GREEN;
        ctx.fillRect(bx, 134 - h, 22, h);
      }
      drawTag(ctx, 160, 28, '1–6 遍达标 · >6 遍过压开裂!', PALETTE.UI_WARN);
    }
  } else if (mId === 'crn') {
    if (kind === 'principle') {
      const r = 64 + 90 * (0.5 + 0.5 * pulse);
      const safe = r < 126;
      ctx.fillStyle = PALETTE.IRON; ctx.fillRect(54, 114, 48, 22);
      ctx.strokeStyle = PALETTE.YELLOW; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(80, 114); ctx.lineTo(80 + r, 46); ctx.stroke();
      ctx.strokeStyle = PALETTE.STEEL; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(80 + r, 46); ctx.lineTo(80 + r, 102); ctx.stroke();
      ctx.fillStyle = safe ? PALETTE.GREEN : PALETTE.UI_WARN;
      ctx.fillRect(68 + r, 102, 24, 18);
      drawTag(ctx, 160, 24, safe ? '力矩 = 力 × 幅度（安全）' : '幅度过大 · 力矩超限警报!', safe ? PALETTE.GREEN : PALETTE.UI_WARN);
    } else if (kind === 'structure') {
      ctx.fillStyle = PALETTE.YELLOW; ctx.fillRect(108, 78, 104, 30);
      ctx.strokeStyle = PALETTE.YELLOW_LT; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(110, 108); ctx.lineTo(74, 136); ctx.moveTo(210, 108); ctx.lineTo(246, 136); ctx.stroke();
      ctx.fillStyle = PALETTE.IRON; ctx.fillRect(60, 136, 28, 8); ctx.fillRect(232, 136, 28, 8);
      drawArrow(ctx, 74, 146, 74, 162, PALETTE.GREEN, 2.5);
      drawArrow(ctx, 246, 146, 246, 162, PALETTE.GREEN, 2.5);
      drawTag(ctx, 160, 32, '四条液压支腿全伸承重 · 轮胎悬空卸荷');
    } else {
      const sw = 0.28 * Math.sin(t * 2.5);
      ctx.strokeStyle = PALETTE.YELLOW; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(74, 130); ctx.lineTo(160, 42); ctx.stroke();
      const lx = 160 + Math.sin(sw) * 58;
      const ly = 42 + Math.cos(sw) * 58;
      ctx.strokeStyle = PALETTE.STEEL; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(160, 42); ctx.lineTo(lx, ly); ctx.stroke();
      ctx.fillStyle = PALETTE.YELLOW_LT; ctx.fillRect(lx - 14, ly, 28, 14);
      drawTag(ctx, 160, 22, '柔和启停回转 · 双轴阻尼防摆');
    }
  } else if (mId === 'mix') {
    if (kind === 'principle') {
      const ang = t * 3.5;
      ctx.strokeStyle = PALETTE.YELLOW; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(160, 92, 42, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = ang + (i * Math.PI) / 2;
        ctx.fillStyle = PALETTE.CONCRETE;
        ctx.beginPath(); ctx.arc(160 + Math.cos(a) * 22, 92 + Math.sin(a) * 22, 7, 0, Math.PI * 2); ctx.fill();
      }
      drawTag(ctx, 160, 26, '低速连续正转 · 防止初凝与骨料离析');
    } else if (kind === 'structure') {
      ctx.fillStyle = PALETTE.UI_PLATE; ctx.fillRect(62, 58, 196, 68);
      ctx.strokeStyle = PALETTE.YELLOW; ctx.lineWidth = 3; ctx.strokeRect(62, 58, 196, 68);
      for (let x = 76; x < 240; x += 28) {
        ctx.strokeStyle = PALETTE.YELLOW_LT; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + cyc * 14, 62); ctx.lineTo(x + 12 + cyc * 14, 122); ctx.stroke();
      }
      drawArrow(ctx, 100, 142, 220, 142, PALETTE.GREEN, 3, '反转时螺旋叶片把砼推向出口');
    } else {
      ctx.fillStyle = PALETTE.YELLOW; ctx.fillRect(58, 68, 92, 46);
      ctx.strokeStyle = PALETTE.STEEL; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(150, 96); ctx.lineTo(226, 128 + pulse * 8); ctx.stroke();
      ctx.fillStyle = PALETTE.CONCRETE;
      ctx.beginPath(); ctx.arc(232, 142, 10, 0, Math.PI * 2); ctx.fill();
      drawTag(ctx, 160, 28, '旋转溜槽精准导入模板 · 用后立即冲洗');
    }
  } else {
    // dmp
    if (kind === 'principle') {
      const ang = 0.15 + cyc * 0.68;
      ctx.fillStyle = PALETTE.IRON; ctx.fillRect(62, 120, 160, 16);
      ctx.save(); ctx.translate(72, 118); ctx.rotate(-ang);
      ctx.fillStyle = PALETTE.YELLOW; ctx.fillRect(0, -30, 134, 30);
      ctx.restore();
      drawArrow(ctx, 178, 120, 178, 72, PALETTE.GREEN, 3, '多级油缸顶升');
      drawTag(ctx, 160, 26, '约 45° 时沙石重力下滑力 > 摩擦力');
    } else if (kind === 'structure') {
      ctx.fillStyle = PALETTE.IRON; ctx.fillRect(54, 110, 212, 18);
      for (const wx of [76, 126, 198, 238]) {
        ctx.fillStyle = PALETTE.STEEL; ctx.beginPath(); ctx.arc(wx, 134, 14, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = PALETTE.YELLOW; ctx.fillRect(58, 78, 42, 32);
      ctx.fillStyle = PALETTE.YELLOW_LT; ctx.fillRect(104, 66, 152, 42);
      ctx.fillRect(68, 66, 38, 8);
      drawTag(ctx, 160, 28, '四轴双胎分荷 · 前探护顶檐护驾驶室');
    } else {
      const ang = 0.25 + 0.5 * (0.5 + 0.5 * pulse);
      const warn = ang > 0.62;
      ctx.fillStyle = PALETTE.DIRT_DRY; ctx.fillRect(30, 132, W - 60, 18);
      ctx.save(); ctx.translate(92, 122); ctx.rotate(-ang);
      ctx.fillStyle = warn ? PALETTE.UI_WARN : PALETTE.YELLOW; ctx.fillRect(0, -28, 120, 28);
      ctx.restore();
      drawArrow(ctx, 156, 74, 156, 130, warn ? PALETTE.UI_WARN : PALETTE.GREEN, 2.5);
      drawTag(ctx, 160, 26, warn ? '举斗重心高 · 禁止边举边急转!' : '平地停稳举斗自卸', warn ? PALETTE.UI_WARN : PALETTE.GREEN);
    }
  }
}

export function startProCardDiagram(canvas, machineId, kind) {
  if (!canvas) return { dispose: () => {} };
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return { dispose: () => {} };
  let raf = 0;
  let dead = false;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

  const tick = (now) => {
    if (dead) return;
    const t = ((now || 0) - t0) / 1000;
    renderProCardFrame(ctx, canvas.width || 320, canvas.height || 176, machineId, kind, t);
    if (typeof requestAnimationFrame !== 'undefined') raf = requestAnimationFrame(tick);
  };
  renderProCardFrame(ctx, canvas.width || 320, canvas.height || 176, machineId, kind, 0);
  if (typeof requestAnimationFrame !== 'undefined') raf = requestAnimationFrame(tick);

  return {
    dispose() {
      dead = true;
      if (raf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(raf);
    }
  };
}

export function drawProLabWithDiagram(canvas, mId, val) {
  const ctx = canvas?.getContext?.('2d');
  if (!ctx) return;
  const W = canvas.width || 360;
  const H = canvas.height || 280;
  const splitY = Math.round(H * 0.44);

  drawBlueprintGrid(ctx, W, H);

  // Top zone: interactive schematic reflecting slider value
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, splitY);
  ctx.clip();
  const norm = Math.max(0, Math.min(1,
    mId === 'exc' ? (val - 2.0) / 3.5 :
    mId === 'loa' ? (val - 0.4) / 3.0 :
    mId === 'drl' ? (val - 6) / 30 :
    mId === 'gar' ? val / 12 :
    mId === 'rol' ? (val - 1) / 9 :
    mId === 'crn' ? (val - 8) / 24 :
    mId === 'mix' ? val / 60 :
    (val - 5) / 50
  ));
  if (mId === 'exc') {
    const reach = 75 + norm * 115;
    ctx.fillStyle = PALETTE.IRON; ctx.fillRect(46, splitY - 22, 62, 16);
    ctx.strokeStyle = PALETTE.YELLOW; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(76, splitY - 22); ctx.lineTo(126, 26); ctx.lineTo(76 + reach, splitY - 28); ctx.stroke();
    drawArrow(ctx, 76 + reach, splitY - 28, 76 + reach - 24 - (1 - norm) * 28, splitY - 12, PALETTE.GREEN, 3);
  } else if (mId === 'loa') {
    const h = 14 + norm * 62;
    ctx.fillStyle = PALETTE.YELLOW; ctx.fillRect(88, splitY - 34, 62, 24);
    ctx.strokeStyle = PALETTE.IRON; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(148, splitY - 26); ctx.lineTo(206, splitY - 22 - h); ctx.stroke();
    ctx.fillStyle = norm > 0.65 ? PALETTE.UI_WARN : PALETTE.GREEN;
    ctx.beginPath(); ctx.arc(136, splitY - 22 - h * 0.45, 6, 0, Math.PI * 2); ctx.fill();
  } else if (mId === 'drl') {
    ctx.fillStyle = PALETTE.DIRT_DRY; ctx.fillRect(40, 42, W - 80, splitY - 42);
    ctx.fillStyle = PALETTE.UI_INK; ctx.fillRect(158, 42, 44, splitY - 42);
    ctx.strokeStyle = PALETTE.YELLOW_LT; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(180, 14); ctx.lineTo(180, splitY - 8); ctx.stroke();
    if (norm > 0.45) {
      drawArrow(ctx, 128, 72, 156, 76, PALETTE.UI_WARN, 3);
      drawArrow(ctx, 232, 72, 204, 76, PALETTE.UI_WARN, 3);
    }
  } else if (mId === 'gar') {
    const px = 64 + norm * 145;
    ctx.strokeStyle = PALETTE.STEEL; ctx.lineWidth = 3; ctx.strokeRect(56, 24, 248, splitY - 42);
    ctx.fillStyle = PALETTE.GREEN; ctx.fillRect(px + 12, 27, 290 - px, splitY - 48);
    ctx.fillStyle = PALETTE.YELLOW_LT; ctx.fillRect(px, 27, 12, splitY - 48);
  } else if (mId === 'rol') {
    ctx.fillStyle = norm > 0.56 ? PALETTE.UI_WARN : PALETTE.DIRT_DRY;
    ctx.fillRect(36, splitY - 26, W - 72, 20);
    ctx.fillStyle = PALETTE.YELLOW; ctx.beginPath(); ctx.arc(70 + norm * 210, splitY - 42, 18, 0, Math.PI * 2); ctx.fill();
    if (norm > 0.56) drawTag(ctx, W * 0.5, 24, '过压裂纹区!', PALETTE.UI_WARN);
  } else if (mId === 'crn') {
    const r = 60 + norm * 140;
    ctx.fillStyle = PALETTE.IRON; ctx.fillRect(54, splitY - 26, 48, 18);
    ctx.strokeStyle = PALETTE.YELLOW; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(78, splitY - 26); ctx.lineTo(78 + r, 24); ctx.stroke();
    ctx.strokeStyle = PALETTE.STEEL; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(78 + r, 24); ctx.lineTo(78 + r, splitY - 34); ctx.stroke();
    ctx.fillStyle = norm > 0.52 ? PALETTE.UI_WARN : PALETTE.GREEN;
    ctx.fillRect(68 + r, splitY - 34, 20, 14);
  } else if (mId === 'mix') {
    ctx.strokeStyle = PALETTE.YELLOW; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(110, splitY * 0.5, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = norm > 0.58 ? PALETTE.UI_WARN : PALETTE.CONCRETE;
    ctx.fillRect(190, splitY - 20 - (1 - norm * 0.75) * 62, 48, (1 - norm * 0.75) * 62);
    drawTag(ctx, 214, 20, '坍落度锥体');
  } else {
    const ang = 0.1 + norm * 0.85;
    ctx.save(); ctx.translate(98, splitY - 20); ctx.rotate(-ang);
    ctx.fillStyle = norm > 0.72 ? PALETTE.UI_WARN : PALETTE.YELLOW;
    ctx.fillRect(0, -24, 118, 24);
    ctx.restore();
  }
  ctx.restore();

  // Divider
  ctx.strokeStyle = PALETTE.STEEL;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(12, splitY); ctx.lineTo(W - 12, splitY); ctx.stroke();

  // Bottom zone: live curve + current dot
  const gx0 = 38;
  const gx1 = W - 22;
  const gy0 = splitY + 14;
  const gy1 = H - 36;
  ctx.strokeStyle = hexToRgba(PALETTE.STEEL, 0.45);
  ctx.lineWidth = 1;
  ctx.strokeRect(gx0, gy0, gx1 - gx0, gy1 - gy0);

  let status = '';
  let warn = false;
  let dotY = gy0 + (gy1 - gy0) * 0.5;
  ctx.strokeStyle = PALETTE.YELLOW_LT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 50; i++) {
    const t = i / 50;
    let yNorm = 0.5;
    if (mId === 'exc') {
      const r = 2.0 + t * 3.5;
      yNorm = Math.min(1, 336 / r / 180);
    } else if (mId === 'loa') {
      const h = 0.4 + t * 3.0;
      yNorm = (100 - (h / 3.4) * 58) / 100;
    } else if (mId === 'drl') {
      const rpm = 6 + t * 30;
      yNorm = Math.min(100, Math.max(0, (rpm - 12) * 3.8)) / 100;
    } else if (mId === 'gar') {
      const m3 = t * 12;
      yNorm = (4.2 + m3 * 0.75) / 15;
    } else if (mId === 'rol') {
      const p = 1 + t * 9;
      yNorm = Math.min(99, 52 + p * 8.2) / 100;
    } else if (mId === 'mix') {
      const m = t * 60;
      yNorm = Math.max(20, 180 - m * 2.5) / 180;
    } else if (mId === 'dmp') {
      const a = 5 + t * 50;
      yNorm = Math.max(10, 100 - Math.max(0, a - 25) * 2.4) / 100;
    } else {
      const r = 8 + t * 24;
      yNorm = Math.min(1, 480 / r / 60);
    }
    const px = gx0 + t * (gx1 - gx0);
    const py = gy1 - yNorm * (gy1 - gy0);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  if (mId === 'exc') {
    const f = +(336 / Math.max(1.5, val)).toFixed(1);
    dotY = gy1 - Math.min(1, f / 180) * (gy1 - gy0);
    status = `半径 ${val.toFixed(1)}m · 切削力 ${f} kN (src: 教学简化)`;
  } else if (mId === 'loa') {
    const margin = Math.max(0, Math.round(100 - (val / 3.4) * 58));
    warn = margin < 55;
    dotY = gy1 - (margin / 100) * (gy1 - gy0);
    status = `举升 ${val.toFixed(1)}m · 稳度 ${margin}%${warn ? ' (请降斗!)' : ''} (src: 教学简化)`;
  } else if (mId === 'drl') {
    const risk = Math.min(100, Math.max(0, Math.round((val - 12) * 3.8)));
    warn = risk > 35;
    dotY = gy1 - (risk / 100) * (gy1 - gy0);
    status = `转速 ${val}rpm · 塌孔风险 ${risk}%${warn ? ' (过快!)' : ''} (src: 教学简化)`;
  } else if (mId === 'gar') {
    const brakeM = +(4.2 + val * 0.75).toFixed(1);
    warn = val >= 9;
    dotY = gy1 - (brakeM / 15) * (gy1 - gy0);
    status = `压缩 ${val.toFixed(1)}m³ · 制动距离 ${brakeM}m (src: 教学简化)`;
  } else if (mId === 'rol') {
    const comp = Math.min(99, Math.round(52 + val * 8.2));
    warn = val > 6;
    dotY = gy1 - (comp / 100) * (gy1 - gy0);
    status = `${val} 遍 · 压实度 ${comp}%${warn ? ' (过压开裂!)' : ''} (src: 教学简化)`;
  } else if (mId === 'mix') {
    const slump = Math.max(20, Math.round(180 - val * 2.5));
    warn = val > 35;
    dotY = gy1 - (slump / 180) * (gy1 - gy0);
    status = `停转 ${val}min · 坍落度 ${slump}mm${warn ? ' (初凝风险!)' : ''} (src: 教学简化)`;
  } else if (mId === 'dmp') {
    const stab = Math.max(10, Math.round(100 - Math.max(0, val - 25) * 2.4));
    warn = val > 46;
    dotY = gy1 - (stab / 100) * (gy1 - gy0);
    status = `举斗 ${val}° · 稳度 ${stab}%${warn ? ' (防侧翻!)' : ''} (src: 教学简化)`;
  } else {
    const rated = +(480 / Math.max(6, val)).toFixed(1);
    const pct = Math.round((12 / rated) * 100);
    warn = pct >= 85;
    dotY = gy1 - Math.min(1, rated / 60) * (gy1 - gy0);
    status = `幅度 ${val}m · 额定 ${rated}t · 12t占比 ${pct}% (src: 教学简化)`;
  }

  const dotX = gx0 + norm * (gx1 - gx0);
  ctx.fillStyle = warn ? PALETTE.UI_WARN : PALETTE.GREEN;
  ctx.beginPath(); ctx.arc(dotX, dotY, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.UI_TEXT; ctx.lineWidth = 2; ctx.stroke();

  ctx.fillStyle = warn ? PALETTE.UI_WARN : PALETTE.UI_TEXT;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(status, W / 2, H - 12, W - 16);
  ctx.textAlign = 'left';
}
