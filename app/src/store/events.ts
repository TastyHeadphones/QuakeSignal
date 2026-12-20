// The earthquake history: one private signal, merged monotonically, kept on the device.
import { computed, effect, signal, Storage } from "nsh";
import {
  eventTime,
  isActiveWarning,
  mergeEvents,
  mergeRevision,
  notifyReason,
  type NotifyReason,
  type QuakeEvent,
} from "../core/feed";
import { distanceKm, shouldAlert } from "../core/geo";
import { selectedCity, settings } from "./settings";

const STORAGE_KEY = "events";
const HISTORY_LIMIT = 300;
const events = signal<QuakeEvent[]>([]);
const loaded = signal(false);
/** A clock that ticks every 15 s, so "active" and "minutes ago" stay true while nothing arrives. */
const now = signal(Date.now());
setInterval(() => now.set(Date.now()), 15_000);

export const allEvents = () => events();
export const eventById = (id: string) => events().find((event) => event.id === id);
export const currentTime = () => now();

/** Active warnings, nearest first when a city is set. */
export const activeWarnings = computed(() => {
  const city = selectedCity();
  return events()
    .filter((event) => isActiveWarning(event, now()))
    .sort((a, b) => (distanceKm(a, city) ?? Infinity) - (distanceKm(b, city) ?? Infinity));
});

/** Events the user's alert settings let through, within the radius when a city is set. */
export const nearbyEvents = computed(() => {
  const city = selectedCity();
  const prefs = settings();
  return events().filter((event) => {
    if (!prefs.sources.includes(event.sourceId)) return false;
    if (!city) return true;
    const distance = distanceKm(event, city);
    return distance !== null && distance <= prefs.radiusKm;
  });
});

export type HomeStatus = "normal" | "caution" | "alert" | "training";

/** The single answer the Home screen leads with. */
export const homeStatus = computed<HomeStatus>(() => {
  const prefs = settings();
  const warnings = activeWarnings().filter((event) => (event.magnitude ?? 0) >= prefs.minMagnitude);
  const city = selectedCity();
  const nearbyWarning = warnings.find((event) => {
    if (!city) return true;
    const distance = distanceKm(event, city);
    return distance !== null && distance <= prefs.radiusKm;
  });
  if (nearbyWarning) return "alert";
  const dayAgo = now() - 24 * 3600 * 1000;
  const recent = nearbyEvents().some(
    (event) => Date.parse(event.originTimeUtc ?? "") >= dayAgo && (event.magnitude ?? 0) >= prefs.minMagnitude,
  );
  return recent || warnings.length ? "caution" : "normal";
});

export interface Delivery {
  event: QuakeEvent;
  reason: NotifyReason;
}

/**
 * Merges events from a feed. Backfilled snapshots (history at start or after a
 * reconnect) set the baseline and alert nobody; live frames return what alerts.
 */
export function ingest(incoming: QuakeEvent[], isBackfill: boolean): Delivery[] {
  if (!incoming.length) return [];
  const current = events();
  const byId = new Map(current.map((event) => [event.id, event]));
  const deliveries: Delivery[] = [];
  const prefs = settings();
  const city = selectedCity();
  for (const event of incoming) {
    const previous = byId.get(event.id);
    const merged = mergeRevision(previous, event);
    byId.set(event.id, merged);
    const reason = notifyReason(merged, previous);
    if (!isBackfill && reason && shouldAlert(merged, reason, prefs, city)) deliveries.push({ event: merged, reason });
  }
  events.set([...byId.values()].sort((a, b) => eventTime(b) - eventTime(a)).slice(0, HISTORY_LIMIT));
  return deliveries;
}

function parse(raw: string | null): QuakeEvent[] {
  if (!raw) return [];
  try {
    const saved = JSON.parse(raw);
    return Array.isArray(saved) ? saved.filter((e) => e && typeof e.id === "string" && Array.isArray(e.revisions)) : [];
  } catch {
    return [];
  }
}

Storage.getItem(STORAGE_KEY).then((raw) => {
  // Anything that arrived while storage was read is newer: merge it over the saved list.
  events.update((arrived) => mergeEvents(parse(raw), arrived));
  loaded.set(true);
});

// Writes at most once a second while frames stream in.
effect(() => {
  const list = events();
  if (!loaded()) return;
  const timer = setTimeout(() => void Storage.setItem(STORAGE_KEY, JSON.stringify(list)), 1000);
  return () => clearTimeout(timer);
});

/** For the Settings screen: forget the saved history. */
export function clearHistory() {
  events.set([]);
}
