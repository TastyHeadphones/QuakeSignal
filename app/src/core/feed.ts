// Wolfx feed normalization and the monotonic revision rules every platform shares.
// Pure functions only: no signals, no I/O, so `feed.test.tsx` covers them headless.

export const EEW_SOURCES = ["jma_eew", "sc_eew", "cenc_eew", "fj_eew", "cq_eew"] as const;
export const REPORT_SOURCES = ["jma_eqlist", "cenc_eqlist"] as const;
export const SOURCE_IDS = [...EEW_SOURCES, ...REPORT_SOURCES] as const;

export type SourceId = (typeof SOURCE_IDS)[number];
export type EventKind = "eew" | "report";

/** One normalized revision of an earthquake, from any Wolfx feed. */
export interface QuakeEvent {
  /** `<source>:<upstream event id>` — stable across revisions. */
  id: string;
  sourceId: SourceId;
  eventId: string;
  serial: number;
  kind: EventKind;
  originTimeUtc: string | null;
  reportTimeUtc: string | null;
  hypocenter: string;
  latitude: number | null;
  longitude: number | null;
  magnitude: number | null;
  depth: number | null;
  maxIntensity: string | null;
  isWarn: boolean;
  isFinal: boolean;
  isCancel: boolean;
  isTraining: boolean;
  tsunami: string | null;
  /** Earlier serials of this event, newest last, for the revision timeline. */
  revisions: Revision[];
}

export interface Revision {
  serial: number;
  reportTimeUtc: string | null;
  magnitude: number | null;
  status: ReportStatus;
}

export type ReportStatus = "preliminary" | "final" | "cancelled" | "training";
export type Severity = "minor" | "moderate" | "strong" | "severe" | "cancelled";
export type NotifyReason = "new" | "updated" | "final" | "cancelled" | "training" | "report";

/** A warning older than this is history, not an emergency. */
export const ACTIVE_WARNING_MAX_AGE_MS = 10 * 60 * 1000;

export function isSourceId(value: unknown): value is SourceId {
  return typeof value === "string" && (SOURCE_IDS as readonly string[]).includes(value);
}

/** Wolfx sends local wall-clock times: JMA in JST (+9), Chinese bureaus in CST (+8). */
export function parseLocalDateTime(raw: unknown, offsetHours: number): string | null {
  if (typeof raw !== "string" || !raw) return null;
  const match = /(\d{4})[/-](\d{2})[/-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(raw);
  if (!match) return null;
  const [, year, month, day, hour, minute, second = "0"] = match;
  const utc = Date.UTC(+year, +month - 1, +day, +hour, +minute, +second) - offsetHours * 3_600_000;
  return new Date(utc).toISOString();
}

export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = typeof value === "string" ? Number(value.replace(/[^\d.+-]/g, "")) : Number(value);
  return Number.isFinite(number) ? number : null;
}

type Payload = Record<string, unknown>;

function text(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function eewEvent(sourceId: SourceId, message: Payload): QuakeEvent {
  const offset = sourceId === "jma_eew" ? 9 : 8;
  const eventId = String(message.EventID ?? message.ID ?? "");
  const event: QuakeEvent = {
    id: `${sourceId}:${eventId}`,
    sourceId,
    eventId,
    serial: Number(message.Serial ?? message.ReportNum ?? 1) || 1,
    kind: "eew",
    originTimeUtc: parseLocalDateTime(message.OriginTime, offset),
    reportTimeUtc: parseLocalDateTime(message.AnnouncedTime ?? message.ReportTime, offset),
    hypocenter: text(message.Hypocenter ?? message.HypoCenter, "Unknown"),
    latitude: toNumber(message.Latitude),
    longitude: toNumber(message.Longitude),
    // Wolfx spells JMA's field "Magunitude"; the Chinese feeds use "Magnitude".
    magnitude: toNumber(message.Magunitude ?? message.Magnitude),
    depth: toNumber(message.Depth),
    maxIntensity: message.MaxIntensity == null ? null : String(message.MaxIntensity),
    isWarn: sourceId === "jma_eew" ? Boolean(message.isWarn) : true,
    isFinal: Boolean(message.isFinal),
    isCancel: Boolean(message.isCancel),
    isTraining: Boolean(message.isTraining),
    tsunami: null,
    revisions: [],
  };
  return event;
}

function reportEvent(sourceId: SourceId, entry: Payload): QuakeEvent {
  const isJma = sourceId === "jma_eqlist";
  const offset = isJma ? 9 : 8;
  const eventId = String(entry.EventID ?? "");
  const rawTime = isJma ? entry.time_full || entry.time : entry.ReportTime || entry.time;
  return {
    id: `${sourceId}:${eventId}`,
    sourceId,
    eventId,
    serial: sourceId === "cenc_eqlist" && entry.type === "reviewed" ? 2 : 1,
    kind: "report",
    originTimeUtc: parseLocalDateTime(entry.time_full || entry.time, offset),
    reportTimeUtc: parseLocalDateTime(rawTime, offset),
    hypocenter: text(entry.placeName || entry.location, "Unknown"),
    latitude: toNumber(entry.latitude),
    longitude: toNumber(entry.longitude),
    magnitude: toNumber(entry.magnitude),
    depth: toNumber(entry.depth),
    maxIntensity: (entry.shindo || entry.intensity || null) as string | null,
    isWarn: false,
    isFinal: isJma || entry.type === "reviewed",
    isCancel: false,
    isTraining: false,
    tsunami: typeof entry.info === "string" && entry.info ? entry.info : null,
    revisions: [],
  };
}

/** Turns one Wolfx payload (HTTP body or WebSocket frame) into events. */
export function normalizeMessage(sourceId: SourceId, payload: unknown): QuakeEvent[] {
  if (!payload || typeof payload !== "object") return [];
  const body = payload as Payload;
  if (sourceId.endsWith("_eqlist")) {
    return Object.entries(body)
      .filter(([key, value]) => /^No\d+$/.test(key) && value !== null && typeof value === "object")
      .sort(([a], [b]) => Number(a.slice(2)) - Number(b.slice(2)))
      .map(([, entry]) => reportEvent(sourceId, entry as Payload))
      .filter((event) => event.eventId);
  }
  if (!body.EventID) return [];
  return [eewEvent(sourceId, body)];
}

/** The combined `all_eew` socket tags each frame with its source in `type`. */
export function routeSource(payload: unknown): SourceId | null {
  const type = (payload as Payload | null)?.type;
  return isSourceId(type) ? type : null;
}

export function reportStatus(event: Pick<QuakeEvent, "isTraining" | "isCancel" | "isFinal">): ReportStatus {
  if (event.isTraining) return "training";
  if (event.isCancel) return "cancelled";
  if (event.isFinal) return "final";
  return "preliminary";
}

export function severity(event: Pick<QuakeEvent, "magnitude" | "isCancel">): Severity {
  if (event.isCancel) return "cancelled";
  const m = event.magnitude;
  if (m === null) return "minor";
  if (m < 4) return "minor";
  if (m < 5) return "moderate";
  if (m < 6) return "strong";
  return "severe";
}

export function eventTime(event: Pick<QuakeEvent, "reportTimeUtc" | "originTimeUtc">): number {
  const parsed = Date.parse(event.reportTimeUtc || event.originTimeUtc || "");
  return Number.isFinite(parsed) ? parsed : 0;
}

export function isActiveWarning(event: QuakeEvent | undefined | null, nowMs = Date.now()): boolean {
  if (!event || event.kind !== "eew" || !event.isWarn || event.isFinal || event.isCancel || event.isTraining) {
    return false;
  }
  const timestamp = eventTime(event);
  if (!timestamp) return false;
  const age = nowMs - timestamp;
  return age >= -60_000 && age <= ACTIVE_WARNING_MAX_AGE_MS;
}

function revisionOf(event: QuakeEvent): Revision {
  return {
    serial: event.serial,
    reportTimeUtc: event.reportTimeUtc,
    magnitude: event.magnitude,
    status: reportStatus(event),
  };
}

/**
 * Reconciles one event without letting an out-of-order revision or terminal
 * status move backwards: a lower serial is ignored, and once final or
 * cancelled an event stays so, even if a reconnect replays an older snapshot.
 */
export function mergeRevision(previous: QuakeEvent | undefined, incoming: QuakeEvent): QuakeEvent {
  if (!previous) return { ...incoming, revisions: [revisionOf(incoming)] };
  if (incoming.serial < previous.serial) return previous;

  const merged: QuakeEvent = {
    ...incoming,
    serial: Math.max(previous.serial, incoming.serial),
    isWarn: incoming.serial === previous.serial ? previous.isWarn || incoming.isWarn : incoming.isWarn,
    isFinal: previous.isFinal || incoming.isFinal,
    isCancel: previous.isCancel || incoming.isCancel,
    revisions: previous.revisions,
  };
  const last = previous.revisions[previous.revisions.length - 1];
  const next = revisionOf(merged);
  const changed =
    !last || last.serial !== next.serial || last.status !== next.status || last.magnitude !== next.magnitude;
  merged.revisions = changed ? [...previous.revisions, next].slice(-12) : previous.revisions;
  return merged;
}

/** Merges incoming events into the list, newest first, capped at `limit`. */
export function mergeEvents(existing: QuakeEvent[], incoming: QuakeEvent[], limit = 300): QuakeEvent[] {
  const byId = new Map(existing.map((event) => [event.id, event]));
  for (const event of incoming) byId.set(event.id, mergeRevision(byId.get(event.id), event));
  return [...byId.values()].sort((a, b) => eventTime(b) - eventTime(a)).slice(0, limit);
}

/**
 * Why a merged revision deserves the user's attention, or null when it does not.
 * Terminal states are monotonic: nothing reopens a cancelled or final warning.
 */
export function notifyReason(event: QuakeEvent, previous: QuakeEvent | undefined, nowMs = Date.now()): NotifyReason | null {
  if (previous?.isCancel) return null;
  if (event.isTraining) return previous ? null : "training";
  if (event.kind === "report") return previous ? null : "report";
  const previousWarned = Boolean(previous && previous.kind === "eew" && previous.isWarn && !previous.isTraining);
  if (event.isCancel) return previousWarned && !previous!.isCancel ? "cancelled" : null;
  if (event.isFinal) return previousWarned && !previous!.isFinal ? "final" : null;
  if (previous?.isFinal) return null;
  if (!isActiveWarning(event, nowMs)) return null;
  if (!previous || !isActiveWarning(previous, nowMs)) return "new";
  return event.serial > previous.serial ? "updated" : null;
}
