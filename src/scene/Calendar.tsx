import { useEffect, useState } from "react";
import { play } from "../audio/sound";
import { useNote } from "./Clock";
import { Hotspot, Note } from "./Hotspot";
import { sticker } from "./layout";
import { useBox } from "./LayoutContext";
import { useStage } from "./useStageScale";

// Hangs from its pin, so a tap makes it swing a little.
const SWING = {
  keyframes: [
    { transform: "rotate(0deg)" },
    { transform: "rotate(-5deg)" },
    { transform: "rotate(3.5deg)" },
    { transform: "rotate(-1.5deg)" },
    { transform: "rotate(0deg)" },
  ],
  options: { duration: 900, easing: "ease-out" },
};

/** Wall calendar showing today's month, date and weekday (in the visitor's own time zone). */
export function Calendar() {
  const box = useBox("calendar");
  const { orientation } = useStage();
  const today = useToday();
  const [noteVisible, showNote] = useNote();

  const month = today.toLocaleDateString([], { month: "long" });
  const weekday = today.toLocaleDateString([], { weekday: "long" });
  const full = today.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  if (!box) return null; // not part of this layout (phones held upright)

  return (
    <Hotspot
      box={box}
      label={`Calendar: ${full}`}
      className="calendar"
      animation={SWING}
      onActivate={() => {
        play("flip");
        showNote();
      }}
    >
      <img src={sticker(orientation, "calendar")} alt="" draggable={false} />
      {/* Text sizes are fractions of the calendar's width so it scales as one piece. */}
      <span className="calendar-month" style={{ fontSize: box.width * 0.07 }} aria-hidden>
        <span>{month}</span>
      </span>
      <span className="calendar-day" style={{ fontSize: box.width * 0.36 }} aria-hidden>
        {today.getDate()}
      </span>
      <span className="calendar-weekday" style={{ fontSize: box.width * 0.085 }} aria-hidden>
        {weekday}
      </span>
      <Note text={full} visible={noteVisible} />
    </Hotspot>
  );
}

/** Today's date, refreshed just after midnight so an open tab never shows yesterday. */
function useToday(): Date {
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    const timer = window.setTimeout(() => setToday(new Date()), midnight.getTime() - now.getTime());
    return () => window.clearTimeout(timer);
  }, [today]);
  return today;
}
