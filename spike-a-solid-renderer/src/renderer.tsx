// renderer.tsx
// The Solid renderer for OpenUI Lang element trees, backed by @opentui/solid.
//
// Pipeline:
//   streamed text  ->  createStreamingParser  ->  ParseResult.root (ElementNode tree)
//                                                      ->  <ElementView> (recursive Solid)
//
// For the spike we parse with `createStreamingParser` and render the resolved
// tree directly with Solid. For reactive `$variables`, queries and mutations
// (forms, action round-trips) the production version drives
// `createRendererRuntime` from `@openuidev/lang-core/runtime` and re-renders
// on `runtime.subscribe`. That is marked TODO below.
//
// NOTE on @opentui/solid primitives: the exact exports of @opentui/solid are
// whatever opencode's TUI pins (see packages/tui/package.json, "catalog:").
// This spike assumes the common opentui surface: <Box>, <Text>. If your pin
// exposes <Scroll>, <Input>, <Table> etc., map them in the components below.
// Verify with: `node -e "console.log(Object.keys(require('@opentui/solid')))"`.

import { createSignal, createMemo, For, Show, type Component } from "solid-js";
import { render } from "@opentui/solid";
import { createStreamingParser, type ElementNode, type ParseResult } from "@openuidev/lang-core";
import { librarySchema } from "./library.js";

// ── element tree → Solid ──────────────────────────────────────────────────────

const ElementView: Component<{ node: ElementNode | undefined }> = (props) => {
  return (
    <Show when={props.node} fallback={<Text> </Text>}>
      {(node) => <NodeByKind node={node()} />}
    </Show>
  );
};

const NodeByKind: Component<{ node: ElementNode }> = (props) => {
  const name = () => props.node.component;
  const propsObj = () => props.node.props ?? {};

  // children: OpenUI Lang references children by name; after resolution they
  // appear on `props.children` as already-resolved ElementNodes (when the
  // runtime resolves them) OR as string names (parser-only mode). We handle
  // both.
  const childNodes = (): ElementNode[] => {
    const c = propsObj().children;
    if (!c) return [];
    if (Array.isArray(c)) {
      return c.filter((x): x is ElementNode => x && typeof x === "object" && "component" in x);
    }
    return [];
  };

  switch (name()) {
    case "Stack":
      return (
        <Box flexDirection="column">
          <For each={childNodes()}>{(child) => <ElementView node={child} />}</For>
        </Box>
      );
    case "CardHeader":
      return (
        <Box>
          <Text bold>{propsObj().title as string}</Text>
          <Show when={propsObj().subtitle}>
            {(s) => <Text muted> — {s()}</Text>}
          </Show>
        </Box>
      );
    case "TextContent":
      return (
        <Text
          muted={propsObj().emphasis === "muted"}
          bold={propsObj().emphasis === "strong"}
        >
          {propsObj().text as string}
        </Text>
      );
    case "Table":
      return <TableView columns={propsObj().columns} rows={propsObj().rows} title={propsObj().title} />;
    case "KeyValue":
      return <KeyValueView items={propsObj().items} title={propsObj().title} />;
    case "ProgressBar":
      return <ProgressBarView value={propsObj().value} label={propsObj().label} width={propsObj().width} />;
    case "Sparkline":
      return <SparklineView data={propsObj().data} label={propsObj().label} />;
    case "CodeBlock":
      return (
        <Box>
          <Text muted>{"```" + (propsObj().language ?? "")}</Text>
          <Text>{propsObj().code as string}</Text>
          <Text muted>{"```"}</Text>
        </Box>
      );
    case "Action":
      return (
        <Box>
          <Text bold>{"[ "}</Text>
          <Text accent>{propsObj().label as string}</Text>
          <Text bold>{" ]"}</Text>
        </Box>
      );
    default:
      // Unknown component: render a placeholder instead of crashing. The
      // production path reports this via runtime.commit() -> onError.
      return (
        <Box>
          <Text muted>{"<"}</Text>
          <Text accent>{name()}</Text>
          <Text muted>{">"}</Text>
        </Box>
      );
  }
};

// ── terminal widget implementations ──────────────────────────────────────────

const TableView: Component<{
  columns?: string[];
  rows?: string[][];
  title?: string;
}> = (props) => {
  const cols = () => props.columns ?? [];
  const rows = () => props.rows ?? [];
  // Column widths: max of header and longest cell, capped at 24.
  const widths = createMemo(() =>
    cols().map((c, i) => {
      const cellMax = Math.max(c.length, ...rows().map((r) => (r[i] ?? "").length));
      return Math.min(24, Math.max(6, cellMax));
    }),
  );
  const pad = (s: string, w: number) => (s + " ".repeat(w)).slice(0, w);
  return (
    <Box flexDirection="column">
      <Show when={props.title}>{(t) => <Text muted>{t()}</Text>}</Show>
      <Box>
        <For each={cols()}>{(c, i) => <Text bold>{pad(c, widths()[i()])}  </Text>}</For>
      </Box>
      <For each={rows()}>
        {(row) => (
          <Box>
            <For each={row}>{(cell, i) => <Text>{pad(cell, widths()[i()])}  </Text>}</For>
          </Box>
        )}
      </For>
    </Box>
  );
};

const KeyValueView: Component<{ items?: { key: string; value: string }[]; title?: string }> = (props) => (
  <Box flexDirection="column">
    <Show when={props.title}>{(t) => <Text muted>{t()}</Text>}</Show>
    <For each={props.items ?? []}>
      {(item) => (
        <Box>
          <Text muted>{item.key + ": "}</Text>
          <Text>{item.value}</Text>
        </Box>
      )}
    </For>
  </Box>
);

const ProgressBarView: Component<{ value?: number; label?: string; width?: number }> = (props) => {
  const w = () => props.width ?? 30;
  const filled = createMemo(() => Math.round((props.value ?? 0) * w()));
  const bar = createMemo(() => "█".repeat(filled()) + "░".repeat(w() - filled()));
  return (
    <Box>
      <Show when={props.label}>{(l) => <Text muted>{l() + " "}</Text>}</Show>
      <Text accent>{bar()}</Text>
      <Text muted>{" " + Math.round((props.value ?? 0) * 100) + "%"}</Text>
    </Box>
  );
};

const SparklineView: Component<{ data?: number[]; label?: string }> = (props) => {
  const glyphs = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];
  const spark = createMemo(() => {
    const d = props.data ?? [];
    if (d.length === 0) return "";
    const lo = Math.min(...d);
    const hi = Math.max(...d);
    const span = hi - lo || 1;
    return d
      .map((v) => glyphs[Math.max(0, Math.min(7, Math.round(((v - lo) / span) * 7)))])
      .join("");
  });
  return (
    <Box>
      <Show when={props.label}>{(l) => <Text muted>{l() + " "}</Text>}</Show>
      <Text accent>{spark()}</Text>
    </Box>
  );
};

// ── top-level <OpenUIRenderer> ───────────────────────────────────────────────

export const OpenUIRenderer: Component<{
  text: () => string;
  complete?: () => boolean;
}> = (props) => {
  // One streaming parser per mounted renderer. `set` takes the full text so
  // far; OpenUI Lang is designed so partial text yields a best-effort tree.
  const parser = createStreamingParser(librarySchema, "Stack");

  const result = createMemo<ParseResult>(() => {
    const r = parser.set(props.text(), props.complete?.() ?? false);
    return r;
  });

  // TODO(production): replace the direct tree render with
  //   const runtime = createRendererRuntime({ library: terminalLibrary, ... });
  //   runtime.subscribe(() => setResult(runtime.render(props.text(), !props.complete())));
  //   onMount(runtime.mount); createEffect(() => runtime.commit()); onCleanup(runtime.unmount);
  // so that $variables, Query/Mutation and form state become reactive.

  return <ElementView node={result().root} />;
};

// Convenience: render straight into the terminal process.
export function renderIntoTerminal(text: () => string, complete: () => boolean) {
  render(() => <OpenUIRenderer text={text} complete={complete} />);
}
