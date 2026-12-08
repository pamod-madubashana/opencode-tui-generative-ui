// library.ts
// Terminal-native OpenUI component library for the Solid renderer (Option A).
//
// Each component is declared with `defineComponent` from @openuidev/lang-core,
// backed by a Zod schema for its props. The Solid implementation lives in
// `renderer.tsx` and is keyed by the same `name`.
//
// This is the *terminal-friendly* subset: only widgets that survive a
// fixed-width cell grid. No rich charts beyond a sparkline, no absolute
// positioning, no images. The model can only emit what we register here.

import { createLibrary, defineComponent } from "@openuidev/lang-core";
import { z } from "zod";

// --- Stack: vertical container, the usual OpenUI root -------------------------
export const Stack = defineComponent({
  name: "Stack",
  props: {
    children: z.array(z.string()).default([]).describe("Names of child statements"),
    gap: z.number().int().min(0).max(4).default(1).describe("Blank lines between children"),
  },
});

// --- CardHeader: a titled banner --------------------------------------------
export const CardHeader = defineComponent({
  name: "CardHeader",
  props: {
    title: z.string().describe("Header text"),
    subtitle: z.string().optional().describe("Secondary line"),
  },
});

// --- TextContent: a wrapped paragraph ---------------------------------------
export const TextContent = defineComponent({
  name: "TextContent",
  props: {
    text: z.string().describe("Body text"),
    emphasis: z.enum(["normal", "muted", "strong"]).default("normal"),
  },
});

// --- Table: column/row data, renders as an ASCII grid ------------------------
export const Table = defineComponent({
  name: "Table",
  props: {
    columns: z.array(z.string()).min(1),
    rows: z.array(z.array(z.string())).default([]),
    title: z.string().optional(),
  },
});

// --- KeyValue: flat label/value list ----------------------------------------
export const KeyValue = defineComponent({
  name: "KeyValue",
  props: {
    items: z.array(z.object({ key: z.string(), value: z.string() })),
    title: z.string().optional(),
  },
});

// --- ProgressBar: 0..1 fill rendered as a bar -------------------------------
export const ProgressBar = defineComponent({
  name: "ProgressBar",
  props: {
    value: z.number().min(0).max(1),
    label: z.string().optional(),
    width: z.number().int().min(8).max(60).default(30),
  },
});

// --- Sparkline: a tiny inline trend from a numeric series -------------------
export const Sparkline = defineComponent({
  name: "Sparkline",
  props: {
    data: z.array(z.number()),
    label: z.string().optional(),
  },
});

// --- CodeBlock: monospaced, fenced ------------------------------------------
export const CodeBlock = defineComponent({
  name: "CodeBlock",
  props: {
    code: z.string(),
    language: z.string().optional(),
  },
});

// --- Action: a selectable button the user can press (fires an action) -------
export const Action = defineComponent({
  name: "Action",
  props: {
    label: z.string(),
    action: z.string().describe("Action id round-tripped to the host on select"),
  },
});

// The library. `toJSONSchema()` feeds the streaming parser; `toSpec()` feeds
// `generateSystemPrompt()`. See README.md for the prompt step.
export const terminalLibrary = createLibrary({
  name: "opencode-tui-terminal",
  components: [
    Stack,
    CardHeader,
    TextContent,
    Table,
    KeyValue,
    ProgressBar,
    Sparkline,
    CodeBlock,
    Action,
  ],
  root: "Stack",
});

// One-time schema used to construct the streaming parser.
export const librarySchema = terminalLibrary.toJSONSchema();
