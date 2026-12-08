// tui-side/index.ts
// Phase 0 spike entrypoint for Option B.
//
// It does what the opencode session route would do when B is selected:
//   1. Start the in-process HTTP+WS bridge server (serves the React app).
//   2. Open an OS webview pointing at the server.
//   3. Stream a sample OpenUI Lang program to the webview over WS, chunk by
//      chunk, simulating the model's streamed output.
//   4. Listen for action events from the webview and print them (in the real
//      fork these dispatch to opencode tools / MCP).
//
// Run:
//   bun run src/tui-side/index.ts
//
// Prereq: build the React app first:
//   bun run build:web        # -> dist-web/
// Then run this entry. A native webview window opens and renders the streamed
// OpenUI Lang via @openuidev/react-ui.

import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { startBridgeServer } from "./server.js";
import { openWebview } from "./webview.js";
import { streamSample } from "../web-side/sample.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = join(__dirname, "..", "..", "dist-web");

const SESSION_ID = "spike-session-1";

async function main() {
  const server = await startBridgeServer({ webRoot: WEB_ROOT });
  console.log(`[bridge] http://127.0.0.1:${server.httpPort}  ws://127.0.0.1:${server.wsPort}`);

  // Action round-trip: webview -> TUI -> (in prod) opencode tool/MCP.
  server.onClientMessage((msg) => {
    if (msg.type === "ready") {
      console.log(`[bridge] webview ready for session ${msg.sessionId}`);
      // Begin streaming the sample once the webview is mounted.
      streamSample(
        (full) => server.broadcast({ type: "chunk", sessionId: msg.sessionId, full }),
        () => server.broadcast({ type: "complete", sessionId: msg.sessionId }),
        { chunkSize: 40, delayMs: 80 },
      );
    } else if (msg.type === "action") {
      console.log(`[bridge] action from webview: ${msg.actionId}  payload=${JSON.stringify(msg.payload)}`);
      // Spike: echo back success. Production: await opencode tool call, then:
      //   server.broadcast({ type: "action_result", sessionId, actionId, ok, data });
      server.broadcast({
        type: "action_result",
        sessionId: msg.sessionId,
        actionId: msg.actionId,
        ok: true,
        data: { echoed: true },
      });
    }
  });

  // Open the embedded OS webview. run() blocks until the user closes the
  // window — for the spike that's the natural lifecycle.
  const wv = openWebview(server.url, "OpenCode — Generative UI (spike B)");
  console.log("[bridge] webview opened; streaming sample. Close the window to exit.");
  wv.run();

  // Window closed -> tear down.
  server.broadcast({ type: "session_end", sessionId: SESSION_ID });
  await server.close();
  console.log("[bridge] shut down.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
