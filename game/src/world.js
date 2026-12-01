// Ashfall Isle — the island itself. Builds every tree, stone, bush, ember
// crack and lava pool from one seed, so the island is identical on every
// load and every staged screenshot is a real piece of this same world.
import {
  CAMP, CAMP_CLEAR_RADIUS, WORLD_H, WORLD_W, WORLD_SEED, clamp, mulberry32,
} from './config.js';

/** Scatter points with a minimum gap, kept out of the camp clearing. */
function scatter(rand, count, minGap, margin) {
  const pts = [];
  let guard = 0;
  while (pts.length < count && guard < count * 60) {
    guard += 1;
    const x = (rand() * 2 - 1) * (WORLD_W / 2 - margin);
    const y = (rand() * 2 - 1) * (WORLD_H / 2 - margin);
    if (Math.hypot(x - CAMP.x, y - CAMP.y) < CAMP_CLEAR_RADIUS + 30) continue;
    let ok = true;
    for (const p of pts) {
      if (Math.hypot(p.x - x, p.y - y) < minGap) { ok = false; break; }
    }
    if (ok) pts.push({ x, y });
  }
  return pts;
}

/**
 * Grow the island. Returns plain data only — no drawing here — so the
 * renderer and the staging code share exactly the same island.
 */
export function buildWorld(seed = WORLD_SEED) {
  const rand = mulberry32(seed);

  const trees = scatter(rand, 64, 95, 60).map((p) => ({
    ...p,
    s: 0.85 + rand() * 0.4, // size jitter
    lean: (rand() - 0.5) * 0.12,
    hits: 3, // chops before the tree is a stump
    glow: rand(),
  }));
  const stones = scatter(rand, 38, 80, 60).map((p) => ({
    ...p, s: 0.8 + rand() * 0.5, hits: 3, tilt: (rand() - 0.5) * 0.5,
  }));
  const bushes = scatter(rand, 30, 85, 60).map((p) => ({
    ...p, s: 0.85 + rand() * 0.35, berries: 2, regrowAt: 0,
  }));

  // Ember cracks: glowing fault lines in the basalt.
  const cracks = [];
  for (let i = 0; i < 46; i += 1) {
    const x = (rand() * 2 - 1) * (WORLD_W / 2 - 80);
    const y = (rand() * 2 - 1) * (WORLD_H / 2 - 80);
    if (Math.hypot(x - CAMP.x, y - CAMP.y) < CAMP_CLEAR_RADIUS) continue;
    const segs = 3 + Math.floor(rand() * 3);
    const pts = [{ x, y }];
    let a = rand() * Math.PI * 2;
    for (let s = 0; s < segs; s += 1) {
      a += (rand() - 0.5) * 1.1;
      const len = 14 + rand() * 22;
      pts.push({
        x: pts[pts.length - 1].x + Math.cos(a) * len,
        y: pts[pts.length - 1].y + Math.sin(a) * len,
      });
    }
    cracks.push({ pts, pulse: rand() * Math.PI * 2 });
  }

  // Ground dressing: soft dark patches, speckles and dry grass tufts.
  const patches = [];
  for (let i = 0; i < 56; i += 1) {
    patches.push({
      x: (rand() * 2 - 1) * (WORLD_W / 2 - 60),
      y: (rand() * 2 - 1) * (WORLD_H / 2 - 60),
      rx: 90 + rand() * 190,
      ry: 60 + rand() * 120,
      tone: rand(),
    });
  }
  const speckles = [];
  for (let i = 0; i < 520; i += 1) {
    speckles.push({
      x: (rand() * 2 - 1) * (WORLD_W / 2 - 20),
      y: (rand() * 2 - 1) * (WORLD_H / 2 - 20),
      r: 1 + rand() * 2.4,
      warm: rand() < 0.35,
    });
  }
  const tufts = [];
  for (let i = 0; i < 200; i += 1) {
    tufts.push({
      x: (rand() * 2 - 1) * (WORLD_W / 2 - 30),
      y: (rand() * 2 - 1) * (WORLD_H / 2 - 30),
      a: rand() * Math.PI,
      s: 0.7 + rand() * 0.7,
    });
  }

  // Lava pools hug the island's rim: the edge of the world glows.
  const lava = [
    { x: -WORLD_W / 2 + 170, y: -WORLD_H / 2 + 210, rx: 150, ry: 95 },
    { x: WORLD_W / 2 - 190, y: -WORLD_H / 2 + 260, rx: 170, ry: 100 },
    { x: -WORLD_W / 2 + 230, y: WORLD_H / 2 - 220, rx: 160, ry: 90 },
    { x: WORLD_W / 2 - 210, y: WORLD_H / 2 - 260, rx: 150, ry: 110 },
  ];

  return { trees, stones, bushes, cracks, patches, speckles, tufts, lava };
}

/** Keep a point inside the island. */
export function clampToWorld(x, y, margin = 24) {
  return {
    x: clamp(x, -WORLD_W / 2 + margin, WORLD_W / 2 - margin),
    y: clamp(y, -WORLD_H / 2 + margin, WORLD_H / 2 - margin),
  };
}
