// Ashfall Isle — boot and the game loop. Builds the state, reads input,
// steps the clock, the player and the wolves, and draws scene + HUD.
// A `#shot=N` hash stages one frozen screenshot frame instead of play.
import {
  CAMP, HP_MAX, HUNGER_MAX, VIEW_H, VIEW_W, WORLD_SEED, ZOOM, mulberry32,
} from './config.js';
import { buildWorld } from './world.js';
import { hasWon, phaseOf, tickClock } from './clock.js';
import { createInput } from './input.js';
import { updatePlayer } from './player.js';
import { updateWolves } from './wolves.js';
import { buildCampfire, buildWall, craftSpear } from './structures.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { stageShot } from './stage.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

/** Fresh state for a new game. */
function newGame() {
  return {
    time: { day: 1, minutes: 6 * 60 },
    hp: HP_MAX,
    hunger: HUNGER_MAX,
    inv: { wood: 0, stone: 0, berry: 0, pelt: 0 },
    player: {
      x: CAMP.x - 60, y: CAMP.y + 90,
      face: -Math.PI / 2, walk: 0,
      swing: 0, swingCooldown: 0,
      gatherT: 0, gatherTarget: null,
      hasSpear: false, starveT: 0,
    },
    structures: { fire: null, walls: [] },
    wolves: [],
    pelts: [],
    floats: [],
    particles: [],
    world: buildWorld(WORLD_SEED),
    camera: { x: CAMP.x - 60, y: CAMP.y + 90, zoom: ZOOM },
    cameraLocked: false,
    caption: 'Day 1 — gather wood, stone and berries before dark',
    toast: '',
    toastT: 0,
    won: false,
    dead: false,
    gathered: 0,
    kills: 0,
    spawnT: 0,
    shake: 0,
    animT: 0,
    frozenT: null,
    staged: 0,
    lastPhase: 'day',
    rand: mulberry32(99),
  };
}

const G = newGame();
const input = createInput(canvas);

// Staged screenshot? The hash stages the scene and freezes the frame.
// A hash change after load reloads, so a fresh state is staged each time.
const shotMatch = location.hash.match(/#shot=(\d)/);
if (shotMatch) {
  const name = stageShot(G, Number(shotMatch[1]));
  if (name) document.title = `Ashfall Isle — ${name}`;
}
window.addEventListener('hashchange', () => location.reload());

// Play-test hook: the console can read window.__game for state.
window.__game = G;

/** One-shot keys: true only on the frame the key goes down. */
const prevKeys = {};
function pressed(code) {
  const now = !!input.keys[code];
  const was = !!prevKeys[code];
  prevKeys[code] = now;
  return now && !was;
}

function say(msg) {
  if (!msg) return;
  G.toast = msg;
  G.toastT = 2.2;
}

function updateParticles(dt) {
  // Embers rise from a lit campfire.
  const fire = G.structures.fire;
  if (fire && fire.lit && G.particles.length < 150) {
    for (let i = 0; i < 2; i += 1) {
      G.particles.push({
        x: fire.x + (G.rand() - 0.5) * 26,
        y: fire.y - 18,
        r: 1 + G.rand() * 1.8,
        color: '#ffb347',
        life: 0.9 + G.rand() * 0.5,
        max: 1.4,
        vx: (G.rand() - 0.5) * 10,
        vy: -34 - G.rand() * 22,
      });
    }
  }
  // Ash drifts across the island.
  if (G.particles.length < 120 && G.rand() < 0.35) {
    G.particles.push({
      x: G.camera.x + (G.rand() * 2 - 1) * 340,
      y: G.camera.y + (G.rand() * 2 - 1) * 190,
      r: 1 + G.rand() * 1.6,
      color: '#c9b8a6',
      life: 6,
      max: 6,
      vx: -9 - G.rand() * 8,
      vy: 5 + G.rand() * 7,
    });
  }
  for (const pt of G.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  G.particles = G.particles.filter((pt) => pt.life > 0);
}

function updateFloats(dt) {
  for (const f of G.floats) f.life -= dt;
  G.floats = G.floats.filter((f) => f.life > 0);
}

function followCamera(dt) {
  if (G.cameraLocked) return;
  const p = G.player;
  const k = 1 - Math.exp(-5 * dt);
  G.camera.x += (p.x - G.camera.x) * k;
  G.camera.y += (p.y - G.camera.y) * k;
  G.camera.x = Math.max(-980, Math.min(980, G.camera.x));
  G.camera.y = Math.max(-720, Math.min(720, G.camera.y));
}

function onPhaseChange(now, before) {
  if (now === 'dawn' && before === 'night') {
    // Dawn heals one heart and the bushes fruit again.
    G.hp = Math.min(HP_MAX, G.hp + 1);
    for (const b of G.world.bushes) {
      if (b.regrowAt <= G.time.day) b.berries = 2;
    }
    G.caption = `Dawn of Day ${G.time.day} — Kip survived the night`;
  }
  if (now === 'dusk' && before === 'day') {
    G.caption = 'Dusk — the wolves are at the treeline';
  }
  if (now === 'night' && before === 'dusk') {
    G.caption = 'Night — hold the light!';
  }
  if (now === 'day' && before === 'dawn') {
    G.caption = `Day ${G.time.day} — gather while the sun is up`;
  }
}

function step(dt) {
  G.animT += dt;
  if (G.shake > 0) G.shake -= dt;
  if (G.toastT > 0) G.toastT -= dt;

  const before = phaseOf(G.time);
  tickClock(G.time, dt);
  const now = phaseOf(G.time);
  if (now !== before) onPhaseChange(now, before);
  G.lastPhase = now;

  const acted = {
    eat: pressed('KeyQ'),
    swing: pressed('Space') || input.pointer.clicked,
  };
  input.pointer.clicked = false;

  if (pressed('Digit1')) say(buildCampfire(G));
  if (pressed('Digit2')) say(buildWall(G));
  if (pressed('Digit3')) say(craftSpear(G));
  if (pressed('KeyR') && (G.won || G.dead)) location.reload();

  updatePlayer(G, input, dt, acted);
  updateWolves(G, dt, now, G.rand);
  updateParticles(dt);
  updateFloats(dt);
  followCamera(dt);

  if (hasWon(G.time) && !G.won) {
    G.won = true;
    G.caption = 'Dawn of Day 4 — Kip survived';
  }
}

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - (frame.last ?? nowMs)) / 1000 || 0.016);
  frame.last = nowMs;
  if (G.frozenT === null && !document.hidden) step(dt);
  drawScene(ctx, G);
  drawHud(ctx, G);
  const phase = phaseOf(G.time);
  statusEl.textContent = G.won
    ? 'You survived to dawn of Day 4.'
    : G.dead
      ? 'Kip fell. Press R to try again.'
      : `Day ${G.time.day}, ${phase}. Hearts ${G.hp} of ${HP_MAX}, hunger ${Math.round(G.hunger)}. Wood ${G.inv.wood}, stone ${G.inv.stone}, berries ${G.inv.berry}, pelts ${G.inv.pelt}.`;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
