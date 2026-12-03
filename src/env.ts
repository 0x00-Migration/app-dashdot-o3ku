// Backend environment for dashdot. Runs before the upstream server bundle
// is imported (import order in server.ts), because the server reads its
// config from DASHDOT_* env vars at import time.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const dataDir = process.env.ACDE_APP_DATA ?? process.cwd();
mkdirSync(dataDir, { recursive: true });

// The server reads its config from DASHDOT_* env vars at import time.
// Point it at the app port (the acde preload maps listen() onto the app's
// private socket), run it outside Docker (it reads the host's own /proc
// and /sys directly — no /mnt/host prefix), and disable the external
// integrations (the page reaches the server same-origin, so no CORS and no
// public /config or /load endpoints are needed).
process.env.DASHDOT_PORT = process.env.PORT ?? "3000";
process.env.DASHDOT_RUNNING_IN_DOCKER = "false";
process.env.DASHDOT_DISABLE_INTEGRATIONS = "true";

// The OS widget shows the machine's hostname in its heading when
// show_host is on; upstream derives "host" from the page URL, which is
// meaningless here, so point it at the real hostname instead.
if (!process.env.DASHDOT_SHOW_HOST) {
  process.env.DASHDOT_SHOW_HOST = "true";
}
if (!process.env.DASHDOT_CUSTOM_HOST) {
  process.env.DASHDOT_CUSTOM_HOST = os.hostname();
}

// The widget list the user picked in the app (saved by
// POST /_api/widget-list) survives a relaunch: apply it before the server
// reads its config.
try {
  const persistedPath = path.join(dataDir, "config.json");
  if (existsSync(persistedPath)) {
    const persisted = JSON.parse(readFileSync(persistedPath, "utf-8"));
    if (
      Array.isArray(persisted.widget_list) &&
      persisted.widget_list.length > 0
    ) {
      process.env.DASHDOT_WIDGET_LIST = persisted.widget_list.join(",");
    }
  }
} catch {
  // No persisted config yet — the server falls back to its default list.
}
