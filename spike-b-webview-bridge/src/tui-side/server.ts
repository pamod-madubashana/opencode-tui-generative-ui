// tui-side/server.ts
// In-process HTTP + WebSocket server.
//
// HTTP serves the React bundle (the OpenUI surface) for the webview to load.
// WebSocket streams OpenUI Lang text from the active opencode session to the
// React app, and receives action events back.
//
// In the real fork this lives inside packages/tui-openui/ and is started by
// the session route when Option B is selected.

import { createServer } from "http";
import { readFile } from "fs/promises";
import { extname, join } from "path";
import { WebSocketServer, type WebSocket } from "ws";
import type { ServerMessage, ClientMessage } from "../shared/protocol.js";

export interface BridgeServer {
  httpPort: number;
  wsPort: number;
  url: string; // the URL the webview navigates to
  broadcast: (msg: ServerMessage) => void;
  onClientMessage: (handler: (msg: ClientMessage) => void) => void;
  close: () => Promise<void>;
}

export async function startBridgeServer(opts: {
  webRoot: string; // directory containing the built React app (index.html + assets)
  httpPort?: number;
  wsPort?: number;
}): Promise<BridgeServer> {
  const httpPort = opts.httpPort ?? 41799;
  const wsPort = opts.wsPort ?? 41800;

  const mime: Record<string, string> = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".woff2": "font/woff2",
  };

  const http = createServer(async (req, res) => {
    let urlPath = req.url ?? "/";
    if (urlPath === "/") urlPath = "/index.html";
    // Strip query; resolve under webRoot. (Spike only — production validates.)
    const filePath = join(opts.webRoot, urlPath.split("?")[0]);
    try {
      const buf = await readFile(filePath);
      res.writeHead(200, { "Content-Type": mime[extname(filePath)] ?? "application/octet-stream" });
      res.end(buf);
    } catch {
      res.writeHead(404);
      res.end("not found");
    }
  });

  await new Promise<void>((r) => http.listen(httpPort, "127.0.0.1", r));

  const wss = new WebSocketServer({ port: wsPort, host: "127.0.0.1" });
  const sockets = new Set<WebSocket>();
  const clientHandlers = new Set<(msg: ClientMessage) => void>();

  wss.on("connection", (ws) => {
    sockets.add(ws);
    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as ClientMessage;
        for (const h of clientHandlers) h(msg);
      } catch {
        // ignore malformed
      }
    });
    ws.on("close", () => sockets.delete(ws));
  });

  return {
    httpPort,
    wsPort,
    url: `http://127.0.0.1:${httpPort}/?ws=127.0.0.1:${wsPort}`,
    broadcast: (msg: ServerMessage) => {
      const data = JSON.stringify(msg);
      for (const ws of sockets) if (ws.readyState === ws.OPEN) ws.send(data);
    },
    onClientMessage: (handler) => clientHandlers.add(handler),
    close: async () => {
      for (const ws of sockets) ws.close();
      wss.close();
      http.close();
    },
  };
}
