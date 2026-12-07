import { play } from "../audio/sound";
import { place } from "./Hotspot";
import { itemHeight, PINBOARD_FRAME, type Box } from "./layout";
import { useStage } from "./useStageScale";
import "./TemporaryDecor.css";

// The temporary shelf display can be removed while keeping the pinned greeting.
export const TEMPORARY_DECOR_ENABLED = false;
export const EXAM_MESSAGE = "All the best for your exams Sucheta!";

export function ShelfBooks() {
  if (!TEMPORARY_DECOR_ENABLED) return null;
  return (
    <span className="shelf-books">
      <img className="harry-potter-books" src="/scene/books/harry-potter.webp" alt="All seven Harry Potter books" draggable={false} />
      <img className="bhagavad-gita-book" src="/scene/books/bhagavad-gita.webp" alt="Bhagavad Gita" draggable={false} />
    </span>
  );
}

/** The greeting follows the corkboard, including its independently resized phone layouts. */
export function ExamNote({ board }: { board: Box }) {
  const stage = useStage();
  const { slice, width } = PINBOARD_FRAME[stage.orientation];
  const frame = (slice * board.width) / width;
  const height = itemHeight("pinboard", board, stage.orientation);
  const noteWidth = Math.min((board.width - 2 * frame) * 0.69, (height - 2 * frame) * 1.12);

  return (
    <div className="exam-note-position" style={{ ...place(board, stage), height }}>
      <button
        type="button"
        className="exam-note"
        aria-label={EXAM_MESSAGE}
        style={{ width: noteWidth, fontSize: noteWidth * 0.083 }}
        onClick={(event) => {
          play("cork");
          if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
            event.currentTarget.animate(
              [{ rotate: "-4deg" }, { rotate: "-1deg" }, { rotate: "-5deg" }, { rotate: "-4deg" }],
              { duration: 550, easing: "ease-out" },
            );
          }
        }}
      >
        <span className="exam-note-pin" aria-hidden />
        <span>All the best for your exams <strong>Sucheta!</strong></span>
        <span className="exam-note-quote">“You’ve put in the effort. Now give yourself permission to shine.”</span>
      </button>
    </div>
  );
}
