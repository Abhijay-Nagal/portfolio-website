import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { PasswordGate } from "./PasswordGate";
import "./styles.css";

const Scene = lazy(() => import("./scene/Scene").then((module) => ({ default: module.Scene })));
const SoundLab = lazy(() => import("./audio/SoundLab").then((module) => ({ default: module.SoundLab })));
const showSoundLab = new URLSearchParams(location.search).has("sounds");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PasswordGate>
      <Suspense fallback={<main className="password-screen" role="status">Opening website...</main>}>
        {showSoundLab ? <SoundLab /> : <Scene />}
      </Suspense>
    </PasswordGate>
  </StrictMode>,
);
