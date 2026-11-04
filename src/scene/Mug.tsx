import { useState } from "react";
import { play } from "../audio/sound";
import { Hotspot } from "./Hotspot";
import { sticker } from "./layout";
import { useBox } from "./LayoutContext";
import { useStage } from "./useStageScale";

// A warm glow that swells and fades; the mug itself stays put on its coaster.
const GLOW = {
  keyframes: [
    { filter: "drop-shadow(-6px 6px 6px rgba(40, 15, 0, 0.45)) brightness(1)" },
    { filter: "drop-shadow(0 0 18px rgba(255, 214, 150, 0.95)) brightness(1.12)", offset: 0.25 },
    { filter: "drop-shadow(0 0 12px rgba(255, 214, 150, 0.6)) brightness(1.06)", offset: 0.7 },
    { filter: "drop-shadow(-6px 6px 6px rgba(40, 15, 0, 0.45)) brightness(1)" },
  ],
  options: { duration: 1400, easing: "ease-out" },
};

export function Mug() {
  const box = useBox("mug");
  const [hovered, setHovered] = useState(false);
  const [sipping, setSipping] = useState(false);
  const { orientation } = useStage();
  if (!box) return null;

  return (
    <Hotspot
      box={box}
      label="Coffee mug, take a sip"
      className="desk-object mug"
      animation={GLOW}
      onHoverChange={setHovered}
      onActivate={() => {
        play("sip");
        setSipping(true);
        window.setTimeout(() => setSipping(false), 2600);
      }}
    >
      <img src={sticker(orientation, "coffee_mug")} alt="" draggable={false} />
      {/* Drawn over the mug so it can start at the coffee surface inside the rim. */}
      <Steam strong={hovered || sipping} />
    </Hotspot>
  );
}

/** Three wisps that drift up from the mug; faint at rest, fuller on hover. */
function Steam({ strong }: { strong: boolean }) {
  return (
    <svg className={`steam${strong ? " steam-strong" : ""}`} viewBox="0 0 60 90" aria-hidden>
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          className="wisp"
          style={{ animationDelay: `${i * 0.9}s` }}
          d={`M${18 + i * 12} 88 C ${8 + i * 12} 70, ${30 + i * 12} 58, ${18 + i * 12} 42 S ${12 + i * 12} 16, ${22 + i * 12} 2`}
        />
      ))}
    </svg>
  );
}
