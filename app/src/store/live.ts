// Direct Wolfx connections: HTTP snapshots for history, WebSockets for live frames.
// No QuakeSignal server sits in between, on any platform.
import { computed, effect, lifecycle, network, signal, wakeCount } from "nsh";
import { EEW_SOURCES, normalizeMessage, routeSource, type SourceId } from "../core/feed";
import { deliver } from "./alerts";
import { ingest } from "./events";

export const WOLFX_HTTP = "https://api.wolfx.jp";
export const WOLFX_WS = "wss://ws-api.wolfx.jp";

interface Route {
  path: string;
  sources: SourceId[];
  queries: string[];
}

const ROUTES: Route[] = [
  {
    path: "all_eew",
    sources: [...EEW_SOURCES],
    queries: ["query_jmaeew", "query_sceew", "query_cenceew", "query_fjeew", "query_cqeew"],
  },
  { path: "jma_eqlist", sources: ["jma_eqlist"], queries: ["query_jmaeqlist"] },
  { path: "cenc_eqlist", sources: ["cenc_eqlist"], queries: ["query_cenceqlist"] },
];

export type LinkState = "connecting" | "live" | "offline";

const links = signal<Record<string, LinkState>>(Object.fromEntries(ROUTES.map((r) => [r.path, "connecting"])));
const lastFrameAt = signal<number | null>(null);
const historyState = signal<"loading" | "ready" | "failed">("loading");

/** One state for the whole feed: live when every socket is, offline when none is. */
export const feedState = computed<LinkState>(() => {
  const states = Object.values(links());
  if (states.every((s) => s === "live")) return "live";
  if (states.some((s) => s === "live" || s === "connecting")) return "connecting";
  return "offline";
});
export const lastUpdate = () => lastFrameAt();
export const historyStatus = () => historyState();

function setLink(path: string, state: LinkState) {
  links.update((current) => (current[path] === state ? current : { ...current, [path]: state }));
}

function handlePayload(sourceId: SourceId, payload: unknown, isBackfill: boolean) {
  const deliveries = ingest(normalizeMessage(sourceId, payload), isBackfill);
  for (const delivery of deliveries) void deliver(delivery);
}

/** Loads each feed's latest snapshot over HTTP. Snapshots set the baseline: they alert nobody. */
export async function loadHistory() {
  historyState.set("loading");
  const sources: SourceId[] = ["jma_eqlist", "cenc_eqlist", ...EEW_SOURCES];
  const results = await Promise.allSettled(
    sources.map(async (source) => {
      const response = await fetch(`${WOLFX_HTTP}/${source}.json`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      handlePayload(source, await response.json(), true);
    }),
  );
  historyState.set(results.some((r) => r.status === "fulfilled") ? "ready" : "failed");
}

interface Connection {
  socket: WebSocket | null;
  retryMs: number;
  retryTimer: ReturnType<typeof setTimeout> | null;
  pingTimer: ReturnType<typeof setInterval> | null;
  seeded: Set<string>;
}

const connections = new Map<string, Connection>();
let running = false;

function open(route: Route) {
  const connection: Connection = connections.get(route.path) ?? {
    socket: null,
    retryMs: 1000,
    retryTimer: null,
    pingTimer: null,
    seeded: new Set(),
  };
  connections.set(route.path, connection);
  if (!running || connection.socket) return;
  setLink(route.path, "connecting");

  let socket: WebSocket;
  try {
    socket = new WebSocket(`${WOLFX_WS}/${route.path}`);
  } catch {
    scheduleRetry(route, connection);
    return;
  }
  connection.socket = socket;
  // A frame after each (re)connect is a snapshot the socket replays: baseline, not news.
  connection.seeded = new Set();

  socket.addEventListener("open", () => {
    connection.retryMs = 1000;
    setLink(route.path, "live");
    for (const query of route.queries) socket.send(query);
    connection.pingTimer = setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) socket.send("ping");
    }, 20_000);
  });

  socket.addEventListener("message", (event: Event) => {
    const data: unknown = (event as unknown as { data: unknown }).data;
    if (typeof data !== "string") return;
    let payload: unknown;
    try {
      payload = JSON.parse(data);
    } catch {
      return;
    }
    const type = (payload as { type?: unknown } | null)?.type;
    if (type === "heartbeat" || type === "pong") return;
    const sourceId = route.path === "all_eew" ? routeSource(payload) : route.sources[0];
    if (!sourceId) return;
    const isBackfill = !connection.seeded.has(sourceId);
    connection.seeded.add(sourceId);
    lastFrameAt.set(Date.now());
    handlePayload(sourceId, payload, isBackfill);
  });

  const closed = () => {
    if (connection.socket !== socket) return;
    connection.socket = null;
    if (connection.pingTimer) clearInterval(connection.pingTimer);
    connection.pingTimer = null;
    setLink(route.path, "offline");
    scheduleRetry(route, connection);
  };
  socket.addEventListener("close", closed);
  socket.addEventListener("error", () => {
    try {
      socket.close();
    } catch {
      // Already closing.
    }
    closed();
  });
}

function scheduleRetry(route: Route, connection: Connection) {
  if (!running || connection.retryTimer) return;
  const wait = connection.retryMs;
  connection.retryMs = Math.min(connection.retryMs * 2, 30_000);
  connection.retryTimer = setTimeout(() => {
    connection.retryTimer = null;
    open(route);
  }, wait);
}

export function startFeed() {
  running = true;
  for (const route of ROUTES) open(route);
}

export function stopFeed() {
  running = false;
  for (const [path, connection] of connections) {
    if (connection.retryTimer) clearTimeout(connection.retryTimer);
    if (connection.pingTimer) clearInterval(connection.pingTimer);
    connection.retryTimer = null;
    connection.pingTimer = null;
    const socket = connection.socket;
    connection.socket = null;
    connection.retryMs = 1000;
    socket?.close();
    setLink(path, "offline");
  }
}

/** Reconnects at once: after a wake from sleep, a network change, or the user's Retry. */
export function reconnect() {
  stopFeed();
  startFeed();
  void loadHistory();
}

// Sockets do not survive sleep or the background on phones: reopen them when the app is back.
let wasBackground = false;
effect(() => {
  const state = lifecycle();
  if (state === "background") {
    wasBackground = true;
  } else if (wasBackground) {
    wasBackground = false;
    if (running) reconnect();
  }
});

effect(() => {
  if (wakeCount() > 0 && running) reconnect();
});

// Coming back online retries at once instead of waiting out the backoff.
let wasOnline = true;
effect(() => {
  const online = network().online;
  if (online && !wasOnline && running) reconnect();
  wasOnline = online;
});
