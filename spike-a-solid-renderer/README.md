# Spike A — Terminal-Native Solid OpenUI Renderer

Phase 0 proof for **Option A** (the fallback path): render streamed OpenUI Lang
inside the opencode TUI using a Solid renderer built on `@openuidev/lang-core`
+ `@opentui/solid`, with no React dependency.

## What it proves

1. `createStreamingParser` from `@openuidev/lang-core` parses a streamed
   OpenUI Lang program into an `ElementNode` tree as tokens arrive.
2. That tree can be walked recursively and emitted as Solid components backed
   by `@opentui/solid` terminal primitives.
3. Incremental `parser.set(fullText, complete?)` calls re-render cleanly —
   widgets appear and update mid-stream, matching opencode's streaming chat.
4. A terminal-friendly component subset (Card, Table, KeyValue, ProgressBar,
   Sparkline, CodeBlock, Action) is sufficient for a coding-agent chat.

## Files

| File | Purpose |
|------|---------|
| `src/library.ts` | The terminal OpenUI component library via `createLibrary` + `defineComponent` (Zod props). |
| `src/renderer.tsx` | `<OpenUIRenderer>` Solid component: streaming parser -> `ElementNode` tree -> Solid widgets on `@opentui/solid`. |
| `src/sample.ts` | A sample OpenUI Lang program + a fake streamer that emits it token-by-token. |
| `src/index.tsx` | opentui Solid app entry; mounts `<OpenUIRenderer>` and streams the sample. |

## Run

```bash
cd spike-a-solid-renderer
bun install
bun run src/index.tsx
```

You should see the sample program render progressively: a card header, a
summary line, an ASCII table of CI checks, a sparkline, and a selectable
action — all updating as the "stream" arrives.

## Needs a real environment

- A real TTY (run from a terminal, not a piped/non-interactive shell). In a
  headless context the parser + tree walk still execute; only the paint is
  skipped.
- `@opentui/solid` and `@opentui/core` resolve at the versions opencode pins
  (see `packages/tui/package.json` `"catalog:"`). If your pin uses capitalized
  host elements (`<Box>`/`<Text>`), align the casing in `index.tsx`.

## What this spike deliberately skips (production TODO)

- `createRendererRuntime` from `@openuidev/lang-core/runtime` for reactive
  `$variables`, `Query`/`Mutation`, and form state. The spike renders the
  parsed tree directly; production drives the runtime and re-renders on
  `runtime.subscribe`.
- Action round-trips (button press -> host tool call -> updated tree). Wired
  in Phase 4 of the main design.
- Parse-failure fallback to raw text. Production shows the raw fenced block
  when `result.meta.errors` is non-empty.
