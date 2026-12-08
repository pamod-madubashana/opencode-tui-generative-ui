// shared/protocol.ts
// The WebSocket message contract between the TUI side (host) and the webview
// side (React app). One channel per session tab.

export type ServerMessage =
  // TUI -> webview: a chunk of OpenUI Lang text. `full` is the complete text
  // so far (OpenUI Lang streaming parsers take the full text, not a delta).
  | { type: "chunk"; sessionId: string; full: string }
  // TUI -> webview: stream finished; parser may finalize.
  | { type: "complete"; sessionId: string }
  // TUI -> webview: result of an action/tool the webview requested.
  | { type: "action_result"; sessionId: string; actionId: string; ok: boolean; data?: unknown; error?: string }
  // TUI -> webview: tear down this session's surface.
  | { type: "session_end"; sessionId: string };

export type ClientMessage =
  // webview -> TUI: user interacted with a component (button/form submit).
  | { type: "action"; sessionId: string; actionId: string; payload?: unknown }
  // webview -> TUI: webview finished loading; ready for chunks.
  | { type: "ready"; sessionId: string };

export const PROTOCOL_VERSION = "openui-bridge-1";
