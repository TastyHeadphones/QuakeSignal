// Delivering an alert: the system notification, the alarm, and the emergency screen.
import { lifecycle, Notifications, signal, Sound } from "nsh";
import { alarmWav } from "../core/alarm";
import type { QuakeEvent } from "../core/feed";
import { isEmergency } from "../core/geo";
import { tr } from "../i18n";
import type { Delivery } from "./events";
import { settings } from "./settings";

/** The warning shown full screen, by event id, until the user dismisses it. */
const emergencyId = signal<string | null>(null);
export const emergency = () => emergencyId();
export function dismissEmergency() {
  emergencyId.set(null);
  alarm?.stop();
}

/** The event a pressed notification asked to show; the shell opens it and clears it. */
const pressedId = signal<string | null>(null);
export const pressedNotification = () => pressedId();
export function consumePressedNotification() {
  pressedId.set(null);
}

Notifications.on("press", ({ id }: { id: string }) => {
  if (id) pressedId.set(id);
});

let alarm: Sound | null = null;
let alarmLoading: Promise<Sound | null> | null = null;

function loadAlarm(): Promise<Sound | null> {
  alarmLoading ??= Sound.available()
    .then((available) => (available ? Sound.load(alarmWav()) : null))
    .then((sound) => (alarm = sound))
    .catch(() => null);
  return alarmLoading;
}

/** Plays the alarm once (the in-app sound; the system notification has its own). */
export async function playAlarm() {
  const sound = await loadAlarm();
  sound?.play({ volume: 1 });
}

export async function notificationPermission() {
  return Notifications.permission();
}

export async function requestNotifications() {
  return Notifications.requestPermission();
}

function title(event: QuakeEvent, reason: Delivery["reason"]) {
  switch (reason) {
    case "cancelled":
      return tr("notify.cancelled");
    case "final":
      return tr("notify.final");
    case "training":
      return tr("notify.training");
    case "updated":
      return tr("notify.updated");
    default:
      return event.kind === "eew" ? tr("notify.warning") : tr("notify.report");
  }
}

function body(event: QuakeEvent) {
  const magnitude = event.magnitude === null ? "M?" : `M${event.magnitude.toFixed(1)}`;
  const intensity = event.maxIntensity ? ` · ${tr("detail.intensity")} ${event.maxIntensity}` : "";
  return `${event.hypocenter} · ${magnitude}${intensity}`;
}

/** Shows what the policy let through. Each step fails alone: the history is already saved. */
export async function deliver(delivery: Delivery) {
  const { event, reason } = delivery;
  const prefs = settings();
  const takeover = isEmergency(event, reason);
  if (takeover) emergencyId.set(event.id);
  if (reason === "cancelled" && emergencyId() === event.id) alarm?.stop();

  try {
    if ((await Notifications.permission()) === "granted") {
      await Notifications.show({
        id: event.id,
        title: title(event, reason),
        body: body(event),
        silent: !takeover,
      });
    }
  } catch {
    // A notification failure must not stop the alarm or the next frame.
  }

  try {
    if (takeover && prefs.alarm && lifecycle() !== "background") await playAlarm();
  } catch {
    // Muted or unavailable audio is silence, not an error.
  }
}
