// Synthesized sound effects, built from filtered noise and short resonant "pings".
// Every recipe randomizes timing, pitch and level a little, so repeated clicks never
// sound like the same sample twice — a big part of what makes them read as real.
//
// Recipes take a BaseAudioContext so they can also be rendered offline (for level checks).

export type OneShot = (c: BaseAudioContext, out: AudioNode, at: number) => void;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

const noiseBuffers = new Map<number, AudioBuffer>();
function noise(c: BaseAudioContext): AudioBufferSourceNode {
  let buffer = noiseBuffers.get(c.sampleRate);
  if (!buffer) {
    buffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(c.sampleRate, buffer);
  }
  const src = c.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  return src;
}

/** Gain node with a fast attack and exponential decay — the shape of most percussive sounds. */
function envelope(c: BaseAudioContext, at: number, attack: number, peak: number, decay: number) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  return g;
}

type NoiseOpts = {
  type: BiquadFilterType;
  freq: number;
  freqEnd?: number;
  q?: number;
  attack?: number;
  peak: number;
  decay: number;
};

/** A burst of filtered noise: taps, clicks, thumps, breaths. */
function hiss(c: BaseAudioContext, out: AudioNode, at: number, o: NoiseOpts) {
  const src = noise(c);
  const filter = c.createBiquadFilter();
  filter.type = o.type;
  filter.Q.value = o.q ?? 1;
  filter.frequency.setValueAtTime(o.freq, at);
  const attack = o.attack ?? 0.002;
  if (o.freqEnd) filter.frequency.exponentialRampToValueAtTime(o.freqEnd, at + attack + o.decay);
  const env = envelope(c, at, attack, o.peak, o.decay);
  src.connect(filter).connect(env).connect(out);
  src.start(at, Math.random() * 1.5);
  src.stop(at + attack + o.decay + 0.05);
}

/** A decaying tone: resonances of wood, ceramic, metal; bubbles when the pitch glides. */
function ping(
  c: BaseAudioContext,
  out: AudioNode,
  at: number,
  freq: number,
  peak: number,
  decay: number,
  opts: { type?: OscillatorType; freqEnd?: number; glide?: number; attack?: number } = {},
) {
  const osc = c.createOscillator();
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(freq, at);
  if (opts.freqEnd) osc.frequency.exponentialRampToValueAtTime(opts.freqEnd, at + (opts.glide ?? decay));
  const attack = opts.attack ?? 0.002;
  const env = envelope(c, at, attack, peak, decay);
  osc.connect(env).connect(out);
  osc.start(at);
  osc.stop(at + attack + decay + 0.05);
}

// ---------------------------------------------------------------------------
// One-shot effects
// ---------------------------------------------------------------------------

/**
 * A small, careful sip of hot coffee: air drawn in over the surface of the liquid.
 * Soft breathy noise that brightens as it goes, a light irregular flutter where liquid
 * meets air, and a couple of tiny wet ticks. No swallow.
 */
export const sip: OneShot = (c, out, at) => {
  const length = rand(0.22, 0.32);

  const src = noise(c);
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 1.3;
  band.frequency.setValueAtTime(rand(1500, 1800), at);
  band.frequency.exponentialRampToValueAtTime(rand(2600, 3200), at + length);
  const highpass = c.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = 650;

  const shape = c.createGain();
  shape.gain.setValueAtTime(0.0001, at);
  shape.gain.exponentialRampToValueAtTime(0.45, at + 0.05);
  shape.gain.setValueAtTime(0.45, at + length * 0.7);
  shape.gain.exponentialRampToValueAtTime(0.0001, at + length + 0.05);

  // Liquid turbulence: a light, irregular flutter (never a steady buzz).
  const flutter = c.createGain();
  flutter.gain.setValueAtTime(1, at);
  for (let t = at + 0.03; t < at + length; t += rand(0.014, 0.03)) {
    flutter.gain.setTargetAtTime(rand(0.7, 1), t, 0.006);
  }

  src.connect(band).connect(highpass).connect(flutter).connect(shape).connect(out);
  src.start(at, Math.random());
  src.stop(at + length + 0.1);

  // A couple of tiny wet ticks from the liquid at the lip of the mug.
  const ticks = Math.round(rand(2, 4));
  for (let i = 0; i < ticks; i++) {
    const f = rand(1800, 2800);
    ping(c, out, at + rand(0.06, length * 0.9), f, rand(0.02, 0.045), 0.018, { freqEnd: f * 1.4, glide: 0.015 });
  }
};

/** Two-note wall-clock bell ("ding–dong"): mallet tick plus slightly detuned bell partials. */
export const chime: OneShot = (c, out, at) => {
  const partials: [ratio: number, level: number, decay: number][] = [
    [1, 0.22, 2.2],
    [2.0, 0.09, 1.4],
    [3.0, 0.05, 0.9],
    [4.16, 0.035, 0.55],
    [5.43, 0.02, 0.35],
  ];
  const notes: [freq: number, delay: number][] = [
    [659.25, 0],
    [523.25, rand(0.48, 0.55)],
  ];
  for (const [freq, delay] of notes) {
    const t = at + delay;
    hiss(c, out, t, { type: "bandpass", freq: 3200, q: 1, peak: 0.08, decay: 0.012 });
    for (const [ratio, level, decay] of partials) {
      // Two oscillators a hair apart beat slowly, like a real bell's shimmer.
      ping(c, out, t, freq * ratio, level, decay, { attack: 0.003 });
      ping(c, out, t, freq * ratio * 1.0022, level * 0.6, decay * 0.9, { attack: 0.003 });
    }
  }
};

/** A paper calendar swinging on its pin: a soft swish of the page, then it settles against the wall. */
export const flip: OneShot = (c, out, at) => {
  const length = rand(0.16, 0.22);
  hiss(c, out, at, { type: "bandpass", freq: rand(1100, 1400), freqEnd: rand(4000, 5000), q: 0.9, attack: 0.03, peak: 0.28, decay: length });
  // Faint crinkle of the paper edge.
  for (let i = 0; i < 6; i++) {
    hiss(c, out, at + rand(0.02, length), { type: "bandpass", freq: rand(3000, 6000), q: 2, peak: rand(0.03, 0.07), decay: 0.012, attack: 0.001 });
  }
  // The card tapping back against the wall.
  hiss(c, out, at + length + rand(0.03, 0.06), { type: "lowpass", freq: 650, peak: 0.25, decay: 0.04 });
};

/** Knuckles knocking twice on a wooden shelf. */
export const knock: OneShot = (c, out, at) => {
  const modes: [freq: number, level: number, decay: number][] = [
    [180, 0.35, 0.14],
    [410, 0.18, 0.09],
    [760, 0.09, 0.06],
    [1300, 0.04, 0.04],
  ];
  const hits: [delay: number, level: number][] = [
    [0, 1],
    [rand(0.14, 0.18), 0.8],
  ];
  for (const [delay, level] of hits) {
    const t = at + delay;
    const tune = rand(0.97, 1.03);
    hiss(c, out, t, { type: "lowpass", freq: 900, peak: 0.55 * level, decay: 0.035, attack: 0.001 });
    for (const [freq, l, decay] of modes) ping(c, out, t, freq * tune, l * level, decay, { attack: 0.001 });
  }
};

/** A fingertip tapping cork: soft, short and muffled. */
export const cork: OneShot = (c, out, at) => {
  hiss(c, out, at, { type: "lowpass", freq: rand(400, 500), peak: 0.5, decay: 0.05, attack: 0.002 });
  ping(c, out, at, rand(120, 140), 0.2, 0.06);
  hiss(c, out, at, { type: "bandpass", freq: 1800, q: 2, peak: 0.05, decay: 0.02 });
};

/** Leaves brushing past each other: a dense crackle of tiny, bright grains. */
export const rustle: OneShot = (c, out, at) => {
  const length = rand(0.4, 0.6);
  hiss(c, out, at, { type: "bandpass", freq: 4000, q: 0.7, peak: 0.035, decay: length, attack: length * 0.3 });
  for (let i = 0; i < 45; i++) {
    const pos = Math.random() ** 0.8;
    const swell = Math.sin(Math.PI * Math.min(1, pos * 1.15)); // louder in the middle of the gesture
    hiss(c, out, at + pos * length, {
      type: "bandpass",
      freq: rand(2500, 7500),
      q: rand(1, 3),
      peak: Math.max(0.002, rand(0.04, 0.13) * swell),
      decay: rand(0.008, 0.03),
      attack: 0.001,
    });
  }
};

// ---------------------------------------------------------------------------
// Ambience: evening birds outside the window
// ---------------------------------------------------------------------------

/**
 * One bird calling, somewhere outside. Mostly short melodic songs (the evening chorus of
 * blackbird/robin-like phrases), with the odd "tsip" pair and a distant trill.
 */
export function birdCall(c: BaseAudioContext, out: AudioNode, at: number) {
  const pan = c.createStereoPanner();
  pan.pan.value = rand(-0.9, 0.4); // the window is on the left
  const near = Math.random();
  const distance = c.createBiquadFilter();
  distance.type = "lowpass";
  distance.frequency.value = 4500 + near * 5000; // further birds lose their sparkle
  const level = c.createGain();
  level.gain.value = 0.35 + near * 0.65;
  level.connect(distance).connect(pan).connect(out);

  const kind = Math.random();
  if (kind < 0.55) song(c, level, at);
  else if (kind < 0.85) tsip(c, level, at);
  else trill(c, level, at);
}

/** A short melodic phrase: 4–8 slurred notes that wander up and down. */
function song(c: BaseAudioContext, out: AudioNode, at: number) {
  const notes = Math.round(rand(4, 8));
  let pitch = rand(1900, 2800);
  let t = at;
  for (let i = 0; i < notes; i++) {
    const length = rand(0.06, 0.16);
    pitch = Math.min(4200, Math.max(1500, pitch * rand(0.8, 1.25)));
    const shapes: [number, number][] = [
      [pitch * 0.85, pitch * 1.1], // rising slur
      [pitch * 1.15, pitch * 0.9], // falling slur
      [pitch, pitch * rand(0.97, 1.03)], // held note
    ];
    const [from, to] = shapes[Math.floor(Math.random() * shapes.length)];
    note(c, out, t, from, to, length, rand(0.03, 0.05));
    t += length + rand(0.02, 0.07);
  }
}

/** Two or three high, thin "tsip" calls. */
function tsip(c: BaseAudioContext, out: AudioNode, at: number) {
  const count = Math.round(rand(2, 3));
  const f = rand(5500, 7000);
  for (let i = 0; i < count; i++) note(c, out, at + i * rand(0.12, 0.2), f, f * 0.75, 0.04, 0.025);
}

/** A quick trill from further away. */
function trill(c: BaseAudioContext, out: AudioNode, at: number) {
  const f = rand(3800, 4800);
  const count = Math.round(rand(8, 14));
  for (let i = 0; i < count; i++) note(c, out, at + i * rand(0.045, 0.055), f, f * 0.92, 0.03, 0.018);
}

/** One sung note: a pitch glide with throat vibrato and a faint second harmonic. */
function note(c: BaseAudioContext, out: AudioNode, at: number, from: number, to: number, length: number, peak: number) {
  const env = envelope(c, at, length * 0.2, peak, length * 0.8);
  env.connect(out);
  const lfo = c.createOscillator();
  lfo.frequency.value = rand(28, 45);
  for (const [harmonic, level] of [[1, 1], [2, 0.12]] as const) {
    const osc = c.createOscillator();
    osc.frequency.setValueAtTime(from * harmonic, at);
    osc.frequency.exponentialRampToValueAtTime(to * harmonic, at + length);
    const depth = c.createGain();
    depth.gain.value = from * harmonic * 0.015;
    lfo.connect(depth).connect(osc.frequency);
    const g = c.createGain();
    g.gain.value = level;
    osc.connect(g).connect(env);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }
  lfo.start(at);
  lfo.stop(at + length + 0.05);
}

export const ONE_SHOTS = { sip, chime, flip, knock, cork, rustle } satisfies Record<string, OneShot>;
