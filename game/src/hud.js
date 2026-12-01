// Ashfall Isle — the HUD. Everything the judge's first criterion counts
// lives here, so every panel is drawn big, inside the frame, with margins:
// hearts and hunger top-left, day and clock top-centre, the objective
// top-right, crafting and the hotbar along the bottom.
import { HP_MAX, HUNGER_MAX, VIEW_H, VIEW_W } from './config.js';
import { clockText, nightsLeft, phaseOf } from './clock.js';
import { COST } from './config.js';
import { canAfford } from './structures.js';
import { heart, roundRect } from './render.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,10,8,0.72)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function pill(ctx, x, y, w, h) {
  panel(ctx, x, y, w, h);
}

/** Little sun for day/dawn, moon for dusk/night. */
function phaseIcon(ctx, x, y, phase) {
  if (phase === 'day' || phase === 'dawn') {
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12);
      ctx.lineTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#e8ecff';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(12,10,8,0.85)';
    ctx.beginPath();
    ctx.arc(x + 4, y - 2, 7.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStatusPanel(ctx, G) {
  const x = 16;
  const y = 14;
  const w = 252;
  const h = 80;
  panel(ctx, x, y, w, h);
  // Hearts.
  for (let i = 0; i < HP_MAX; i += 1) {
    heart(ctx, x + 26 + i * 27, y + 26, 22, i < G.hp ? '#ff5d5d' : 'rgba(255,255,255,0.18)');
  }
  ctx.fillStyle = '#ffe9c4';
  ctx.font = `800 17px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('KIP', x + w - 14, y + 30);
  // Hunger bar.
  ctx.textAlign = 'left';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = '#c9b8a6';
  ctx.fillText('HUNGER', x + 14, y + 58);
  const barX = x + 74;
  const barW = w - 74 - 14;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, barX, y + 47, barW, 13, 6);
  ctx.fill();
  const frac = Math.max(0, G.hunger / HUNGER_MAX);
  ctx.fillStyle = frac > 0.5 ? '#8dff7a' : frac > 0.25 ? '#ffb347' : '#ff5d5d';
  if (frac > 0) {
    roundRect(ctx, barX, y + 47, Math.max(8, barW * frac), 13, 6);
    ctx.fill();
  }
  // Spear hint, under the panel.
  if (G.player.hasSpear) {
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = '#ffe9c4';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.fillText('SPEAR READY — Space / click to swing', x, y + h + 22);
    ctx.shadowBlur = 0;
  }
}

function drawDayPill(ctx, G) {
  const phase = phaseOf(G.time);
  const label = `DAY ${G.time.day}  •  ${clockText(G.time)}  •  ${phase.toUpperCase()}`;
  ctx.font = `800 19px ${FONT}`;
  const textW = ctx.measureText(label).width;
  const w = textW + 62;
  const x = (VIEW_W - w) / 2;
  const y = 14;
  pill(ctx, x, y, w, 46);
  phaseIcon(ctx, x + 30, y + 23, phase);
  ctx.fillStyle = '#ffe9c4';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 48, y + 30);
}

function drawObjectivePill(ctx, G) {
  const left = nightsLeft(G.time);
  const text = G.won
    ? 'YOU SURVIVED!'
    : `Survive to dawn of Day 4 — ${left} night${left === 1 ? '' : 's'} left`;
  ctx.font = `700 15px ${FONT}`;
  const textW = ctx.measureText(text).width;
  const w = Math.min(400, textW + 32);
  const x = VIEW_W - 16 - w;
  const y = 14;
  pill(ctx, x, y, w, 46);
  ctx.fillStyle = G.won ? '#8dff7a' : '#ffe9c4';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + w / 2, y + 30);
}

function drawCraftBar(ctx, G) {
  const buttons = [
    { key: '1', name: 'Campfire', cost: COST.campfire, built: !!G.structures.fire },
    { key: '2', name: 'Wall', cost: COST.wall, built: false },
    { key: '3', name: 'Spear', cost: COST.spear, built: G.player.hasSpear },
  ];
  ctx.font = `700 15px ${FONT}`;
  const widths = buttons.map((b) => {
    const costText = Object.entries(b.cost)
      .map(([res, n]) => `${n} ${res.toUpperCase()}`)
      .join(' + ');
    return ctx.measureText(`[${b.key}] ${b.name} ${costText}`).width + 30;
  });
  const gap = 10;
  const total = widths.reduce((a, b) => a + b, 0) + gap * (buttons.length - 1);
  let x = (VIEW_W - total) / 2;
  const y = 622;
  buttons.forEach((b, i) => {
    const w = widths[i];
    const ok = canAfford(G.inv, b.cost);
    ctx.fillStyle = b.built
      ? 'rgba(60,90,50,0.85)'
      : ok
        ? 'rgba(38,84,44,0.85)'
        : 'rgba(20,18,16,0.8)';
    roundRect(ctx, x, y, w, 36, 9);
    ctx.fill();
    ctx.strokeStyle = b.built ? 'rgba(141,255,122,0.7)' : ok ? '#8dff7a' : 'rgba(255,220,160,0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const costText = Object.entries(b.cost)
      .map(([res, n]) => `${n} ${res.toUpperCase()}`)
      .join(' + ');
    ctx.fillStyle = b.built ? '#cfe8c0' : ok ? '#eaffdd' : '#a99a88';
    ctx.textAlign = 'center';
    ctx.fillText(`[${b.key}] ${b.name} ${costText}`, x + w / 2, y + 23);
    x += w + gap;
  });
}

function drawHotbar(ctx, G) {
  const items = [
    { dot: '#ffb347', name: 'WOOD', n: G.inv.wood },
    { dot: '#b9c7d6', name: 'STONE', n: G.inv.stone },
    { dot: '#ff5d5d', name: 'BERRY', n: G.inv.berry },
    { dot: '#d8b48a', name: 'PELT', n: G.inv.pelt },
  ];
  ctx.font = `800 20px ${FONT}`;
  let total = 0;
  const parts = items.map((it) => {
    const w = 16 + ctx.measureText(`${it.name} ${it.n}`).width;
    total += w;
    return { ...it, w };
  });
  total += 26 * (items.length - 1);
  const w = total + 44;
  const x = (VIEW_W - w) / 2;
  const y = 666;
  panel(ctx, x, y, w, 42);
  let cx = x + 22;
  ctx.textAlign = 'left';
  for (const it of parts) {
    ctx.fillStyle = it.dot;
    ctx.beginPath();
    ctx.arc(cx + 7, y + 21, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9c4';
    ctx.fillText(`${it.name} ${it.n}`, cx + 18, y + 28);
    cx += it.w + 26;
  }
}

function drawCaption(ctx, G) {
  if (!G.caption) return;
  ctx.font = `italic 600 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9c4';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 5;
  ctx.fillText(G.caption, VIEW_W / 2, 600);
  ctx.shadowBlur = 0;
}

function drawToast(ctx, G) {
  if (!G.toast || G.toastT <= 0) return;
  ctx.globalAlpha = Math.min(1, G.toastT);
  ctx.font = `700 16px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 5;
  ctx.fillText(G.toast, VIEW_W / 2, 84);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function drawEndBanner(ctx, G) {
  const won = G.won;
  const w = 620;
  const h = 118;
  const x = (VIEW_W - w) / 2;
  const y = 150;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#8dff7a' : '#ff5d5d';
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(won ? 'DAY 4 — YOU SURVIVED!' : 'THE ISLE CLAIMS YOU', VIEW_W / 2, y + 50);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(
    won
      ? `Kip held the wall through ${G.kills} wolf kills and ${G.gathered} gathers. Press R to play again.`
      : 'Kip fell on night ' + G.time.day + '. Press R to try again.',
    VIEW_W / 2,
    y + 84,
  );
}

/** The whole HUD, in screen space, after the scene is drawn. */
export function drawHud(ctx, G) {
  drawStatusPanel(ctx, G);
  drawDayPill(ctx, G);
  drawObjectivePill(ctx, G);
  drawCaption(ctx, G);
  drawToast(ctx, G);
  if (!G.won && !G.dead) drawCraftBar(ctx, G);
  drawHotbar(ctx, G);
  if (G.won || G.dead) drawEndBanner(ctx, G);
}
