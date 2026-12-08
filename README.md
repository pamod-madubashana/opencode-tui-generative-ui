# opencode-tui-generative-ui

Phase 0 design + spikes for bringing **OpenUI Lang** generative UI into the
[opencode](https://github.com/anomalyco/opencode) terminal chat.

> **Not affiliated with OpenCode.** This project is built on top of opencode and
> uses "opencode" in its name only to describe what it integrates with. It is
> not built by the OpenCode team and is not affiliated with them. OpenCode is a
> trademark of its respective owners.

## Why

opencode's TUI renders assistant messages as styled markdown. It cannot render
structured, interactive widgets — sortable tables, submittable forms, charts,
dashboards. The model's output is text and the TUI treats it as text. OpenUI
Lang ([thesysdev/openui](https://github.com/thesysdev/openui)) is a
streaming-first structured-UI language that lets the model emit a typed
component tree instead of prose. This repo contains the Phase 0 spikes that
prove the integration before any fork work.

## The two-path strategy

opencode's TUI is **Solid.js rendered to the terminal via `@opentui/solid`**
(not Ink, not bubbletea). OpenUI's core (`@openuidev/lang-core`) is
framework-agnostic and explicitly exposes a `runtime` subpath for framework
renderer authors — but ships no Solid renderer and no terminal renderer. So we
build one of each and switch between them at runtime:

| Path | Renderer | Role |
|------|----------|------|
| **Option A** | terminal-native Solid on `@opentui/solid` + `@openuidev/lang-core` | **Fallback** — works over SSH / headless |
| **Option B** | embedded OS webview via `@webview/webview` + `@openuidev/react-ui` | **Primary** — reuses OpenUI's full React renderer + component libraries |

B is the default when a display is available; A activates over SSH or when the
user opts out of the webview. Both share one streaming parser and one prompt
generator.

## Repo layout

```
spike-a-solid-renderer/     Option A — terminal Solid OpenUI renderer
  src/library.ts            terminal OpenUI component library (defineComponent + Zod)
  src/renderer.tsx          <OpenUIRenderer> Solid component on @opentui/solid
  src/sample.ts             sample OpenUI Lang program + fake streamer
  src/index.tsx             opentui Solid app entry
  README.md                 what it proves, how to run, what it skips

spike-b-webview-bridge/     Option B — embedded webview bridge
  src/shared/protocol.ts    WS message contract (chunk / action / result)
  src/tui-side/server.ts    in-process HTTP + WS server
  src/tui-side/webview.ts   @webview/webview native-window opener
  src/tui-side/index.ts     spike entry: starts server, opens webview, streams
  src/web-side/App.tsx      React app: WS client + streamed OpenUI Lang → widgets
  src/web-side/main.tsx     React mount
  src/web-side/index.html   HTML host
  src/web-side/sample.ts    sample OpenUI Lang program + streamer
  README.md                 architecture diagram, how to run, production notes
```

## Run the spikes

```bash
# Option A — terminal Solid renderer (needs a real TTY)
cd spike-a-solid-renderer
bun install
bun run src/index.tsx

# Option B — embedded webview (needs a display)
cd spike-b-webview-bridge
bun install
bun run build:web        # build the React bundle the webview loads
bun run src/tui-side/index.ts
```

See each spike's README for what it proves, what it deliberately skips, and the
production TODOs (reactive runtime, action round-trips, the experiments gate).

## Status

Phase 0 — spikes only. The next steps (a new `packages/tui-openui/` package on
an opencode fork, session-route wiring, prompt injection via
`generateSystemPrompt`, the `dialog-experiments.tsx` gate) are described in the
accompanying design doc.

## License

MIT — same as both upstream projects (opencode, openui).
