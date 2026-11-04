import { useEffect, useRef } from "react";
import { play } from "../audio/sound";
import { place } from "./Hotspot";
import { ASPECT } from "./layout";
import { useBox } from "./LayoutContext";
import { useStage } from "./useStageScale";

const SRC = "/scene/leaves.webp";
const BANDS = 32;
const HISTORY = 90; // frames of swing history; lower bands replay it with a delay
const LAG_PER_BAND = 1.2; // frames
const STIFFNESS = 0.012;
const DAMPING = 0.035;

/**
 * The hanging vine, cut into thin horizontal bands. A damped spring drives the swing at
 * the top, and each lower band replays it a little later and a little further — so a push
 * travels down the vine like a wave, the tip swinging most. A light, gusting breeze from
 * the window (on the left) keeps it drifting to the right and never quite still.
 */
export function Vine() {
  const { extra } = useStage();
  const bands = useRef<(HTMLDivElement | null)[]>([]);
  const physics = useRef({ pos: 0, vel: 0, history: new Float32Array(HISTORY), head: 0 });

  const box = useBox("leaves");
  const height = box.width * ASPECT.leaves;
  const bandHeight = height / BANDS;

  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const start = performance.now();

    const step = (now: number) => {
      const p = physics.current;
      const t = (now - start) / 1000;
      // The spring's resting point is wherever the breeze is pushing right now.
      const breeze = reduced ? 0 : windAt(t);
      p.vel += -STIFFNESS * (p.pos - breeze) - DAMPING * p.vel;
      p.pos = Math.max(-45, Math.min(45, p.pos + p.vel));
      p.head = (p.head + 1) % HISTORY;
      p.history[p.head] = p.pos;

      bands.current.forEach((band, i) => {
        if (!band) return;
        const depth = i / (BANDS - 1);
        const lagged = p.history[(p.head - Math.round(i * LAG_PER_BAND) + HISTORY * 4) % HISTORY];
        // Leaves flutter a touch on their own, out of step with their neighbours.
        const flutter = reduced ? 0 : Math.sin(t * 5.3 + i * 0.75) * 1.5 * depth;
        // Top is pinned; displacement grows towards the tip.
        band.style.transform = `translateX(${(lagged * depth ** 1.4 + flutter).toFixed(2)}px)`;
      });
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);

  // Only a click disturbs the vine (hovering leaves it alone): one push that ripples down.
  const ripple = () => {
    physics.current.vel += 3.4;
    play("rustle");
  };

  return (
    <div className="vine" style={{ ...place(box, extra), height }}>
      {Array.from({ length: BANDS }, (_, i) => (
        <div
          key={i}
          ref={(el) => (bands.current[i] = el)}
          className="vine-band"
          // +1px overlap so bands never show a hairline gap.
          style={{ top: i * bandHeight, height: bandHeight + 1 }}
        >
          <img src={SRC} alt="" draggable={false} style={{ top: -i * bandHeight, width: box.width, height }} />
        </div>
      ))}
      <button type="button" className="vine-button" aria-label="Brush the leaves" onClick={ripple} />
    </div>
  );
}

/** Breeze strength at the vine tip (design px): always a little, sometimes a soft gust. */
function windAt(t: number) {
  return 11 + Math.sin(t * 0.55) * 6.5 + Math.sin(t * 1.3 + 1) * 3.8 + Math.sin(t * 2.9 + 2) * 1.9;
}
