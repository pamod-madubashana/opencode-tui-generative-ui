// sample.ts
// A sample OpenUI Lang program the model might emit, streamed in chunks.
//
// OpenUI Lang is statement-based: `root = Stack([header, body])` references
// `header` and `body` by name; later statements define them. Forward
// references resolve once the definition arrives — this is why the streaming
// parser takes the *full text so far* on every `set()`, not just the delta.

export const SAMPLE_PROGRAM = `root = Stack([header, summary, tbl, trend, cta])
header = CardHeader(title: "Merge readiness", subtitle: "branch feat/openui -> dev")
summary = TextContent(text: "9 of 10 checks pass. One flaky test on macOS arm64.", emphasis: "normal")
tbl = Table(
  title: "Checks",
  columns: ["Check", "Status", "Notes"],
  rows: [
    ["typecheck", "pass", "tsc -b clean"],
    ["unit", "pass", "412 passed"],
    ["e2e", "flaky", "macos-arm64 timeout"],
    ["bundle", "pass", "284 KB"],
  ],
)
trend = Sparkline(label: "CI minutes (7d)", data: [12, 18, 14, 22, 19, 27, 24])
cta = Action(label: "Re-run flaky job", action: "ci.rerun")`;

// Simulate the model emitting the program token-by-token. In the real opencode
// integration this comes from the session message stream.
export function streamSample(
  onChunk: (fullTextSoFar: string) => void,
  onDone: () => void,
  opts: { chunkSize?: number; delayMs?: number } = {},
) {
  const { chunkSize = 24, delayMs = 120 } = opts;
  const chars = SAMPLE_PROGRAM;
  let i = 0;
  const timer = setInterval(() => {
    i = Math.min(chars.length, i + chunkSize);
    onChunk(chars.slice(0, i));
    if (i >= chars.length) {
      clearInterval(timer);
      onDone();
    }
  }, delayMs);
  return () => clearInterval(timer);
}
