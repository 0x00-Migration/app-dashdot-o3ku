import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyPatches } from "./scripts/apply-patches.mjs";
import { ensureServerBundle } from "./scripts/prepare-server.mjs";

// Apply our patches to the upstream submodule before Vite reads sources,
// and build the upstream server bundle the backend entry imports. Both run
// on every build, so `acdev build` is self-contained (CI included).
applyPatches();
ensureServerBundle();

const repoDir = path.dirname(fileURLToPath(import.meta.url));
const viewDir = path.resolve(repoDir, "upstream", "apps", "view");

export default defineConfig({
  // acdev invokes the Vite build with the project root, so the entry point
  // is the index.html at the repo root, which loads the upstream view
  // sources. The root config therefore does not set `root`.
  base: "",
  publicDir: path.join(viewDir, "public"),
  plugins: [react()],
  resolve: {
    alias: {
      // framer-motion's WAAPI entrance animations throw in the acde
      // webview (`Animation.startTime` is getter-only there), leaving
      // every widget at its initial opacity-0 state — a blank dashboard.
      // Redirect it to a local shim (created by patches/006) that renders
      // motion components as plain elements at their final state, so no
      // WAAPI animation is ever created. The shim lives inside the view
      // tree so `react` resolves from the upstream node_modules.
      "framer-motion": path.resolve(viewDir, "src", "motion-shim.ts"),
    },
  },
  build: {
    target: "esnext",
    sourcemap: false,
    rollupOptions: {
      // acde:actions exists on acdev 1.2.3; keep the dynamic import in the
      // bundle so the page can try it at runtime (and fall back gracefully
      // when the import rejects).
      external: ["acde:actions"],
    },
  },
});
