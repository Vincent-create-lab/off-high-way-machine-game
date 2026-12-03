import { getCards, hasSticker, getStickerCount } from '../registries/eduRegistry.js';
import { KID_CARDS, KID_TOTAL_STICKERS } from './kidCardsData.js';

const MACHINE_SECTIONS = [
  { id: 'exc', zh: '挖掘机', icon: '🚜' },
  { id: 'loa', zh: '装载机', icon: '🏗️' },
  { id: 'drl', zh: '旋挖钻机', icon: '🔩' },
  { id: 'gar', zh: '垃圾车', icon: '🚛' },
  { id: 'rol', zh: '压路机', icon: '🛞' },
  { id: 'crn', zh: '起重机', icon: '🏗️' }
];

function getMachineKidCards(machineId) {
  const registered = getCards({ machineId, mode: 'kid' });
  if (Array.isArray(registered) && registered.length) return registered;
  return KID_CARDS.filter((c) => c.machine === machineId);
}

/**
 * 渲染萌娃启蒙「小小建造师贴纸册」（6机 × 3枚 = 18枚）
 */
export function renderStickerBook(container, { onSelectCard } = {}) {
  if (!container) return null;
  const count = Math.min(KID_TOTAL_STICKERS, Math.max(0, getStickerCount()));
  const pct = Math.min(100, Math.round((count / KID_TOTAL_STICKERS) * 100));
  const allDone = count >= KID_TOTAL_STICKERS;

  const bannerHtml = allDone
    ? `<div id="sb-celebrate" style="padding:7px 10px;border-radius:8px;background:var(--ui-plate);border:2px solid var(--yellow-lt);color:var(--yellow-lt);font-size:12px;font-weight:800;text-align:center">🎉 太棒啦！集齐全部 ${KID_TOTAL_STICKERS} 枚小小建造师贴纸！</div>`
    : '';

  const sectionsHtml = MACHINE_SECTIONS.map((sec) => {
    const cards = getMachineKidCards(sec.id);
    const secUnlocked = cards.filter((c) => hasSticker(c.sticker?.id)).length;
    const tilesHtml = cards
      .map((card, idx) => {
        const sid = card.sticker?.id || '';
        const unlocked = hasSticker(sid);
        const icon = unlocked ? card.sticker?.icon || '⭐' : '?';
        const label = unlocked ? card.sticker?.name || card.title : card.title;
        const borderStyle = unlocked
          ? 'border:2px solid var(--yellow);background:var(--ui-plate);color:var(--yellow-lt)'
          : 'border:2px dashed var(--steel);background:var(--ui-ink);color:var(--concrete)';
        return `<button type="button" data-sticker-tile="1" data-mach="${card.machine}" data-cidx="${idx}" data-sticker-id="${sid}" data-unlocked="${unlocked ? '1' : '0'}" style="${borderStyle};border-radius:8px;padding:6px 4px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:60px;cursor:pointer;text-align:center">
          <span style="font-size:20px;line-height:1.1">${icon}</span>
          <span style="font-size:11px;font-weight:700;line-height:1.2;word-break:break-all">${label}</span>
        </button>`;
      })
      .join('');

    return `<div data-sticker-section="${sec.id}" style="display:flex;flex-direction:column;gap:4px">
      <div class="sd-row" style="font-size:12px">
        <strong style="color:var(--ui-text)">${sec.icon} ${sec.zh}</strong>
        <span style="font-size:11px;color:${secUnlocked >= cards.length && cards.length ? 'var(--yellow-lt)' : 'var(--concrete)'}">${secUnlocked}/${cards.length}</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px">${tilesHtml}</div>
    </div>`;
  }).join('');

  container.innerHTML = `<div class="sd-kid-card" style="gap:7px">
    <div class="sd-row">
      <strong style="font-size:14px;color:var(--yellow-lt)">⭐ 小小建造师贴纸册 (${count}/${KID_TOTAL_STICKERS})</strong>
      <span class="sd-tag">${pct}%</span>
    </div>
    <div style="height:8px;background:var(--ui-plate);border:1px solid var(--steel);border-radius:999px;overflow:hidden">
      <div style="height:100%;width:${pct}%;background:var(--yellow);transition:width .25s"></div>
    </div>
    ${bannerHtml}
    <div style="display:flex;flex-direction:column;gap:8px">${sectionsHtml}</div>
  </div>`;

  const tiles = container.querySelectorAll?.('[data-sticker-tile]');
  if (tiles && typeof tiles.forEach === 'function') {
    tiles.forEach((btn) => {
      btn.onclick = () => {
        window.EM?.audio?.playClick?.();
        const mach = btn.dataset?.mach;
        const cidx = Number(btn.dataset?.cidx) || 0;
        onSelectCard?.(mach, cidx);
      };
    });
  }

  return { count, total: KID_TOTAL_STICKERS, allDone };
}
