import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const SAVED_LAYOUT = fileURLToPath(new URL("./src/scene/layout.saved.json", import.meta.url));

/** Dev-only endpoint behind the "Save positions" button in arrange mode. */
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
            JSON.parse(body); // refuse anything that isn't valid JSON
            writeFileSync(SAVED_LAYOUT, body.trim() + "\n");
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
