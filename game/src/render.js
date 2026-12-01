// Ashfall Isle — the scene renderer. Draws the island, the camp, Kip and
// the wolves on one canvas, then the light: a dark overlay with holes
// punched where firelight falls, so night reads as night and the fire
// reads as safety. No text labels are pasted on the world — the art has
// to speak: flame, stakes, teeth.
import { CAMP, VIEW_H, VIEW_W, WALL_MAX_SEGMENTS, WALL_RADIUS } from './config.js';
import { darknessOf, phaseOf, skyTint } from './clock.js';
import { fireRadius } from './structures.js';

// One offscreen canvas reused every frame for the night lighting.
let lightCanvas = null;
let lightCtx = null;

function getLightCtx() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
    lightCtx = lightCanvas.getContext('2d');
  }
  return lightCtx;
}

/** Rounded rectangle path, for panels and pills. */
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A filled heart at (x, y), size s, in the given colour. */
export function heart(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.32);
  ctx.bezierCurveTo(x - s * 0.55, y - s * 0.28, x - s * 0.18, y - s * 0.62, x, y - s * 0.22);
  ctx.bezierCurveTo(x + s * 0.18, y - s * 0.62, x + s * 0.55, y - s * 0.28, x, y + s * 0.32);
  ctx.closePath();
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// ---- ground -----------------------------------------------------------

function drawGround(ctx, G, t) {
  const w = G.world;
  ctx.fillStyle = '#2b2320';
  ctx.fillRect(-1400, -1000, 2800, 2000);

  for (const p of w.patches) {
    ctx.fillStyle = p.tone < 0.5 ? 'rgba(58,44,34,0.55)' : 'rgba(28,20,17,0.6)';
    ellipse(ctx, p.x, p.y, p.rx, p.ry);
  }
  for (const s of w.speckles) {
    ctx.fillStyle = s.warm ? 'rgba(255,140,60,0.16)' : 'rgba(0,0,0,0.22)';
    circle(ctx, s.x, s.y, s.r);
  }
  for (const c of w.cracks) {
    const glow = 0.55 + 0.35 * Math.sin(t * 1.7 + c.pulse);
    ctx.strokeStyle = `rgba(255,106,20,${0.5 * glow})`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#ff6a00';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(c.pts[0].x, c.pts[0].y);
    for (let i = 1; i < c.pts.length; i += 1) ctx.lineTo(c.pts[i].x, c.pts[i].y);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = `rgba(255,214,120,${0.75 * glow})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  for (const tuft of w.tufts) {
    ctx.strokeStyle = 'rgba(96,74,52,0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = -1; i <= 1; i += 1) {
      const a = tuft.a + i * 0.5;
      ctx.moveTo(tuft.x, tuft.y);
      ctx.lineTo(tuft.x + Math.cos(a) * 7 * tuft.s, tuft.y + Math.sin(a) * 7 * tuft.s - 5);
    }
    ctx.stroke();
  }
  // Lava pools at the rim.
  for (const l of w.lava) {
    ctx.save();
    ctx.shadowColor = '#ff5a00';
    ctx.shadowBlur = 34;
    ctx.fillStyle = '#c33d05';
    ellipse(ctx, l.x, l.y, l.rx, l.ry);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff8a1e';
    ellipse(ctx, l.x - l.rx * 0.2, l.y - l.ry * 0.15, l.rx * 0.62, l.ry * 0.55);
    ctx.fillStyle = '#ffd23e';
    ellipse(ctx, l.x + l.rx * 0.25, l.y + l.ry * 0.2, l.rx * 0.3, l.ry * 0.26);
    ctx.restore();
  }
}

// ---- nodes ------------------------------------------------------------

function drawTree(ctx, tr, t) {
  const s = tr.s;
  const sway = Math.sin(t * 0.9 + tr.x * 0.01) * 1.5 * s;
  ctx.save();
  ctx.translate(tr.x, tr.y);
  ctx.rotate(tr.lean);
  if (tr.hits <= 0) {
    // A stump: the tree Kip felled.
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(-9 * s, -8, 18 * s, 8);
    ctx.fillStyle = '#7a5a34';
    ellipse(ctx, 0, -8, 9 * s, 3.5 * s);
    ctx.restore();
    return;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ellipse(ctx, 0, 2, 20 * s, 6 * s);
  ctx.fillStyle = '#3a2418';
  ctx.fillRect(-4.5 * s, -30 * s, 9 * s, 32 * s);
  const blobs = [
    { x: 0, y: -46 * s, r: 19 * s, c: '#ff8c2e' },
    { x: -14 * s, y: -34 * s, r: 14 * s, c: '#e86a17' },
    { x: 14 * s, y: -34 * s, r: 14 * s, c: '#f97b1e' },
    { x: 0, y: -58 * s, r: 12 * s, c: '#ffb347' },
  ];
  for (const b of blobs) {
    ctx.fillStyle = b.c;
    circle(ctx, b.x + sway, b.y, b.r);
  }
  ctx.fillStyle = 'rgba(255,214,120,0.85)';
  circle(ctx, -6 * s + sway, -50 * s, 2.2 * s);
  circle(ctx, 8 * s + sway, -40 * s, 1.8 * s);
  ctx.restore();
}

function drawStone(ctx, st) {
  const s = st.s;
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.tilt);
  if (st.hits <= 0) {
    ctx.fillStyle = '#5a6673';
    ellipse(ctx, 0, 0, 13 * s, 5 * s);
    ctx.restore();
    return;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, 0, 3, 16 * s, 5 * s);
  ctx.fillStyle = '#6d7d8c';
  ctx.beginPath();
  ctx.ellipse(0, -6 * s, 16 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8b9bab';
  ctx.beginPath();
  ctx.ellipse(-4 * s, -9 * s, 8 * s, 5 * s, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBush(ctx, b, t) {
  const s = b.s;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, b.x, b.y + 3, 17 * s, 5 * s);
  const blobs = [
    { x: 0, y: -8 * s, r: 12 * s },
    { x: -11 * s, y: -4 * s, r: 9 * s },
    { x: 11 * s, y: -4 * s, r: 9 * s },
  ];
  for (const bl of blobs) {
    ctx.fillStyle = '#2e4d2a';
    circle(ctx, b.x + bl.x, b.y + bl.y, bl.r);
  }
  ctx.fillStyle = '#3d6336';
  circle(ctx, b.x - 4 * s, b.y - 12 * s, 6 * s);
  if (b.berries > 0) {
    ctx.fillStyle = '#ff4d4d';
    const sway = Math.sin(t * 1.3 + b.x) * 0.8;
    circle(ctx, b.x - 8 * s + sway, b.y - 10 * s, 3 * s);
    circle(ctx, b.x + 2 * s, b.y - 14 * s, 3 * s);
    circle(ctx, b.x + 9 * s + sway, b.y - 7 * s, 3 * s);
    circle(ctx, b.x - 1 * s, b.y - 4 * s, 2.6 * s);
  }
}

// ---- structures --------------------------------------------------------

function drawFire(ctx, f, t) {
  ctx.save();
  ctx.translate(f.x, f.y);
  const flick = 1 + Math.sin(t * 9) * 0.06 + Math.sin(t * 23) * 0.04;
  // Glow.
  const glow = ctx.createRadialGradient(0, -12, 8, 0, -12, 120);
  glow.addColorStop(0, 'rgba(255,150,50,0.5)');
  glow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = glow;
  circle(ctx, 0, -12, 120);
  // Stone ring.
  ctx.fillStyle = '#7c8894';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    circle(ctx, Math.cos(a) * 20, Math.sin(a) * 13 - 2, 4.5);
  }
  // Logs.
  ctx.strokeStyle = '#5a3a20';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13, 4); ctx.lineTo(13, -8);
  ctx.moveTo(13, 4); ctx.lineTo(-13, -8);
  ctx.stroke();
  // Flame: three layered teardrops.
  const flame = (scale, color, lift) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -34 * scale * flick - lift);
    ctx.bezierCurveTo(11 * scale, -16 * scale, 9 * scale, -2, 0, 2);
    ctx.bezierCurveTo(-9 * scale, -2, -11 * scale, -16 * scale, 0, -34 * scale * flick - lift);
    ctx.fill();
  };
  flame(1.15, '#ff6a00', 0);
  flame(0.8, '#ffa62b', 2);
  flame(0.45, '#ffe08a', 4);
  ctx.restore();
}

function drawWall(ctx, wSeg) {
  // A curved palisade: six logs set along the ring arc, each pointing
  // outward from the camp, with a rope lashed across them — so the wall
  // reads as a ring around the fire, not a pile of loose logs.
  const span = (Math.PI * 2) / WALL_MAX_SEGMENTS;
  const broken = wSeg.hp < wSeg.maxHp;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(wSeg.x, wSeg.y + 5, 36, 7, wSeg.angle, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const a = wSeg.angle - span / 2 + (span * (i + 0.5)) / 5;
    const lx = Math.cos(a) * WALL_RADIUS;
    const ly = Math.sin(a) * WALL_RADIUS;
    const isBroken = broken && (i === 1 || i === 3);
    const h = 30 - (isBroken ? 12 : 0);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = i % 2 === 0 ? '#7a5a34' : '#6b4e2c';
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(-4, -h + 5);
    ctx.lineTo(0, -h - 4);
    ctx.lineTo(4, -h + 5);
    ctx.lineTo(4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,150,0.28)';
    ctx.fillRect(-4, -h + 5, 2, h - 5);
    ctx.restore();
  }
  // Rope lashed across the logs.
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(CAMP.x, CAMP.y, WALL_RADIUS, wSeg.angle - span / 2, wSeg.angle + span / 2);
  ctx.stroke();
  ctx.restore();
}

// ---- creatures ----------------------------------------------------------

function drawPlayer(ctx, G, t) {
  const p = G.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ellipse(ctx, 0, 2, 15, 5);
  const bob = Math.sin(p.walk) * 1.5;
  const flip = Math.cos(p.face) < 0 ? -1 : 1;
  ctx.scale(flip, 1);
  // Legs.
  ctx.fillStyle = '#3a2a1c';
  const step = Math.sin(p.walk) * 4;
  ctx.fillRect(-7, -10 + Math.max(0, step) * 0.4, 5, 10);
  ctx.fillRect(2, -10 + Math.max(0, -step) * 0.4, 5, 10);
  // Tunic.
  ctx.fillStyle = '#e8823a';
  roundRect(ctx, -11, -30 + bob * 0.3, 22, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#c96a28';
  ctx.fillRect(-11, -14 + bob * 0.3, 22, 3);
  // Head.
  ctx.fillStyle = '#f2c48d';
  circle(ctx, 0, -38 + bob * 0.3, 9.5);
  ctx.fillStyle = '#2e1d12';
  ctx.beginPath();
  ctx.arc(0, -40 + bob * 0.3, 9.5, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-9.5, -40 + bob * 0.3, 19, 2.5);
  // Eye.
  ctx.fillStyle = '#1c1210';
  circle(ctx, 4, -38 + bob * 0.3, 1.6);
  // Spear in hand, when owned.
  if (p.hasSpear) {
    ctx.save();
    ctx.rotate(0.5);
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(12, 2);
    ctx.lineTo(12, -46);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.moveTo(12, -58);
    ctx.lineTo(16, -46);
    ctx.lineTo(8, -46);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Swing arc, drawn in world space after the body is restored: a bright
  // crescent slash, not a filled wedge.
  if (p.swing > 0) {
    ctx.restore();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.face);
    ctx.strokeStyle = 'rgba(255,244,200,0.6)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 70, -0.85, 0.85);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 80, -0.7, 0.7);
    ctx.stroke();
    ctx.restore();
    return;
  }
  ctx.restore();
}

function drawWolf(ctx, w, t) {
  ctx.save();
  ctx.translate(w.x, w.y);
  const fade = w.state === 'dead' ? Math.max(0, 1 - w.deadT / 2.5) : 1;
  ctx.globalAlpha = fade;
  // Ember glow in the fur: the wolf still reads in the dark.
  const glow = ctx.createRadialGradient(0, -12, 4, 0, -12, 52);
  glow.addColorStop(0, 'rgba(255,122,26,0.22)');
  glow.addColorStop(1, 'rgba(255,122,26,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -12, 52, 0, Math.PI * 2);
  ctx.fill();
  if (w.state === 'dead') ctx.rotate(1.35);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ellipse(ctx, 0, 3, 24, 6);
  const flip = Math.cos(w.angle) < 0 ? -1 : 1;
  ctx.scale(flip, 1);
  const trot = Math.sin(w.trot) * 5;
  // Legs.
  ctx.strokeStyle = '#241a16';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -6); ctx.lineTo(-14 + trot * 0.5, 4);
  ctx.moveTo(14, -6); ctx.lineTo(14 - trot * 0.5, 4);
  ctx.moveTo(-6, -6); ctx.lineTo(-6 - trot * 0.5, 4);
  ctx.moveTo(6, -6); ctx.lineTo(6 + trot * 0.5, 4);
  ctx.stroke();
  // Tail.
  ctx.strokeStyle = '#2e211b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-22, -14);
  ctx.quadraticCurveTo(-32, -22, -28, -30 + Math.sin(t * 3 + w.x) * 3);
  ctx.stroke();
  // Body.
  ctx.fillStyle = w.flash > 0 ? '#8a6a5a' : '#33261f';
  ellipse(ctx, 0, -12, 24, 11);
  // Head with ears and snout.
  ctx.fillStyle = w.flash > 0 ? '#8a6a5a' : '#3a2b22';
  ctx.beginPath();
  ctx.moveTo(16, -26);
  ctx.lineTo(20, -36);
  ctx.lineTo(25, -25);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -24);
  ctx.lineTo(28, -34);
  ctx.lineTo(32, -23);
  ctx.closePath();
  ctx.fill();
  circle(ctx, 22, -20, 10);
  ctx.fillStyle = '#241a16';
  ellipse(ctx, 31, -18, 6, 4);
  // Glowing eyes.
  ctx.fillStyle = '#ff7a1a';
  circle(ctx, 20, -23, 2.4);
  circle(ctx, 26, -24, 2.4);
  // Teeth when chewing or chasing.
  if (w.state === 'chew' || w.state === 'chase') {
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.moveTo(28, -14);
    ctx.lineTo(30, -11);
    ctx.lineTo(32, -14);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Wound ticks above a hurt wolf.
  if (w.hp < 2 && w.state !== 'dead') {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, w.x - 13, w.y - 52, 26, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#ff5d5d';
    ctx.fillRect(w.x - 11, w.y - 50, 22 * (w.hp / 2), 2.5);
  }
}

// ---- particles, floats, gather ring -------------------------------------

function drawParticles(ctx, G) {
  for (const pt of G.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max) * 0.8;
    ctx.fillStyle = pt.color;
    circle(ctx, pt.x, pt.y, pt.r);
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, G) {
  ctx.textAlign = 'center';
  ctx.font = '800 15px system-ui, sans-serif';
  for (const f of G.floats) {
    ctx.globalAlpha = Math.min(1, f.life / (f.max * 0.5));
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    const y = f.y - (1 - f.life / f.max) * 34;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillText(f.text, f.x, y);
  }
  ctx.globalAlpha = 1;
}

function drawGatherRing(ctx, G) {
  const p = G.player;
  const tgt = p.gatherTarget;
  if (!tgt) return;
  const n = tgt.node;
  const frac = p.gatherT / 0.85;
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(n.x, n.y - 20, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,233,196,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(n.x, n.y - 20, 26, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
}

// ---- lighting, sky, vignette --------------------------------------------

function drawLighting(ctx, G) {
  const dark = darknessOf(G.time);
  if (dark < 0.03) return;
  const lctx = getLightCtx();
  const cam = G.camera;
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(7,9,26,${dark})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const punch = (wx, wy, r, strength) => {
    const sx = (wx - cam.x) * cam.zoom + VIEW_W / 2;
    const sy = (wy - cam.y) * cam.zoom + VIEW_H / 2;
    const grad = lctx.createRadialGradient(sx, sy, 4, sx, sy, r * cam.zoom);
    grad.addColorStop(0, `rgba(0,0,0,${strength})`);
    grad.addColorStop(0.6, `rgba(0,0,0,${strength * 0.85})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = grad;
    lctx.beginPath();
    lctx.arc(sx, sy, r * cam.zoom, 0, Math.PI * 2);
    lctx.fill();
  };
  const fire = G.structures.fire;
  if (fire && fire.lit) punch(fire.x, fire.y - 10, 340, 0.96);
  punch(G.player.x, G.player.y - 10, 150, 0.65);
  for (const l of G.world.lava) punch(l.x, l.y, 190, 0.5);
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawSkyTint(ctx, G) {
  const tint = skyTint(G.time);
  if (tint.a <= 0.01) return;
  ctx.fillStyle = `rgba(${tint.r},${tint.g},${tint.b},${tint.a})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawVignette(ctx) {
  const grad = ctx.createRadialGradient(
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42,
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85,
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// ---- main entry -----------------------------------------------------------

/**
 * Draw one frame. World space is centred on the camera; the HUD is drawn
 * in screen space afterwards by hud.js.
 */
export function drawScene(ctx, G) {
  const t = G.frozenT ?? G.animT;
  const cam = G.camera;
  ctx.save();
  // Camera shake on bites.
  const shake = G.shake > 0 ? G.shake * 8 : 0;
  const shx = shake ? (Math.sin(t * 61) * shake) : 0;
  const shy = shake ? (Math.cos(t * 53) * shake) : 0;
  ctx.translate(VIEW_W / 2 - cam.x * cam.zoom + shx, VIEW_H / 2 - cam.y * cam.zoom + shy);
  ctx.scale(cam.zoom, cam.zoom);

  drawGround(ctx, G, t);

  // One sorted pass: nodes, structures and creatures by their y, so
  // nearer things overlap farther things.
  const drawables = [];
  for (const tr of G.world.trees) drawables.push({ y: tr.y, fn: () => drawTree(ctx, tr, t) });
  for (const st of G.world.stones) drawables.push({ y: st.y, fn: () => drawStone(ctx, st) });
  for (const b of G.world.bushes) drawables.push({ y: b.y, fn: () => drawBush(ctx, b, t) });
  for (const wSeg of G.structures.walls) drawables.push({ y: wSeg.y, fn: () => drawWall(ctx, wSeg) });
  if (G.structures.fire) {
    drawables.push({ y: G.structures.fire.y, fn: () => drawFire(ctx, G.structures.fire, t) });
  }
  for (const pelt of G.pelts) {
    drawables.push({
      y: pelt.y,
      fn: () => {
        ctx.fillStyle = '#a8845c';
        ellipse(ctx, pelt.x, pelt.y, 12, 6);
        ctx.fillStyle = '#c9a173';
        ellipse(ctx, pelt.x, pelt.y - 2, 8, 3.5);
      },
    });
  }
  drawables.push({ y: G.player.y, fn: () => drawPlayer(ctx, G, t) });
  for (const w of G.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, t) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  drawGatherRing(ctx, G);
  drawParticles(ctx, G);
  drawFloats(ctx, G);
  ctx.restore();

  drawLighting(ctx, G);
  drawSkyTint(ctx, G);
  drawVignette(ctx);
}
