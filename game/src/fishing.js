// Emberwood — fishing.js: the pond finally earns its keep. Fish swim
// the pond all day; stand at its edge and E casts a line, a bobber
// bobs, and after a few seconds a fish bites — the bobber dips and a
// gold "!" flashes. Reel in (E) inside the bite window and the catch
// is yours: a raw fish, cooked at a campfire like meat. Reel in too
// soon and nothing bites; wait too long after the bite and the fish
// gets away. Fishing trades the one thing daylight never gives back —
// time — for food that never runs out, so it competes with chopping,
// building and hunting instead of replacing them.

export const FISH_BITE_MIN = 3; // seconds from cast to the earliest bite
export const FISH_BITE_MAX = 6; // ...and the latest
export const FISH_BITE_WINDOW = 1.6; // seconds to reel in once it bites
export const FISH_JUMP_PERIOD = 7; // seconds between a fish's jumps
export const FISH_JUMP_TIME = 0.9; // seconds a jump lasts

export function createPondFish(pond, count, seedBase) {
  // Fish live inside the pond ellipse, each on its own slow circuit, so
  // the pond reads as alive even before anyone fishes it.
  const fish = [];
  for (let i = 0; i < count; i++) {
    const a = (i / Math.max(1, count)) * Math.PI * 2 + (seedBase || 1) * 0.7;
    fish.push({
      x: pond.x + Math.cos(a) * pond.rx * 0.45,
      y: pond.y + Math.sin(a) * pond.ry * 0.45,
      angle: a,
      seed: (seedBase || 1) + i * 1.7,
    });
  }
  return fish;
}

// How high a fish is out of the water right now: 0 while it swims, a
// smooth arc while it jumps. A pure function of time and the fish's
// seed, so a staged frame always shows the same jump.
export function fishJumpHeight(fish, time) {
  const cycle = (time + fish.seed * FISH_JUMP_PERIOD * 0.31) % FISH_JUMP_PERIOD;
  if (cycle > FISH_JUMP_TIME) return 0;
  return Math.sin((cycle / FISH_JUMP_TIME) * Math.PI) * 26;
}

// How far a point is from the pond's edge, in world units: 0 on the
// rim, growing as you walk away. Inside the pond counts as 0 too —
// the player is pushed out of the water, so that side never applies.
export function pondEdgeDistance(pond, x, y) {
  const qx = (x - pond.x) / pond.rx;
  const qy = (y - pond.y) / pond.ry;
  const q = Math.sqrt(qx * qx + qy * qy);
  if (q <= 1) return 0;
  return (q - 1) * Math.min(pond.rx, pond.ry);
}

// Cast a line: the bobber lands just inside the pond on the player's
// side, and the bite is scheduled a few seconds out. False when a line
// is already in the water or the player stands too far from the pond.
export function castFishingLine(world) {
  if (world.fishing.cast) return false;
  const p = world.player;
  if (pondEdgeDistance(world.pond, p.x, p.y) > 120) return false;
  const a = Math.atan2(p.y - world.pond.y, p.x - world.pond.x);
  const bx = world.pond.x + Math.cos(a) * world.pond.rx * 0.82;
  const by = world.pond.y + Math.sin(a) * world.pond.ry * 0.82;
  world.fishing.cast = {
    x: bx, y: by, t: 0,
    biteAt: FISH_BITE_MIN + Math.random() * (FISH_BITE_MAX - FISH_BITE_MIN),
    state: 'waiting', // waiting | biting
  };
  return true;
}

// Advance the line one step. Returns 'missed' once, on the step the
// bite window closes with no reel-in, so the caller can say so.
export function updateFishing(world, dt) {
  const cast = world.fishing.cast;
  if (!cast) return null;
  cast.t += dt;
  if (cast.state === 'waiting' && cast.t >= cast.biteAt) {
    cast.state = 'biting';
  } else if (cast.state === 'biting' && cast.t >= cast.biteAt + FISH_BITE_WINDOW) {
    world.fishing.cast = null;
    return 'missed';
  }
  return null;
}

// Reel the line in. 'caught' when the fish is biting, 'early' when it
// never bit, 'none' when no line is in the water.
export function reelFishingLine(world) {
  const cast = world.fishing.cast;
  if (!cast) return 'none';
  world.fishing.cast = null;
  if (cast.state !== 'biting') return 'early';
  world.inv.fish += 1;
  world.stats.fished += 1;
  return 'caught';
}
