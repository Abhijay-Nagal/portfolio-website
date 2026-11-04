import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const SAVED_LAYOUT = fileURLToPath(new URL("./src/scene/layout.saved.json", import.meta.url));

/**
 * Dev-only endpoint behind the "Save positions" button in arrange mode. Each device sends
 * only the layout it is showing (desktop, phone sideways, phone upright), which is merged
 * into the file, so saving on a phone never overwrites what was saved on the computer.
 */
function saveLayout(): Plugin {
  return {
    name: "save-layout",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__save-layout", (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.end();
          return;
        }
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
          try {
            const update = JSON.parse(body); // refuse anything that isn't valid JSON
            if (typeof update !== "object" || update === null || Array.isArray(update)) throw new Error();
            let current: Record<string, unknown> = {};
            try {
              current = JSON.parse(readFileSync(SAVED_LAYOUT, "utf-8"));
            } catch {
              // Missing or broken file: start fresh.
            }
            writeFileSync(SAVED_LAYOUT, JSON.stringify({ ...current, ...update }, null, 2) + "\n");
            res.end("ok");
          } catch {
            res.statusCode = 400;
            res.end("invalid layout");
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), saveLayout()],
});
