// Builds the upstream dashdot server into server-bundle/index.cjs (a single
// self-contained CJS file), so the backend entry can import it. Runs
// automatically from vite.config.ts (so acdev build is self-contained) and
// from `bun run prepare` (used by CI before acdev check/build).
import { buildSync } from "esbuild";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyPatches } from "./apply-patches.mjs";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const serverEntry = path.join(
  repoRoot,
  "upstream",
  "apps",
  "server",
  "src",
  "index.ts",
);
const bundleOut = path.join(repoRoot, "server-bundle", "index.cjs");

export function ensureServerBundle() {
  // Rebuild when the bundle is missing or the server sources are newer
  // than it (patches change the sources, so this also picks up a patch
  // change after applyPatches() runs).
  let rebuild = !existsSync(bundleOut);
  if (!rebuild) {
    const outMtime = statSync(bundleOut).mtimeMs;
    for (const p of [
      serverEntry,
      path.join(repoRoot, "upstream", "packages", "common", "src", "index.ts"),
    ]) {
      if (existsSync(p) && statSync(p).mtimeMs > outMtime) {
        rebuild = true;
        break;
      }
    }
  }
  if (!rebuild) {
    return;
  }
  buildSync({
    entryPoints: [serverEntry],
    bundle: true,
    platform: "node",
    outfile: bundleOut,
    logLevel: "warning",
  });
  console.log("[dashdot] built upstream server bundle");
}

// Standalone use: bun scripts/prepare-server.mjs
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  applyPatches();
  ensureServerBundle();
}
