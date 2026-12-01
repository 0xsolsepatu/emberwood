// Emberwood — boar.js: the boar, the forest's daytime threat. Wolves own
// the night; boars own the day. A boar grazes until the player comes
// close, paws the ground in warning, then charges in a straight line at
// where the player stood. Dodge the charge and it is spent — the boar
// shakes itself off and goes back to grazing. A slain boar drops two raw
// meat, so the daytime threat is also the daytime hunt. Boars leave at
// dusk, when the wolves take over.

import { clamp, dist2 } from './random.js';

export const BOAR_HP = 45;
export const BOAR_BITE = 8;
export const BOAR_CHARGE_SPEED = 165;
export const BOAR_GRAZE_SPEED = 26;
export const BOAR_WARN_RANGE = 280;
export const BOAR_WARN_TIME = 0.6;
export const BOAR_CHARGE_TIME = 1.2;

export function createBoar(x, y, seed) {
  return {
    x, y, hp: BOAR_HP, state: 'graze', t: 0,
    dir: 0, chargeX: 0, chargeY: 0,
    biteCd: 0, flashT: 0, seed: seed || 1,
  };
}

// How many boars the day holds: none on day 1, then one more every two
// days, at most three.
export function boarCountForDay(day) {
  if (day < 2) return 0;
  return Math.min(1 + Math.floor(day / 2), 3);
}

export function spawnBoars(world) {
  const day = Math.floor(world.time / 120) + 1;
  const count = boarCountForDay(day);
  const p = world.player;
  for (let i = 0; i < count; i++) {
    const a = (i / Math.max(1, count)) * Math.PI * 2 + 0.7;
    const r = 480 + (i * 90);
    world.boars.push(createBoar(
      clamp(p.x + Math.cos(a) * r, 60, 2600 - 60),
      clamp(p.y + Math.sin(a) * r, 60, 1900 - 60),
      1 + i * 2.3,
    ));
  }
}

// One step of boar behaviour. onBite is called with the damage when a
// charge connects; the caller owns hurting the player.
export function updateBoars(world, dt, onBite) {
  const p = world.player;
  const speedFactor = world.rain ? 0.9 : 1;
  for (const b of world.boars) {
    if (b.flashT > 0) b.flashT -= dt;
    if (b.biteCd > 0) b.biteCd -= dt;
    const d = Math.sqrt(dist2(b.x, b.y, p.x, p.y));
    // A spike wall in the way hurts the boar and stops it this step.
    let blocked = false;
    for (const s of world.spikes) {
      if (dist2(b.x, b.y, s.x, s.y) < 46 * 46) {
        blocked = true;
        s.hp -= 14 * dt;
        b.hp -= 9 * dt;
        break;
      }
    }
    if (blocked) continue;
    if (b.state === 'graze') {
      // Slow wander, drifting on a slow circle.
      b.t += dt;
      b.dir = Math.sin(world.time * 0.4 + b.seed) * 1.2;
      b.x += Math.cos(b.dir) * BOAR_GRAZE_SPEED * dt;
      b.y += Math.sin(b.dir) * BOAR_GRAZE_SPEED * dt;
      b.x = clamp(b.x, 50, 2600 - 50);
      b.y = clamp(b.y, 50, 1900 - 50);
      if (d < BOAR_WARN_RANGE) {
        b.state = 'warn';
        b.t = 0;
      }
    } else if (b.state === 'warn') {
      // Pawing the ground: a readable beat before the charge.
      b.t += dt;
      b.dir = Math.atan2(p.y - b.y, p.x - b.x);
      if (b.t >= BOAR_WARN_TIME) {
        b.state = 'charge';
        b.t = 0;
        b.chargeX = p.x;
        b.chargeY = p.y;
      }
    } else if (b.state === 'charge') {
      b.t += dt;
      const cx = b.chargeX - b.x;
      const cy = b.chargeY - b.y;
      const len = Math.hypot(cx, cy) || 1;
      const sp = BOAR_CHARGE_SPEED * speedFactor;
      b.x += (cx / len) * sp * dt;
      b.y += (cy / len) * sp * dt;
      b.dir = Math.atan2(cy, cx);
      if (d < 34 && b.biteCd <= 0) {
        b.biteCd = 1.2;
        b.state = 'graze';
        b.t = 0;
        if (onBite) onBite(BOAR_BITE, b);
      } else if (b.t >= BOAR_CHARGE_TIME) {
        b.state = 'graze';
        b.t = 0;
      }
    }
  }
  world.boars = world.boars.filter((b) => b.hp > 0);
  world.spikes = world.spikes.filter((s) => s.hp > 0);
}
