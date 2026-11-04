import { useEffect, useState } from "react";
import { isMuted, onMuteChange, setMuted } from "../audio/sound";

export function SoundToggle() {
  const [muted, setLocal] = useState(isMuted);
  useEffect(() => onMuteChange(() => setLocal(isMuted())), []);

  return (
    <button
      type="button"
      className="sound-toggle"
      aria-label={muted ? "Turn sound on" : "Turn sound off"}
      aria-pressed={!muted}
      onClick={() => setMuted(!muted)}
    >
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
        {muted ? (
          <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        ) : (
          <path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
        )}
      </svg>
    </button>
  );
}
