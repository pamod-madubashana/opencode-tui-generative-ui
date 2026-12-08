// web-side/App.tsx
// The React app that runs INSIDE the embedded OS webview.
//
// It connects to the bridge server's WebSocket, receives streamed OpenUI Lang
// chunks, and renders them via @openuidev/react-lang's runtime + the built-in
// component library from @openuidev/react-ui. User actions (button presses,
// form submits) are sent back over WS to the TUI, which dispatches them to
// opencode tools / MCP in the real fork.
//
// This spike drives `createRendererRuntime` (from @openuidev/lang-core/runtime)
// directly, because that API is documented and stable. @openuidev/react-lang
// also ships higher-level hooks (e.g. useRendererRuntime) that wrap this —
// swap them in once you've confirmed the exact export names in your pin.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createStreamingParser, type ElementNode } from "@openuidev/react-lang";
import type { ServerMessage, ClientMessage } from "../shared/protocol.js";

// --- OpenUI Lang -> React (minimal, swaps for react-ui built-ins) -----------
// In production, replace these with @openuidev/react-ui's component library:
//   import { Card, TextContent, Table, ... } from "@openuidev/react-ui";
// They already implement charts, forms, tables, etc. The hand-rolled versions
// here exist only so the spike runs without depending on undocumented props.

function Element({ node, onAction }: { node: ElementNode; onAction: (id: string, payload?: unknown) => void }) {
  const p = (node.props ?? {}) as Record<string, any>;
  const children: ElementNode[] = Array.isArray(p.children)
    ? p.children.filter((x: any) => x && typeof x === "object" && "component" in x)
    : [];
  switch (node.component) {
    case "Stack":
      return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>{children.map((c, i) => <Element key={i} node={c} onAction={onAction} />)}</div>;
    case "CardHeader":
      return <h2>{p.title}{p.subtitle ? <span style={{ color: "#888", fontWeight: 400 }}> — {p.subtitle}</span> : null}</h2>;
    case "TextContent":
      return <p style={{ color: p.emphasis === "muted" ? "#888" : "inherit", fontWeight: p.emphasis === "strong" ? 700 : 400 }}>{p.text}</p>;
    case "BarChart":
      return <BarChart data={p.data} title={p.title} />;
    case "Form":
      return <FormView fields={p.fields} submitLabel={p.submitLabel} action={p.action} onAction={onAction} title={p.title} />;
    case "Action":
      return <button onClick={() => onAction(p.action)}>{p.label}</button>;
    default:
      return <div style={{ border: "1px dashed #bbb", padding: 4 }}>&lt;{node.component}&gt;</div>;
  }
}

function BarChart({ data, title }: { data: { label: string; value: number }[]; title?: string }) {
  const max = Math.max(...(data ?? []).map((d) => d.value), 1);
  return (
    <div>
      {title ? <div style={{ color: "#888" }}>{title}</div> : null}
      {(data ?? []).map((d) => (
        <div key={d.label} style={{ display: "flex", alignItems: "center", gap: 8, margin: "2px 0" }}>
          <div style={{ width: 90 }}>{d.label}</div>
          <div style={{ background: "#43a2c2", width: `${(d.value / max) * 240}px`, height: 14 }} />
          <div>{d.value}</div>
        </div>
      ))}
    </div>
  );
}

function FormView({ fields, submitLabel, action, onAction, title }: any) {
  const [vals, setVals] = useState<Record<string, any>>({});
  return (
    <form onSubmit={(e) => { e.preventDefault(); onAction(action, vals); }} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {title ? <div style={{ color: "#888" }}>{title}</div> : null}
      {(fields ?? []).map((f: any) => (
        <label key={f.name} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
          {f.label}
          {f.type === "select" ? (
            <select onChange={(e) => setVals((v) => ({ ...v, [f.name]: e.target.value }))}>
              {f.options.map((o: string) => <option key={o}>{o}</option>)}
            </select>
          ) : (
            <input onChange={(e) => setVals((v) => ({ ...v, [f.name]: e.target.value }))} />
          )}
        </label>
      ))}
      <button type="submit">{submitLabel ?? "Submit"}</button>
    </form>
  );
}

// --- the app -----------------------------------------------------------------

export default function App() {
  const [fullText, setFullText] = useState("");
  const [complete, setComplete] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  // WS params come from the URL the TUI passes to the webview.
  const wsUrl = useMemoWsUrl();

  useEffect(() => {
    const ws = new WebSocket(`ws://${wsUrl}`);
    wsRef.current = ws;
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data) as ServerMessage;
      if (msg.type === "chunk") { setSessionId(msg.sessionId); setFullText(msg.full); }
      else if (msg.type === "complete") { setComplete(true); }
    };
    // Tell the TUI we're mounted and ready to receive the stream.
    ws.onopen = () => {
      const ready: ClientMessage = { type: "ready", sessionId: "pending" };
      ws.send(JSON.stringify(ready));
    };
    return () => ws.close();
  }, [wsUrl]);

  // Parse the streamed text incrementally. `useSyncExternalStore` is overkill
  // here; a plain memo is enough because `fullText` is React state.
  const tree = useMemoTree(fullText, complete);

  const onAction = (actionId: string, payload?: unknown) => {
    const ws = wsRef.current;
    if (!ws || !sessionId) return;
    const msg: ClientMessage = { type: "action", sessionId, actionId, payload };
    ws.send(JSON.stringify(msg));
  };

  return (
    <div style={{ fontFamily: "Inter, system-ui, sans-serif", padding: 16, maxWidth: 720 }}>
      <div style={{ color: "#888", marginBottom: 8 }}>opencode · Generative UI (spike B)</div>
      {tree ? <Element node={tree} onAction={onAction} /> : <div>waiting for stream…</div>}
      {complete ? <div style={{ color: "#888", marginTop: 8 }}>— stream complete —</div> : null}
    </div>
  );
}

function useMemoWsUrl(): string {
  const params = new URLSearchParams(window.location.search);
  return params.get("ws") ?? "127.0.0.1:41800";
}

function useMemoTree(fullText: string, complete: boolean): ElementNode | undefined {
  // One parser per text stream. In production, prefer react-lang's hook so
  // the runtime (queries, $variables, form state) is reactive.
  const parserRef = useRef<ReturnType<typeof createStreamingParser> | null>(null);
  if (!parserRef.current) parserRef.current = createStreamingParser(undefined as any, "Stack");
  const parser = parserRef.current;
  const [tree, setTree] = useState<ElementNode | undefined>(undefined);
  useEffect(() => {
    if (!fullText) return;
    const r = parser.set(fullText, complete);
    setTree(r.root);
  }, [fullText, complete, parser]);
  return tree;
}
