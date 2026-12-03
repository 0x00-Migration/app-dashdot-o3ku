// Dopame backend for dashdot: a thin Bun shim around the upstream server
// bundle (server-bundle/index.cjs, built from upstream/apps/server by
// scripts/prepare-server.mjs).
//
// The upstream server (Express + socket.io) is the real backend: it reads
// the host's /proc and /sys directly and pushes live CPU / RAM / storage /
// network readings to the page over socket.io. This shim only sets the
// environment (see env.ts — it must run first, the server reads its config
// at import time) and then imports the bundle, which starts listening. The
// acde preload maps listen() onto the app's private socket, so the page
// reaches the server same-origin at the app port.
import "./env.ts";
import "../server-bundle/index.cjs";

console.log("[dashdot] backend started");
