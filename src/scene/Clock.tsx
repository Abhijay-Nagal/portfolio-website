import { useEffect, useRef, useState } from "react";
import { play } from "../audio/sound";
import { Hotspot, Note } from "./Hotspot";
import { sticker } from "./layout";
import { useBox } from "./LayoutContext";
import { useStage } from "./useStageScale";

const SWING = {
  keyframes: [
    { transform: "rotate(0deg)" },
    { transform: "rotate(4deg)" },
    { transform: "rotate(-3deg)" },
    { transform: "rotate(1.5deg)" },
    { transform: "rotate(0deg)" },
  ],
  options: { duration: 900, easing: "ease-out" },
};

export function Clock() {
  const now = useNow();
  const box = useBox("clock");
  const { orientation } = useStage();
  const [noteVisible, showNote] = useNote();
  const seconds = now.getSeconds();
  const minutes = now.getMinutes() + seconds / 60;
  const hours = (now.getHours() % 12) + minutes / 60;
  const time = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  if (!box) return null; // not part of this layout (phones held upright)

  return (
    <Hotspot
      box={box}
      label={`Clock showing ${time}`}
      className="clock"
      animation={SWING}
      onActivate={() => {
        play("chime");
        showNote();
      }}
    >
      <img src={sticker(orientation, "clock")} alt="" draggable={false} />
      <svg className="clock-hands" viewBox="-100 -100 200 200" aria-hidden>
        <Hand angle={hours * 30} length={44} width={5.5} tail={10} color="#2b1a12" />
        <Hand angle={minutes * 6} length={66} width={3.8} tail={12} color="#2b1a12" />
        <Hand angle={seconds * 6} length={70} width={1.4} tail={18} color="#9a3a1c" />
        <circle r={4.5} fill="#1d120c" />
        <circle r={1.6} fill="#9a3a1c" />
      </svg>
      <Note text={`${greeting(now)}, it's ${time}`} visible={noteVisible} />
    </Hotspot>
  );
}

function Hand(props: { angle: number; length: number; width: number; tail: number; color: string }) {
  const { angle, length, width, tail, color } = props;
  return (
    <line
      x1={0}
      y1={tail}
      x2={0}
      y2={-length}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      transform={`rotate(${angle})`}
    />
  );
}

function greeting(d: Date) {
  const h = d.getHours();
  if (h < 5) return "Up late";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Good night";
}

function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    // Tick on the second so the second hand steps like a real wall clock.
    let timer: number;
    const tick = () => {
      setNow(new Date());
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    timer = window.setTimeout(tick, 1000 - (Date.now() % 1000));
    return () => window.clearTimeout(timer);
  }, []);
  return now;
}

/** A note that shows on demand and hides itself after a few seconds. */
export function useNote(ms = 2800): [boolean, () => void] {
  const [visible, setVisible] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const show = () => {
    setVisible(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setVisible(false), ms);
  };
  return [visible, show];
}
