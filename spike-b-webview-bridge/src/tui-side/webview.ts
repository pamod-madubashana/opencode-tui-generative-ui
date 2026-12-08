// tui-side/webview.ts
// Opens an in-process OS webview window via @webview/webview and points it at
// the bridge server. This is what makes Option B an *embedded* webview rather
// than a popout browser tab: the window is owned by the opencode process, so
// it closes when the session ends and shares lifecycle with the TUI.
//
// @webview/webview is a Node native addon that wraps the OS webview:
//   - Windows: WebView2 (Edge/Chromium)
//   - macOS:   WKWebView (Safari/WebKit)
//   - Linux:   webkitgtk
// Prebuilt binaries ship for all three, so no system browser is required.
//
// IMPORTANT: `webview.run()` blocks the calling thread (it is the platform
// event loop). For the spike we run it on the main thread after handing the
// TUI's own loop off (see index.ts). In the real fork, run it on a Worker
// thread or use the non-blocking `step()` loop if your @webview/webview pin
// exposes it, so the TUI event loop keeps ticking.

import { Webview } from "@webview/webview";

export interface WebViewHandle {
  navigate: (url: string) => void;
  setTitle: (title: string) => void;
  run: () => void; // blocks until window closes
  terminate: () => void;
}

export function openWebview(url: string, title = "OpenCode — Generative UI"): WebViewHandle {
  const w = new Webview(false /* debug = off */);
  w.setTitle(title);
  // Reasonable default size; the user can resize. opencode could also make
  // this a side-pane geometry in future.
  w.setSize(900, 640);
  w.navigate(url);

  // Optional native IPC bridge via w.bind(): we deliberately do NOT use it for
  // the OpenUI data stream — that goes over WebSocket so the same protocol
  // works whether the surface is this embedded webview OR a popout browser.
  // w.bind() is reserved for window-control signals (close, focus) in prod.

  return {
    navigate: (u: string) => w.navigate(u),
    setTitle: (t: string) => w.setTitle(t),
    run: () => w.run(),
    terminate: () => w.terminate(),
  };
}
