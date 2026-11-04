import { useEffect, useState } from "react";
import { play, warmUp } from "../audio/sound";
import { Background } from "./Background";
import { Calendar } from "./Calendar";
import { Clock, useNote } from "./Clock";
import { Hotspot, Note, place } from "./Hotspot";
import { ArrangeOverlay, ArrangePanel } from "./Arrange";
import { FIXED, nameFontSize, STAGE, type Box, type ItemId } from "./layout";
import { LayoutProvider, useLayout } from "./LayoutContext";
import { Mug } from "./Mug";
import { SoundToggle } from "./SoundToggle";
import { StageContext, useStage, useStageSize } from "./useStageScale";
import { Vine } from "./Vine";

const PRESS = {
  keyframes: [{ transform: "scale(1)" }, { transform: "scale(0.992)" }, { transform: "scale(1)" }],
  options: { duration: 220, easing: "ease-out" },
};

const SHUDDER = {
  keyframes: [
    { transform: "translateX(0)" },
    { transform: "translateX(-2px)" },
    { transform: "translateX(2px)" },
    { transform: "translateX(-1px)" },
    { transform: "translateX(0)" },
  ],
  options: { duration: 300, easing: "ease-out" },
};

const NAME = "Abhijay Nagal";

export function Scene() {
  const stage = useStageSize();
  return (
    <StageContext.Provider value={stage}>
      <LayoutProvider>
        <Room />
      </LayoutProvider>
    </StageContext.Provider>
  );
}

function Room() {
  const { orientation, scale, width, extra } = useStage();
  const { boxes, arranging } = useLayout();
  const [selected, setSelected] = useState<ItemId | null>(null);
  const fixed = FIXED[orientation];
  const stacked = orientation === "portrait";

  useEffect(() => {
    // Browsers only allow audio after a gesture; prepare it on the first one.
    window.addEventListener("pointerdown", warmUp, { once: true });
    return () => window.removeEventListener("pointerdown", warmUp);
  }, []);

  return (
    <main className="viewport">
      <div
        className="stage"
        style={{
          width,
          height: STAGE.height,
          transform: `translate(-50%, -50%) scale(${scale})`,
          ["--stage-scale" as string]: scale,
        }}
      >
        <img src="/scene/scenery.webp" alt="" draggable={false} className="sticker scenery" style={place(fixed.scenery, extra)} />
        <Background />

        <Window box={fixed.window} />
        <h1
          className={`wall-name${stacked ? " wall-name-stacked" : ""}`}
          style={{ ...place(boxes.name, extra), fontSize: nameFontSize(boxes.name.width, orientation) }}
          aria-label={NAME}
        >
          {[...NAME].map((ch, i) =>
            ch === " " ? (
              // On phones held upright the name sits on two lines.
              stacked ? <br key={i} /> : <span key={i} aria-hidden>{" "}</span>
            ) : (
              <span key={i} aria-hidden>
                {ch}
              </span>
            ),
          )}
        </h1>
        <Clock />
        <Calendar />
        <Hotspot box={boxes.pinboard} label="Pinboard" className="pinboard" animation={PRESS} onActivate={() => play("cork")}>
          <img src="/scene/pinboard.webp" alt="" draggable={false} />
        </Hotspot>
        <Shelf box={fixed.shelf} />
        <Vine />
        <Mug />

        <div className="light" aria-hidden />
        {arranging && <ArrangeOverlay selected={selected} onSelect={setSelected} />}
      </div>
      <SoundToggle />
      {import.meta.env.DEV && <ArrangePanel selected={selected} onSelect={setSelected} />}
    </main>
  );
}

/** Click the window to hear the birds outside; each click plays the next recording. */
function Window({ box }: { box: Box }) {
  return <Hotspot box={box} label="Listen to the birds outside" className="window" onActivate={() => play("birds")} />;
}

function Shelf({ box }: { box: Box }) {
  const [noteVisible, showNote] = useNote();
  return (
    <Hotspot
      box={box}
      label="Bookshelf"
      className="shelf"
      animation={SHUDDER}
      onActivate={() => {
        play("knock");
        showNote();
      }}
    >
      <Note text="Books coming soon" visible={noteVisible} />
    </Hotspot>
  );
}
