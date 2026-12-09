# dash. for Dopame OS

Migration of [dashdot](https://github.com/MauriceNino/dashdot) (MIT, version
6.3.4, tag `v6.3.4`, commit `9d169fc`) into a Dopame OS app, for the Star
Hunter competition (0x00 Community).

dashdot is a modern server dashboard: a glassmorphism page of widgets (OS,
CPU, storage, RAM, network, GPU) fed live by a Node.js backend. That fits
the local-app model directly — the backend reads this machine's own
`/proc` and `/sys`, and the page shows the numbers live.

Original license: MIT (see `upstream/LICENSE.md`, also copied to `LICENSE`
at the repo root).

## Install

Install the package built from this repo on Dopame OS — the CI
`package-<sha>` artifact, or build it locally with acdev 1.2.3
(`bun run prepare`, then `acdev check`, then `acdev build`; the workflow
pins 1.2.3, the stable version the competition FAQ asks everyone to use).
Nothing else to install or configure: the backend is bundled into the
package, and the app data directory is created on first run. No accounts,
no network access, no manual commands.

## What changed and why

The upstream project is kept unmodified in `upstream/` (git submodule, pinned
to tag `v6.3.4`). Every change is a patch in `patches/`, applied at build time
by `scripts/apply-patches.mjs` (invoked from `vite.config.ts`, so it also runs
in CI). One patch per change:

| Patch | Change | Why |
| --- | --- | --- |
| `001-aria-labels.patch` | `aria-label` (plus `role="button"`, keyboard support) on the hardware-info previous/next page buttons. | Manager-operable bonus (+10): the manager AI reads page semantics (roles/names), not pixels. Those were icon-only controls with no name. |
| `002-widget-picker.patch` | Widgets picker in a floating toolbar (choose which of os / cpu / storage / ram / network / gpu to show), persisted to the backend (`POST /_api/widget-list`, saved in the app data directory) and applied immediately; plus the app-internal `GET /_api/widget-list` and `GET /_api/snapshot` routes in the server. | New-feature bonus (+5) and core item 4 (change the widget list in the app; it survives a relaunch). |
| `003-copy-summary.patch` | "Copy summary" button in the toolbar: copies a plain-text snapshot of the current readings (OS, CPU load, memory, storage, network) to the clipboard. | New-feature bonus (+5). |
| `004-pause-updates.patch` | "Pause / Resume" button in the toolbar: freezes the displayed readings (incoming live pushes are ignored while paused; the connection stays up). | New-feature bonus (+5). |
| `005-manager-actions.patch` | Registers manager-callable action handlers (`managerActions.ts`, called from `index.tsx`). | Manager-callable bonus (+15); see the 总管 section. |
| `007-no-default-network-interface.patch` | The server reports network `Unknown` / 0 traffic when there is no default interface, instead of throwing at startup. | On Dopame OS the app's backend runs in a network namespace with only loopback, so upstream's `throw` exited the server and the app restart-looped. |
| `008-empty-storage-list.patch` | The storage widget tolerates an empty storage list (`?? []` before `removeDuplicates`). | The Dopame OS app sandbox exposes no block devices, so storage is `[]` and the widget threw `is not iterable`, blanking the whole page. |

Other migration work (in this repo, not patches):

- `vite.config.ts` — builds the upstream view (`upstream/apps/view`) with
  `@vitejs/plugin-react` and **no PWA plugin** (the upstream view has none;
  Service Workers are banned in Dopame apps). The entry point is the
  repo-root `index.html`, which loads the upstream view sources. `acdev`
  invokes the Vite build with the project root, so the root config does not
  set `root`.
- `src/server.ts` + `src/env.ts` — backend entry. It sets the server's
  environment before the server bundle is imported (the server reads its
  config from `DASHDOT_*` env vars at import time): the app port (from
  `PORT`), no Docker (the backend reads the host's own `/proc` and `/sys`
  directly — no `/mnt/host` prefix), external integrations off (the page
  reaches the server same-origin, so no CORS and no public `/config` or
  `/load` endpoints are needed), the machine hostname shown in the OS
  widget, and the persisted widget list from the app data directory. It
  then imports the prebuilt upstream server bundle.
- `scripts/prepare-server.mjs` — bundles the upstream server
  (`upstream/apps/server/src/index.ts`, Express + socket.io) with esbuild
  into a single self-contained file, `server-bundle/index.cjs` (built at
  build time, gitignored). It runs from `vite.config.ts` on every build and
  from `bun run prepare`.
- `acde.config.jsonc` — app id `dashdot`, backend entry `src/server.ts`
  (port 3000), manager-callable action declarations (see 总管). No explicit
  `"entry"`: an explicit `"entry": "index.html"` makes acdev 1.2.3 treat
  the project as plain HTML and its own bundler fails (favicon resolution).
- `.github/workflows/check.yml` — checkout with `submodules: recursive`,
  installs the upstream dependencies (`cd upstream && bun install`), runs
  `bun run prepare`, then `acdev check` and `acdev build`. It pins
  `ACDEV_VERSION: 1.2.3`.
- `LICENSE` — copy of the upstream MIT license. `icon.svg` — a dashboard
  glyph drawn for this migration.

## Services

No external services are bundled or installed on site: the only service is
the app's own backend (below), which is bundled into the package and runs
inside the app.

- **Backend**: the upstream dashdot server (Express + socket.io), bundled
  into `.acde/backend/server.js` and run by the acdev 1.2.3 backend
  runtime. It serves live stats over socket.io (`static-info`, `cpu-load`,
  `ram-load`, `storage-load`, `network-load`, `gpu-load`) and the
  app-internal `/_api/widget-list` and `/_api/snapshot` routes. It opens no
  TCP port of its own: the runtime maps its `listen()` to the app's private
  Unix socket, and only the app's own pages can reach it. The pages call it
  same-origin (`window.location.origin` + `/socket`).
- **Data**: one file under the app data directory — `config.json`
  (`{ "widget_list": [...] }`, the widget choice made in the app). All
  readings are live from the host; nothing else is stored.

## Core functions — how to verify

All four were verified at API level against the built 1.2.3 package on
2026-12-03 (backend started from `.acde/backend/src/server.js`; a real
desktop session run is still pending — see Known issues).

1. **打开即显示 CPU、内存、磁盘、网络部件**
   Open the app: the dashboard shows the System, CPU, Storage, Memory and
   Network widgets. The backend's static info reports the real machine
   (verified: Ubuntu 24.04.5 LTS, AMD EPYC 9D25, 4 cores, 8.3 GB RAM, 4
   storage mounts, Wired network).
2. **数值随后端推送实时变化**
   Watch any widget: CPU load, memory usage and network up/down update
   about once a second from the backend's socket.io pushes (verified: a
   socket.io client receives `static-info`, `cpu-load` (4 cores),
   `ram-load` and `network-load` events live).
3. **显示本机的操作系统、主机名和运行时间**
   The System widget shows the OS (distro + release), the machine hostname
   in its heading, and "Up since" ticking every second (verified: the
   `static-info` event carries `os.distro`/`os.release`, `config.custom_host`
   set to the real hostname, and a live `os.uptime`).
4. **在应用里改配置只留 CPU 和内存两个部件，重开后生效**
   Click "Widgets" in the toolbar → uncheck everything except CPU and
   Memory → "Save". The page shows only those two at once, and the choice
   is saved (`POST /_api/widget-list` writes `config.json` in the app data
   directory). Close the app and reopen it: only the CPU and Memory widgets
   are shown (verified: after a backend restart the widget list reads back
   as `["cpu", "ram"]`).

## New features

- **Widgets picker** — toolbar "Widgets" button opens a panel to choose
  which widgets to show (System, CPU, Storage, Memory, Network, GPU).
  Saved in the app; applies immediately and survives a relaunch.
- **Copy summary** — toolbar "Copy summary" button copies a plain-text
  snapshot of the current readings (OS, CPU load, memory, storage,
  network) to the clipboard, with a legacy fallback where the Clipboard
  API is unavailable.
- **Pause live updates** — toolbar "Pause" button freezes the displayed
  readings (incoming pushes are ignored while paused; the connection stays
  up); "Resume" continues them.

Features the original already has (not claimed as new): dark mode toggle,
multi-core CPU view toggle, storage pagination, single-widget view via
query parameters, live charts with 20 datapoints per widget.

## 总管 (manager)

### 能操作 (operable)

Every core function is operable by reading the page and operating elements —
buttons, inputs and lists all carry readable names:

- Toolbar: "Choose widgets" button, widget checkboxes ("Show CPU widget",
  …), "Save widget selection" button, "Copy system summary" button,
  "Pause live updates" / "Resume live updates" button.
- System widget: "Dark Mode" switch, GitHub link ("GitHub Link").
- Hardware info: "Previous page" / "Next page" buttons on multi-page
  info tables.
- Widgets: CPU multi-core toggle, storage page controls.

### 能调用 (callable)

Four functions are declared in `acde.config.jsonc` under `actions`:

| Function | Parameters | Does |
| --- | --- | --- |
| `get_system_info` | — | Returns the current system overview (OS, CPU, RAM, storage, network). |
| `get_widget_list` | — | Returns the widgets currently shown on the dashboard. |
| `set_widget_list` | `widget_list` | Chooses which widgets to show (saved; takes effect when the app is reopened). |
| `refresh_stats` | — | Returns the latest live readings (CPU load, RAM, network, storage, GPU). |

The handlers are registered by `registerManagerActions` in
`upstream/apps/view/src/managerActions.ts` (patched in by
`005-manager-actions.patch`, called from `index.tsx`) and call the
backend's `/_api/*` routes same-origin. They return the data on success or
an `{ error: { code, message } }` object on invalid arguments.

Status: `acde:actions` is in the acdev 1.2.3 SDK, and the handlers are
written. Verified on a 1.2.3 build: the built package manifest
(`.acde/package.json`) DOES carry all four `actions` declarations,
alongside the backend entry (port 3000). The remaining unknown is whether
the manager actually calls them at acceptance — the call path cannot be
exercised locally.

## Known issues

- **Verification scope.** `acdev check` and `acdev build` pass on 1.2.3;
  the built package carries the backend entry (port 3000) and all four
  actions, and the web side is a real bundle. The four core items were
  verified at API level against the built package on 2026-12-03 (see
  above). A real-session run of the packaged app is still pending.
- **Disk I/O may read 0** on systems whose `/proc/diskstats` only exposes
  loop devices; disk *usage* (space) still reads correctly. The network
  widget's speed-test fields stay 0 because no speedtest CLI is bundled;
  live up/down traffic still updates.
- **No GPU, no GPU widget data**: the GPU widget renders an empty layout
  on machines without a GPU. The default widget list does not include it.

## AI tools used

- Muse (Meta) — migration design, patches, adapter layer, README.
- No other AI tools were used.
