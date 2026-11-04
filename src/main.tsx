import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { SoundLab } from "./audio/SoundLab";
import { Scene } from "./scene/Scene";
import "./styles.css";

const showSoundLab = new URLSearchParams(location.search).has("sounds");

createRoot(document.getElementById("root")!).render(
  <StrictMode>{showSoundLab ? <SoundLab /> : <Scene />}</StrictMode>,
);
