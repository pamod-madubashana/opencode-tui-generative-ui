// web-side/sample.ts
// Shared sample OpenUI Lang program + a fake streamer. In production this
// text comes from the model via the opencode session, and the TUI side
// forwards it over WS. We mirror it on the web side only so the spike's
// streamer (tui-side/index.ts) can import it without a second copy of the
// program.

export const SAMPLE_PROGRAM = `root = Stack([header, summary, chart, form, cta])
header = CardHeader(title: "Deploy preview", subtitle: "service api-gateway")
summary = TextContent(text: "Build passed. 1 config drift detected in us-east-1. Review before promote.")
chart = BarChart(
  title: "p95 latency by region (ms)",
  data: [
    { label: "us-east-1", value: 184 },
    { label: "us-west-2", value: 142 },
    { label: "eu-west-1", value: 176 },
    { label: "ap-south-1", value: 221 },
  ],
)
form = Form(
  title: "Promote to production?",
  fields: [
    { name: "confirm", type: "select", options: ["yes", "no"], label: "Confirm" },
    { name: "note", type: "text", label: "Release note" },
  ],
  submitLabel: "Promote",
  action: "deploy.promote",
)
cta = Action(label: "Open PR diff", action: "open.diff")`;

export function streamSample(
  onChunk: (fullTextSoFar: string) => void,
  onDone: () => void,
  opts: { chunkSize?: number; delayMs?: number } = {},
) {
  const { chunkSize = 40, delayMs = 80 } = opts;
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
