import { play, type SoundName } from "./sound";

const EFFECTS: [SoundName, string][] = [
  ["sip", "Coffee sip"],
  ["chime", "Clock chime"],
  ["flip", "Calendar"],
  ["knock", "Shelf knock"],
  ["cork", "Pinboard tap"],
  ["rustle", "Leaves"],
  ["birds", "Birds (next clip)"],
];

/** Dev page at /?sounds for auditioning every effect without hunting for it in the room. */
export function SoundLab() {
  const playThrice = (name: SoundName) => {
    [0, 1400, 2800].forEach((ms) => window.setTimeout(() => play(name), ms));
  };

  return (
    <main className="sound-lab">
      <h1>Sound lab</h1>
      <p>Synthesized sounds vary a little every time; use “×3” to hear it. Birds alternate between the two recordings.</p>
      <ul>
        {EFFECTS.map(([name, label]) => (
          <li key={name}>
            <button type="button" onClick={() => play(name)}>
              {label}
            </button>
            {name !== "birds" && (
              <button type="button" className="secondary" onClick={() => playThrice(name)}>
                ×3
              </button>
            )}
          </li>
        ))}
      </ul>
      <a href="/">← Back to the room</a>
    </main>
  );
}
