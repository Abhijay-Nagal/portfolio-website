// Tiny sound engine. Effects with a recording in /public/sounds play that file; the rest
// are synthesized (see synths.ts). If a recording fails to load, its synthesized
// version plays instead, so every interaction always makes a sound.

import { birdCall, ONE_SHOTS } from "./synths";

export type SoundName = keyof typeof ONE_SHOTS | "birds";

/** Recorded sounds. "birds" has several clips, played in turn on each click. */
const RECORDINGS: Partial<Record<SoundName, string[]>> = {
  sip: ["/sounds/sip.mp3"],
  birds: ["/sounds/birds-1.mp3", "/sounds/birds-2.mp3"],
};

/**
 * Per-effect trim so everything sits at a similar loudness (~-21 dB over the loudest
 * 100 ms). Synth levels were measured by rendering each recipe offline, recording
 * levels by decoding the files. Audition everything at /?sounds.
 */
const SYNTH_LEVELS: Record<SoundName, number> = {
  sip: 1.1,
  chime: 0.56, // pure bell tones read loud; pulled down ~5 dB
  flip: 1,
  knock: 0.93,
  cork: 1.7, //   meant to be subtle, still raised ~4.5 dB
  rustle: 4, //   fires often while hovering the vine, so kept quieter than the rest
  birds: 4.2,
};

/** Per-file trims: the bird clips were recorded at different levels, so each is evened out to ~-24 dB. */
const RECORDING_LEVELS: Record<string, number> = {
  "/sounds/sip.mp3": 0.76, //     -18.6 dB → -21
  "/sounds/birds-1.mp3": 0.24, // -11.6 dB → -24
  "/sounds/birds-2.mp3": 0.39, // -15.7 dB → -24
};

const MASTER = 0.8;
const ROOM_SEND = 0.22; // how much of each synthesized indoor sound goes into the room reverb

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let room: GainNode | null = null;
let muted = readMuted();
const listeners = new Set<() => void>();

// Start downloading recordings straight away; they're decoded once audio is unlocked.
const downloads = new Map<string, Promise<ArrayBuffer | null>>();
const decoded = new Map<string, Promise<AudioBuffer | null>>();
for (const url of Object.values(RECORDINGS).flat()) {
  downloads.set(
    url,
    fetch(url)
      .then((res) => (res.ok && res.headers.get("content-type")?.startsWith("audio") ? res.arrayBuffer() : null))
      .catch(() => null),
  );
}

function audio(): { ctx: AudioContext; out: GainNode; room: GainNode } {
  if (!ctx) {
    const c = new AudioContext();
    ctx = c;
    master = c.createGain();
    master.gain.value = muted ? 0 : MASTER;
    // Gentle limiter so overlapping effects never clip.
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    master.connect(limiter).connect(c.destination);
    room = createRoom(c, master);
    downloads.forEach((data, url) => {
      decoded.set(
        url,
        data.then((buf) => (buf ? c.decodeAudioData(buf) : null)).catch(() => null),
      );
    });
  }
  if (ctx.state === "suspended") void ctx.resume();
  return { ctx, out: master!, room: room! };
}

/** A small, warm room: convolution with a generated, softly decaying impulse. */
export function createRoom(c: BaseAudioContext, out: AudioNode): GainNode {
  const seconds = 1.1;
  const length = Math.floor(c.sampleRate * seconds);
  const impulse = c.createBuffer(2, length, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const t = i / c.sampleRate;
      // One-pole lowpass on the noise: wood and plaster absorb the highs first.
      smooth += (Math.random() * 2 - 1 - smooth) * 0.3;
      data[i] = smooth * Math.exp(-t / 0.22) * (t < 0.008 ? 0 : 1); // short pre-delay
    }
  }
  const convolver = c.createConvolver();
  convolver.buffer = impulse;
  const send = c.createGain();
  send.gain.value = ROOM_SEND;
  send.connect(convolver).connect(out);
  return send;
}

let birdTurn = 0;
let stopBird: (() => void) | null = null;

/**
 * Play an effect. "birds" plays the next bird clip in the cycle (1 → 2 → 3 → 4 → 1…),
 * cutting off the previous one so clicks never pile up. Returns a stop function.
 */
export function play(name: SoundName, opts: { volume?: number } = {}): () => void {
  const { ctx, out, room } = audio();
  const gain = ctx.createGain();
  gain.connect(out);

  const urls = RECORDINGS[name];
  let url: string | undefined;
  if (name === "birds" && urls) {
    url = urls[birdTurn % urls.length];
    birdTurn++;
    stopBird?.();
  } else {
    url = urls?.[0];
  }

  let stopped = false;
  let stopSource = () => {};
  const stop = () => {
    stopped = true;
    fadeOut(ctx, gain, stopSource);
  };
  if (name === "birds") stopBird = stop;

  const synthesize = () => {
    gain.gain.value = (opts.volume ?? 1) * SYNTH_LEVELS[name];
    if (name === "birds") {
      birdCall(ctx, gain, ctx.currentTime + 0.01);
    } else {
      gain.connect(room);
      ONE_SHOTS[name](ctx, gain, ctx.currentTime + 0.01);
    }
  };

  const recording = url ? decoded.get(url) : undefined;
  if (!recording) {
    synthesize();
    return stop;
  }

  void recording.then((buffer) => {
    if (stopped) return;
    if (!buffer) return synthesize();
    gain.gain.value = (opts.volume ?? 1) * (RECORDING_LEVELS[url!] ?? 1);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(gain);
    src.start();
    stopSource = () => src.stop();
  });
  return stop;
}

export function isMuted() {
  return muted;
}

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem("muted", value ? "1" : "0");
  } catch {
    // Storage unavailable (private mode): preference just won't persist.
  }
  if (ctx && master) master.gain.setTargetAtTime(value ? 0 : MASTER, ctx.currentTime, 0.05);
  listeners.forEach((fn) => fn());
}

export function onMuteChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Create the audio context early (on the first user gesture) so recordings are ready. */
export function warmUp() {
  audio();
}

function readMuted() {
  try {
    return localStorage.getItem("muted") === "1";
  } catch {
    return false;
  }
}

function fadeOut(c: AudioContext, gain: GainNode, done: () => void) {
  gain.gain.setTargetAtTime(0, c.currentTime, 0.12);
  window.setTimeout(done, 700);
}
