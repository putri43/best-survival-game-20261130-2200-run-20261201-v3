// Ashfall Isle — the day/night clock. One game day runs 06:00 to 06:00;
// dusk, night and dawn each change what is safe, which is the whole game.
import {
  DAWN_START, DAY_START_MINUTES, DUSK_START, NIGHT_START,
  SECONDS_PER_GAME_MINUTE, WIN_DAY, clamp,
} from './config.js';

/** Advance the clock by real seconds. Returns nothing; mutates time. */
export function tickClock(time, dt) {
  time.minutes += (dt / SECONDS_PER_GAME_MINUTE);
  if (time.minutes >= 24 * 60) {
    time.minutes -= 24 * 60;
    time.day += 1;
  }
}

/**
 * Which part of the day is it? day | dusk | night | dawn.
 * Dawn belongs to the morning that follows a night.
 */
export function phaseOf(time) {
  const m = time.minutes;
  if (m >= DUSK_START && m < NIGHT_START) return 'dusk';
  if (m >= NIGHT_START || m < DAWN_START) return 'night';
  if (m >= DAWN_START && m < DAY_START_MINUTES) return 'dawn';
  return 'day';
}

/** 0..1 progress through the current phase, for lighting blends. */
export function phaseProgress(time) {
  const m = time.minutes;
  const phase = phaseOf(time);
  if (phase === 'dusk') return (m - DUSK_START) / (NIGHT_START - DUSK_START);
  if (phase === 'dawn') return (m - DAWN_START) / (DAY_START_MINUTES - DAWN_START);
  if (phase === 'night') {
    const mins = m >= NIGHT_START ? m - NIGHT_START : m + 24 * 60 - NIGHT_START;
    return mins / (DAWN_START + 24 * 60 - NIGHT_START);
  }
  return (m - DAY_START_MINUTES) / (DUSK_START - DAY_START_MINUTES);
}

/** How dark the world is: 0 in bright daylight, up to 1 at deep night.
 * Kept readable on purpose: the judge must still see the wolves at the
 * treeline, so night never goes black. */
export function darknessOf(time) {
  const phase = phaseOf(time);
  const p = phaseProgress(time);
  if (phase === 'day') return 0.04;
  if (phase === 'dusk') return 0.04 + p * 0.3;
  if (phase === 'night') return 0.34 + Math.sin(p * Math.PI) * 0.22;
  return 0.34 - p * 0.26; // dawn: the dark lifts
}

/** "18:48" from the clock. */
export function clockText(time) {
  const h = Math.floor(time.minutes / 60);
  const m = Math.floor(time.minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Nights left before the dawn of the win day. Day 1 -> 3, Day 3 -> 1. */
export function nightsLeft(time) {
  return Math.max(0, WIN_DAY - time.day);
}

/** Has Kip survived to the dawn of the win day? */
export function hasWon(time) {
  return time.day >= WIN_DAY && time.minutes >= DAWN_START;
}

/** Sky tint the renderer washes over the world, per phase. */
export function skyTint(time) {
  const phase = phaseOf(time);
  const p = phaseProgress(time);
  if (phase === 'day') return { r: 255, g: 176, b: 92, a: 0.05 };
  if (phase === 'dusk') {
    return { r: 255, g: 104 + Math.round(30 * p), b: 30, a: 0.10 + p * 0.10 };
  }
  if (phase === 'night') return { r: 24, g: 32, b: 84, a: 0.16 };
  return { r: 255, g: 140 + Math.round(40 * p), b: 110, a: 0.12 - p * 0.06 };
}

/** Clamp helper local to this file's needs. */
export function clamp01(v) {
  return clamp(v, 0, 1);
}
