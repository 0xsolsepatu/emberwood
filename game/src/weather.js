// Emberwood — weather.js: rain, the one weather the forest gets, and
// what it does to the game. Rain is not decoration: fires burn twice as
// fast in it, garden beds drink it and grow twice as fast, and wolves
// hunt a little slower through it. Every effect here is a pure function
// of the rain flag, so the rules stay testable and the rain drawing is a
// pure function of time, so a staged frame always looks the same.

export function fireBurnSeconds(isRaining, night) {
  // Base burn: 30 s a log at night, 60 s by day; rain doubles the burn.
  const base = night ? 30 : 60;
  return isRaining ? base / 2 : base;
}

export function gardenGrowthRate(isRaining) {
  // Garden growth per second of game time; rain doubles it.
  return isRaining ? 2 : 1;
}

export function wolfSpeedFactor(isRaining) {
  return isRaining ? 0.9 : 1;
}

export function boarSpeedFactor(isRaining) {
  return isRaining ? 0.9 : 1;
}

// Rain streaks across the whole screen. Positions come from a fixed
// arithmetic pattern over the streak index and the game time, never from
// Math.random, so the same time always draws the same rain.
export function drawRain(ctx, viewW, viewH, time) {
  const count = 90;
  ctx.save();
  ctx.strokeStyle = 'rgba(174, 194, 224, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const fall = (i * 173 + time * 620) % (viewH + 80);
    const drift = (i * 97 + time * 130) % (viewW + 80);
    const x = drift - 40;
    const y = fall - 40;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 22);
  }
  ctx.stroke();
  ctx.restore();
}
