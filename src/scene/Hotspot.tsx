import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { anchoredLeft, type Box } from "./layout";
import { useStage, type StageSize } from "./useStageScale";

export function place(box: Box, stage: Pick<StageSize, "extra" | "orientation">): CSSProperties {
  return { left: anchoredLeft(box, stage.extra, stage.orientation), top: box.top, width: box.width, height: box.height };
}

type Props = {
  box: Box;
  label: string;
  onActivate: () => void;
  /** Played on the object itself each time it's clicked. */
  animation?: { keyframes: Keyframe[]; options: KeyframeAnimationOptions };
  className?: string;
  pressed?: boolean;
  onHoverChange?: (hovered: boolean) => void;
  children?: ReactNode;
};

/** A clickable object in the room: a real <button>, so it works with keyboard and screen readers. */
export function Hotspot({ box, label, onActivate, animation, className, pressed, onHoverChange, children }: Props) {
  const stage = useStage();
  const ref = useRef<HTMLButtonElement>(null);

  const activate = () => {
    if (animation && ref.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ref.current.animate(animation.keyframes, animation.options);
    }
    onActivate();
  };

  return (
    <button
      ref={ref}
      type="button"
      className={["hotspot", className].filter(Boolean).join(" ")}
      style={place(box, stage)}
      aria-label={label}
      aria-pressed={pressed}
      onClick={activate}
      onPointerEnter={() => onHoverChange?.(true)}
      onPointerLeave={() => onHoverChange?.(false)}
      onFocus={() => onHoverChange?.(true)}
      onBlur={() => onHoverChange?.(false)}
    >
      {children}
    </button>
  );
}

/** Gap kept between a note and the edge of the screen, in screen pixels. */
const NOTE_EDGE_GAP = 8;

/**
 * Small speech-bubble note that floats near an object for a few seconds. On narrow screens
 * it slides sideways as needed so it never runs off the edge.
 */
export function Note({ text, visible }: { text: string; visible: boolean }) {
  const { scale } = useStage();
  const ref = useRef<HTMLSpanElement>(null);
  const [nudge, setNudge] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!visible || !el) return;
    const rect = el.getBoundingClientRect();
    const left = rect.left - nudge * scale; // where it sits without any nudge
    const right = rect.right - nudge * scale;
    let shift = 0;
    if (left < NOTE_EDGE_GAP) shift = NOTE_EDGE_GAP - left;
    else if (right > window.innerWidth - NOTE_EDGE_GAP) shift = window.innerWidth - NOTE_EDGE_GAP - right;
    setNudge(shift / scale);
    // Re-measure only when it opens or the text/size changes, not on every nudge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, text, scale]);

  return (
    <span ref={ref} className={`note${visible ? " note-visible" : ""}`} role="status" style={{ transform: nudge ? `translateX(${nudge}px)` : undefined }}>
      {text}
    </span>
  );
}
