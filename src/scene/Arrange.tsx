import { useEffect, useRef, useState } from "react";
import {
  anchoredLeft,
  BACKGROUNDS,
  itemHeight,
  FREE_RESIZE,
  ITEM_LABELS,
  LAYOUT_NAMES,
  LEAVES,
  leavesOption,
  REMOVABLE,
  type ItemId,
  type Layer,
  type Placement,
} from "./layout";
import { useLayout } from "./LayoutContext";
import { useStage } from "./useStageScale";

// Dev-only tool for placing objects by hand, on a computer or on a phone (run the dev server
// with --host and open the Network URL). Drag an object to move it, drag its corner to
// resize it, nudge with the arrow keys, then "Save positions" writes the layout being shown
// to src/scene/layout.saved.json (via the small endpoint in vite.config.ts).

/** Back-to-front, matching how the room is drawn, so the top-most object wins a click. */
const ORDER: ItemId[] = ["name", "clock", "calendar", "bookshelf", "pinboard", "leaves", "mug"];

const LAYER_LABELS: Record<Layer, string> = {
  outside: "Outside the window",
  inside: "Inside the room",
};

/** What the panel can have selected: an object, or the room's background artwork. */
export type Selection = ItemId | "background";

type Drag = { id: ItemId; mode: "move" | "resize"; x: number; y: number; start: Placement };

/** Outlines over every movable object, drawn inside the stage (design pixels). */
export function ArrangeOverlay({ selected, onSelect }: { selected: Selection | null; onSelect: (id: ItemId) => void }) {
  const { boxes, move } = useLayout();
  const { extra, scale, orientation, layout } = useStage();
  const drag = useRef<Drag | null>(null);
  const freeResize = FREE_RESIZE[layout] ?? [];

  const begin = (e: React.PointerEvent, id: ItemId, mode: Drag["mode"]) => {
    const box = boxes[id];
    if (!box) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const start = { left: box.left, top: box.top, width: box.width, height: itemHeight(id, box, orientation) };
    drag.current = { id, mode, x: e.clientX, y: e.clientY, start };
    onSelect(id);
  };

  const update = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.x) / scale;
    const dy = (e.clientY - d.y) / scale;
    if (d.mode === "move") {
      move(d.id, { left: Math.round(d.start.left + dx), top: Math.round(d.start.top + dy) });
    } else if (freeResize.includes(d.id)) {
      // Width and height separately (e.g. the pinboard on phones).
      move(d.id, {
        width: Math.max(60, Math.round(d.start.width + dx)),
        height: Math.max(60, Math.round((d.start.height ?? 0) + dy)),
      });
    } else {
      move(d.id, { width: Math.max(30, Math.round(d.start.width + dx)) });
    }
  };

  const end = () => {
    drag.current = null;
  };

  return (
    <div className="arrange-layer">
      {ORDER.map((id) => {
        const box = boxes[id];
        if (!box || box.hidden) return null;
        return (
          <div
            key={id}
            className={`arrange-box${selected === id ? " arrange-selected" : ""}`}
            style={{
              left: anchoredLeft(box, extra, orientation),
              top: box.top,
              width: box.width,
              height: itemHeight(id, box, orientation),
            }}
            onPointerDown={(e) => begin(e, id, "move")}
            onPointerMove={update}
            onPointerUp={end}
            onPointerCancel={end}
          >
            <span className="arrange-label">{ITEM_LABELS[id]}</span>
            <span
              className="arrange-handle"
              title="Drag to resize"
              onPointerDown={(e) => begin(e, id, "resize")}
              onPointerMove={update}
              onPointerUp={end}
              onPointerCancel={end}
            />
          </div>
        );
      })}
    </div>
  );
}

/** A labelled slider for the leaves' breeze (1 = normal). */
function WindSlider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="arrange-slider">
      <span>
        {label}: {value.toFixed(2)}×
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Math.round(Number(e.target.value) * 100) / 100)}
      />
    </label>
  );
}

/** Floating panel (outside the stage) with the toggle, selection, nudging and saving. */
export function ArrangePanel({
  selected,
  onSelect,
}: {
  selected: Selection | null;
  onSelect: (id: Selection | null) => void;
}) {
  const { boxes, background, setBackground, arranging, setArranging, move, reset } = useLayout();
  const { layout, orientation, width: stageWidth } = useStage();
  const backgroundOptions = BACKGROUNDS[orientation];
  const [status, setStatus] = useState("");
  // On a phone the panel covers part of the room: it can sit at the top or bottom, and it
  // folds away by itself as soon as you touch anything outside it (e.g. an object to drag).
  const [atTop, setAtTop] = useState(false);
  const [folded, setFolded] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!arranging || folded) return;
    const onDown = (e: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setFolded(true);
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [arranging, folded]);

  // A different layout (the phone was rotated, or the window resized) may not have it.
  const item = selected && selected !== "background" ? selected : null;
  const box = item ? boxes[item] : undefined;

  useEffect(() => {
    if (!arranging || !item) return;
    const onKey = (e: KeyboardEvent) => {
      const current = boxes[item];
      if (!current) return;
      const step = e.shiftKey ? 10 : 1;
      const nudges: Record<string, Partial<Placement>> = {
        ArrowLeft: { left: current.left - step },
        ArrowRight: { left: current.left + step },
        ArrowUp: { top: current.top - step },
        ArrowDown: { top: current.top + step },
      };
      if (!nudges[e.key]) return;
      e.preventDefault();
      move(item, nudges[e.key]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [arranging, item, boxes, move]);

  // Hidden until opened: tap the "A" of the name 7 times (see useSecretTaps in Scene.tsx).
  if (!arranging) return null;

  const save = async () => {
    // Only the layout being shown is sent; the server merges it with the others.
    const placements: Record<string, unknown> = Object.fromEntries(
      ORDER.flatMap((id) => {
        const b = boxes[id];
        if (!b) return [];
        const extras = {
          ...(b.height !== undefined && { height: b.height }),
          ...(b.hidden && { hidden: true }),
          ...(b.layer && { layer: b.layer }),
          ...(b.sticker && { sticker: b.sticker }),
          ...(b.windSpeed !== undefined && { windSpeed: b.windSpeed }),
          ...(b.windStrength !== undefined && { windStrength: b.windStrength }),
        };
        return [[id, { left: b.left, top: b.top, width: b.width, ...extras }]];
      }),
    );
    placements.background = background;
    // The screen it was arranged on, so other screen shapes can show the same picture.
    if (layout !== "phonePortrait") placements.refWidth = Math.round(stageWidth);
    setStatus("Saving…");
    try {
      const res = await fetch("/__save-layout", { method: "POST", body: JSON.stringify({ [layout]: placements }) });
      setStatus(res.ok ? `Saved ${LAYOUT_NAMES[layout]} ✓` : `Save failed (${res.status})`);
    } catch {
      setStatus("Save failed. Is the dev server running?");
    }
  };

  const title = <strong>Arrange: {LAYOUT_NAMES[layout]}</strong>;
  const placeClass = `arrange-panel${atTop ? " arrange-panel-top" : ""}`;

  if (folded) {
    return (
      <div className={`${placeClass} arrange-panel-folded`} role="dialog" aria-label="Arrange objects">
        <button type="button" onClick={() => setFolded(false)}>
          Arrange: {box && item ? ITEM_LABELS[item] : LAYOUT_NAMES[layout]} ▴
        </button>
      </div>
    );
  }

  return (
    <div ref={panelRef} className={placeClass} role="dialog" aria-label="Arrange objects">
      {title}
      <p>Drag to move · drag the corner dot to resize · arrow keys nudge (Shift = 10px)</p>
      <div className="arrange-chips">
        {backgroundOptions.length > 1 && (
          <button type="button" aria-pressed={selected === "background"} onClick={() => onSelect("background")}>
            Background
          </button>
        )}
        {ORDER.filter((id) => boxes[id]).map((id) => (
          <button key={id} type="button" aria-pressed={selected === id} onClick={() => onSelect(id)}>
            {ITEM_LABELS[id]}
            {boxes[id]?.hidden ? " (removed)" : ""}
          </button>
        ))}
      </div>
      {box && item && !box.hidden && (
        <p className="arrange-readout">
          {ITEM_LABELS[item]}: x {box.left}, y {box.top}, width {box.width}
          {box.height !== undefined ? `, height ${box.height}` : ""}
        </p>
      )}
      {box && item && (FREE_RESIZE[layout] ?? []).includes(item) && !box.hidden && (
        <p>The corner dot changes width and height. </p>
      )}
      {box && item && (REMOVABLE[layout] ?? []).includes(item) && (
        <div className="arrange-chips">
          <button type="button" onClick={() => move(item, { hidden: !box.hidden })}>
            {box.hidden ? `Put the ${ITEM_LABELS[item].toLowerCase()} back` : `Remove the ${ITEM_LABELS[item].toLowerCase()}`}
          </button>
        </div>
      )}
      {selected === "background" && backgroundOptions.length > 1 && (
        <div className="arrange-chips" role="group" aria-label="Background">
          {backgroundOptions.map((option) => (
            <button
              key={option.file}
              type="button"
              aria-pressed={background === option.file}
              onClick={() => setBackground(option.file)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      {box && item === "leaves" && (
        <div className="arrange-chips" role="group" aria-label="Where the leaves hang">
          {(["outside", "inside"] as const).map((layer) => (
            <button
              key={layer}
              type="button"
              aria-pressed={(box.layer ?? "inside") === layer}
              onClick={() => move("leaves", { layer })}
            >
              {LAYER_LABELS[layer]}
            </button>
          ))}
        </div>
      )}
      {box && item === "leaves" && (
        <div className="arrange-chips" role="group" aria-label="Which leaves">
          {LEAVES.map((option) => (
            <button
              key={option.file}
              type="button"
              aria-pressed={leavesOption(box.sticker).file === option.file}
              onClick={() => move("leaves", { sticker: option.file })}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      {box && item === "leaves" && (
        <div className="arrange-sliders">
          <WindSlider
            label="Wind speed"
            value={box.windSpeed ?? 1}
            min={0.2}
            max={2.5}
            onChange={(windSpeed) => move("leaves", { windSpeed })}
          />
          <WindSlider
            label="Wind strength"
            value={box.windStrength ?? 1}
            min={0}
            max={2}
            onChange={(windStrength) => move("leaves", { windStrength })}
          />
        </div>
      )}
      <div className="arrange-actions">
        <button type="button" className="primary" onClick={save}>
          Save positions
        </button>
        <button type="button" onClick={() => (reset(), setStatus("Reverted to last saved"))}>
          Undo changes
        </button>
        <button type="button" onClick={() => setAtTop((t) => !t)}>
          Move panel {atTop ? "down" : "up"}
        </button>
        <button type="button" onClick={() => setFolded(true)}>
          Hide panel
        </button>
        <button type="button" onClick={() => (setArranging(false), onSelect(null), setStatus(""))}>
          Done
        </button>
      </div>
      {status && <p className="arrange-status">{status}</p>}
    </div>
  );
}
