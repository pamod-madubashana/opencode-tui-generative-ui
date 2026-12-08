// index.tsx
// Phase 0 spike entrypoint (Option A — terminal-native Solid renderer).
//
// Goal: prove that a streamed OpenUI Lang program parses via
// @openuidev/lang-core and renders incrementally as Solid components in a
// real terminal, with no React dependency.
//
// Run:  bun run src/index.tsx   (needs a real TTY; in a headless shell the
//       opentui renderer will still parse + walk the tree, it just won't paint)

import { createSignal } from "solid-js";
import { render } from "@opentui/solid";
import { OpenUIRenderer } from "./renderer.js";
import { streamSample } from "./sample.js";

function App() {
  const [text, setText] = createSignal("");
  const [complete, setComplete] = createSignal(false);

  streamSample(
    (full) => setText(full),
    () => setComplete(true),
    { chunkSize: 32, delayMs: 90 },
  );

  return (
    <box style={{ flexDirection: "column", padding: 1 }}>
      <text style={{ color: "gray" }}>opencode-tui · OpenUI Lang spike (Option A)</text>
      <OpenUIRenderer text={text} complete={complete} />
      <Show when={complete()}>
        <text style={{ color: "gray" }}>— stream complete —</text>
      </Show>
    </box>
  );
}

// Lowercase host elements (<box>, <text>) are the @opentui/solid defaults in
// opencode's TUI. If your @opentui/solid pin uses capitalized <Box>/<Text>,
// swap the casing — the Solid renderer in renderer.tsx uses the capitalized
// form; unify to match your pin before running.
render(() => <App />);
