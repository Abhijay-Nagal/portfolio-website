import { useEffect, useRef } from "react";
import { place } from "./Hotspot";
import { itemHeight, leavesSrc, type Layer } from "./layout";
import { useBox } from "./LayoutContext";
import { useStage } from "./useStageScale";

/** Fired by the window: a click there brushes the vine when it hangs outside the glass. */
export const VINE_PUSH = "vine-push";

const BANDS = 32;
const HISTORY = 90; // frames of swing history; lower bands replay it with a delay
const LAG_PER_BAND = 1.2; // frames
const STIFFNESS = 0.012;
const DAMPING = 0.035;

/**
 * The hanging vine, cut into thin horizontal bands. A damped spring drives the swing at
 * the top, and each lower band replays it a little later and a little further, so a push
 * travels down the vine like a wave, the tip swinging most. A gusting breeze from the
 * window (on the left) keeps it drifting to the right and never quite still.
 *
 * Each band is slanted (skewed) so its bottom edge meets the top edge of the band below
 * exactly: the vine bends as one piece and a leaf is never cut into shifted slices.
 *
 * The vine can hang outside the window (drawn behind the room, seen through the glass) or
 * inside the room; the scene renders one <Vine> for each layer and only the matching one shows.
 */
export function Vine({ layer }: { layer: Layer }) {
  const stage = useStage();
  const bands = useRef<(HTMLDivElement | null)[]>([]);
  const physics = useRef({ pos: 0, vel: 0, history: new Float32Array(HISTORY), head: 0, windTime: 0 });

  const box = useBox("leaves");
  const shown = !!box && (box.layer ?? "inside") === layer;
  const width = box?.width ?? 0;
  const height = box ? itemHeight("leaves", box, stage.orientation) : 0;
  const bandHeight = height / BANDS;

  // Read every frame, so changing them in arrange mode doesn't restart the motion.
  const live = useRef({ bandHeight, speed: 1, strength: 1 });
  live.current = { bandHeight, speed: box?.windSpeed ?? 1, strength: box?.windStrength ?? 1 };

  useEffect(() => {
    if (!shown) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let last = performance.now();
    const offsets = new Float32Array(BANDS + 1);

    const step = (now: number) => {
      const p = physics.current;
      const { bandHeight: h, speed, strength } = live.current;
      // The breeze runs on its own clock so its speed can be changed without a jump.
      p.windTime += (Math.min(now - last, 100) / 1000) * speed;
      last = now;
      const t = p.windTime;

      // The spring's resting point is wherever the breeze is pushing right now.
      const breeze = reduced ? 0 : windAt(t) * strength;
      p.vel += -STIFFNESS * (p.pos - breeze) - DAMPING * p.vel;
      p.pos = Math.max(-90, Math.min(90, p.pos + p.vel));
      p.head = (p.head + 1) % HISTORY;
      p.history[p.head] = p.pos;

      // Sideways offset at each band edge, top (pinned) to tip.
      for (let e = 0; e <= BANDS; e++) {
        const depth = e / BANDS;
        const lagged = p.history[(p.head - Math.round(e * LAG_PER_BAND) + HISTORY * 4) % HISTORY];
        // A gentle flutter that travels down the vine as one smooth wave.
        const flutter = reduced ? 0 : Math.sin(t * 2.6 - depth * 3.2) * 3.2 * depth * strength * (0.6 + gust(t) * 0.8);
        offsets[e] = lagged * depth ** 1.3 + flutter;
      }

      bands.current.forEach((band, i) => {
        if (!band || h <= 0) return;
        const top = offsets[i];
        const slant = Math.atan((offsets[i + 1] - top) / h);
        band.style.transform = `translateX(${top.toFixed(2)}px) skewX(${slant.toFixed(4)}rad)`;
      });
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [shown]);

  // Outside, the glass is in the way: clicking the window gives the vine a softer push.
  useEffect(() => {
    if (!shown || layer !== "outside") return;
    const push = () => (physics.current.vel += 2.2);
    window.addEventListener(VINE_PUSH, push);
    return () => window.removeEventListener(VINE_PUSH, push);
  }, [shown, layer]);

  if (!shown || !box) return null;

  // Only a click disturbs the vine (hovering leaves it alone): one silent push that ripples
  // down. The vine makes no sound of its own; the window's birds are the outside sound.
  const ripple = () => {
    physics.current.vel += 3.4;
  };

  return (
    <div className={`vine vine-${layer}`} style={{ ...place(box, stage), height }}>
      {Array.from({ length: BANDS }, (_, i) => (
        <div
          key={i}
          ref={(el) => (bands.current[i] = el)}
          className="vine-band"
          // +1px overlap so bands never show a hairline gap.
          style={{ top: i * bandHeight, height: bandHeight + 1 }}
        >
          <img
            src={leavesSrc(stage.orientation, box.sticker)}
            alt=""
            draggable={false}
            style={{ top: -i * bandHeight, width, height }}
          />
        </div>
      ))}
      {layer === "inside" && <button type="button" className="vine-button" aria-label="Brush the leaves" onClick={ripple} />}
    </div>
  );
}

/** 0..1: how gusty the breeze is right now. Slow and irregular, so gusts come and go. */
function gust(t: number) {
  const g = Math.sin(t * 0.21) * 0.5 + Math.sin(t * 0.37 + 2) * 0.35 + Math.sin(t * 0.83 + 4) * 0.15;
  return Math.max(0, Math.min(1, 0.5 + g * 0.7));
}

/** Breeze strength at the vine tip (design px): a steady drift that swells in gusts. */
function windAt(t: number) {
  const sway = Math.sin(t * 0.55) * 9.5 + Math.sin(t * 1.3 + 1) * 5.5 + Math.sin(t * 2.9 + 2) * 2.6;
  return 13 + gust(t) * 14 + sway * (0.75 + gust(t) * 0.5);
}
