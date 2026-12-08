# Spike B — Embedded OS WebView Bridge

Phase 0 proof for **Option B** (the primary path): the opencode TUI spawns an
in-process HTTP+WebSocket server and opens an **embedded OS webview** via
`@webview/webview`, which renders streamed OpenUI Lang through
`@openuidev/react-ui` / `@openuidev/react-lang`. Actions round-trip back over
WebSocket to the TUI.

## What it proves

1. The TUI process can host a localhost HTTP+WS server and serve a React
   bundle to an in-process webview — no external browser tab.
2. OpenUI Lang text streamed from the "session" reaches the React app over WS
   and renders incrementally via `@openuidev/react-lang`.
3. User actions (button press, form submit) flow webview → WS → TUI, and the
   TUI can reply with `action_result` — the full round-trip the opencode
   tool/MCP integration needs.
4. The webview's lifecycle is bound to the opencode process: closing the
   window tears the session surface down.

## Architecture

```
 opencode process (TUI side)                    embedded webview (web side)
 ┌────────────────────────────┐                 ┌──────────────────────────┐
 │ session message stream     │                 │  React app               │
 │   detects ```openui blocks │── chunk ──WS──▶ │  @openuidev/react-lang   │
 │   forwards raw text        │                 │  @openuidev/react-ui     │
 │                            │◀─ action ─WS─── │  (charts/forms/tables)   │
 │ ToolProvider adapter       │── result ─WS──▶ │                          │
 │   -> opencode tools / MCP  │                 └──────────────────────────┘
 └────────────────────────────┘                          ▲
          ▲                                               │ HTTP (bundle)
          │ owns                              @webview/webview native window
   @webview/webview                           WebView2 / WKWebView / webkitgtk
```

## Files

| File | Purpose |
|------|---------|
| `src/shared/protocol.ts` | WS message contract (chunk / complete / action / action_result / ready / session_end). |
| `src/tui-side/server.ts` | In-process HTTP + WS server; serves the React bundle and relays messages. |
| `src/tui-side/webview.ts` | Opens the OS webview via `@webview/webview`; sets size/title; `run()` is the platform loop. |
| `src/tui-side/index.ts` | Spike entry: starts server, opens webview, streams the sample, prints actions. |
| `src/web-side/App.tsx` | React app: WS client + streamed OpenUI Lang → runtime → React components; sends actions back. |
| `src/web-side/main.tsx` / `index.html` | React mount + HTML host. |
| `src/web-side/sample.ts` | Sample OpenUI Lang program + fake streamer (shared import with the TUI side). |

## Run

```bash
cd spike-b-webview-bridge
bun install

# 1. Build the React bundle the webview will load
bun run build:web        # outputs dist-web/

# 2. Start the TUI side — opens a native webview window and streams the sample
bun run src/tui-side/index.ts
```

A native OS webview window opens and renders the sample program (a deploy
preview card with a bar chart and a promote form) progressively as it
"streams" in. Submitting the form prints an action line on the TUI side and
echoes a result back to the webview.

## Needs a real environment

- A display. `@webview/webview` opens a real OS window, so this does not run
  headless / over SSH without X forwarding or Wayland. On a headless box,
  Option A (the terminal renderer) takes over — see the design doc's runtime
  switching section.
- `@webview/webview` prebuilt native binaries (Win/macOS/Linux) — `bun install`
  fetches them. On Linux you also need `libwebkit2gtk-4.1` system-wide.

## Production notes (what the spike skips)

- `webview.run()` blocks. In the fork, run the webview on a Worker thread or
  use the non-blocking `step()` loop so the TUI's own event loop keeps
  ticking.
- The React bundle is built once and served statically. For dev, `vite` HMR
  is wired via the `dev` script.
- `@openuidev/react-ui`'s prebuilt component library (charts, forms, tables,
  dashboards) replaces the hand-rolled React components in `App.tsx` — the
  spike's minimal versions exist only to avoid depending on undocumented
  prop shapes. The runtime contract (`createRendererRuntime`) is what matters
  and is stable.
