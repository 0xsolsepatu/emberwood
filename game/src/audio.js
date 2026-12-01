// Emberwood — audio.js: every sound is synthesised with WebAudio, so the
// game ships no audio files and plays with no network. Each effect is one
// small function; the fire crackle is a short filtered-noise burst the
// game fires on a timer instead of a loop, which keeps it cheap.

export function createAudio() {
  const audio = { ctx: null, muted: false, master: null };

  audio.ensure = function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.35;
      audio.master.connect(audio.ctx.destination);
    } catch (err) {
      audio.ctx = null;
    }
  };

  function tone(freq, dur, type, vol, slideTo) {
    if (!audio.ctx || audio.muted) return;
    const t0 = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (!audio.ctx || audio.muted) return;
    const t0 = audio.ctx.currentTime;
    const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buf;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const g = audio.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(audio.master);
    src.start(t0);
  }

  audio.chop = function chop() {
    noise(0.09, 0.35, 900);
    tone(140, 0.08, 'triangle', 0.25, 70);
  };
  audio.pickup = function pickup() {
    tone(660, 0.09, 'sine', 0.18, 990);
  };
  audio.eat = function eat() {
    tone(220, 0.07, 'square', 0.12, 160);
    setTimeout(() => tone(180, 0.07, 'square', 0.1, 130), 90);
  };
  audio.hurt = function hurt() {
    tone(110, 0.22, 'sawtooth', 0.25, 55);
    noise(0.15, 0.2, 500);
  };
  audio.wolfDie = function wolfDie() {
    tone(320, 0.3, 'sawtooth', 0.18, 60);
  };
  audio.howl = function howl() {
    tone(520, 0.9, 'sine', 0.12, 880);
    setTimeout(() => tone(760, 0.7, 'sine', 0.08, 480), 350);
  };
  audio.build = function build() {
    tone(392, 0.1, 'triangle', 0.2);
    setTimeout(() => tone(523, 0.12, 'triangle', 0.2), 90);
    setTimeout(() => tone(659, 0.16, 'triangle', 0.2), 180);
  };
  audio.craft = function craft() {
    tone(523, 0.1, 'sine', 0.18, 784);
    setTimeout(() => tone(784, 0.14, 'sine', 0.16), 100);
  };
  audio.cook = function cook() {
    tone(440, 0.12, 'sine', 0.15, 660);
  };
  audio.crackle = function crackle() {
    noise(0.05, 0.1, 2400);
  };
  audio.dawn = function dawn() {
    [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.14), i * 120));
  };
  audio.gameOver = function gameOver() {
    [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.16), i * 220));
  };
  audio.win = function win() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.16), i * 140));
  };
  audio.denied = function denied() {
    tone(160, 0.12, 'square', 0.12, 120);
  };

  return audio;
}
