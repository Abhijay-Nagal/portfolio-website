import { useEffect, useRef, useState } from "react";
import { anchoredLeft, itemHeight, ITEM_LABELS, type ItemId, type Placement } from "./layout";
import { useLayout } from "./LayoutContext";
import { useStage } from "./useStageScale";

// Dev-only tool for placing objects by hand. Drag an object to move it, drag its corner
// to resize it, nudge with the arrow keys, then "Save positions" writes them to
// src/scene/layout.saved.json (via the small endpoint in vite.config.ts).

/** Back-to-front, matching how the room is drawn, so the top-most object wins a click. */
const ORDER: ItemId[] = ["name", "clock", "calendar", "pinboard", "leaves", "mug"];

type Drag = { id: ItemId; mode: "move" | "resize"; x: number; y: number; start: Placement };

/** Outlines over every movable object, drawn inside the stage (design pixels). */
export function ArrangeOverlay({ selected, onSelect }: { selected: ItemId | null; onSelect: (id: ItemId) => void }) {
  const { boxes, move } = useLayout();
  const { extra, scale, orientation } = useStage();
  const drag = useRef<Drag | null>(null);

  const begin = (e: React.PointerEvent, id: ItemId, mode: Drag["mode"]) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const { left, top, width } = boxes[id];
    drag.current = { id, mode, x: e.clientX, y: e.clientY, start: { left, top, width } };
    onSelect(id);
  };

  const update = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.x) / scale;
    const dy = (e.clientY - d.y) / scale;
    if (d.mode === "move") {
      move(d.id, { left: Math.round(d.start.left + dx), top: Math.round(d.start.top + dy) });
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
        return (
          <div
            key={id}
            className={`arrange-box${selected === id ? " arrange-selected" : ""}`}
            style={{ left: anchoredLeft(box, extra), top: box.top, width: box.width, height: itemHeight(id, box.width, orientation) }}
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

/** Floating panel (outside the stage) with the toggle, selection, nudging and saving. */
export function ArrangePanel({ selected, onSelect }: { selected: ItemId | null; onSelect: (id: ItemId | null) => void }) {
  const { boxes, all, arranging, setArranging, move, reset } = useLayout();
  const { orientation } = useStage();
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!arranging || !selected) return;
    const onKey = (e: KeyboardEvent) => {
      const step = e.shiftKey ? 10 : 1;
      const { left, top } = boxes[selected];
      const nudges: Record<string, Partial<Placement>> = {
        ArrowLeft: { left: left - step },
        ArrowRight: { left: left + step },
        ArrowUp: { top: top - step },
        ArrowDown: { top: top + step },
      };
      if (!nudges[e.key]) return;
      e.preventDefault();
      move(selected, nudges[e.key]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [arranging, selected, boxes, move]);

  if (!arranging) {
    return (
      <button type="button" className="arrange-toggle" onClick={() => setArranging(true)}>
        Arrange
      </button>
    );
  }

  const save = async () => {
    // Both compositions are saved together, so arranging the phone layout never loses
    // the desktop one (and vice versa).
    const placements = Object.fromEntries(
      (Object.keys(all) as (keyof typeof all)[]).map((o) => [
        o,
        Object.fromEntries(ORDER.map((id) => [id, { left: all[o][id].left, top: all[o][id].top, width: all[o][id].width }])),
      ]),
    );
    setStatus("Saving…");
    try {
      const res = await fetch("/__save-layout", { method: "POST", body: JSON.stringify(placements, null, 2) });
      setStatus(res.ok ? "Saved ✓" : `Save failed (${res.status})`);
    } catch {
      setStatus("Save failed. Is the dev server running?");
    }
  };

  const box = selected ? boxes[selected] : null;

  return (
    <div className="arrange-panel" role="dialog" aria-label="Arrange objects">
      <strong>Arrange mode ({orientation === "portrait" ? "phone, upright" : "wide screens"})</strong>
      <p>Drag to move · drag the corner to resize · arrow keys nudge (Shift = 10px)</p>
      <div className="arrange-chips">
        {ORDER.map((id) => (
          <button key={id} type="button" aria-pressed={selected === id} onClick={() => onSelect(id)}>
            {ITEM_LABELS[id]}
          </button>
        ))}
      </div>
      {box && (
        <p className="arrange-readout">
          {ITEM_LABELS[selected!]}: x {box.left}, y {box.top}, width {box.width}
        </p>
      )}
      <div className="arrange-actions">
        <button type="button" className="primary" onClick={save}>
          Save positions
        </button>
        <button type="button" onClick={() => (reset(), setStatus("Reverted to last saved"))}>
          Undo changes
        </button>
        <button type="button" onClick={() => (setArranging(false), onSelect(null), setStatus(""))}>
          Done
        </button>
      </div>
      {status && <p className="arrange-status">{status}</p>}
    </div>
  );
}
