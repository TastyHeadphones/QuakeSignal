// Translation helpers over nsh/i18n. Keys live in ../locales/{en,ja,zh}.yml.
import { locale } from "nsh";
import { t } from "nsh/i18n";

type Params = Record<string, string | number>;
const translate = t as unknown as (key: string, options?: Params) => string;

/** The text of `key` in the language the app shows; `%{name}` filled from `params`. */
export function tr(key: string, params?: Params): string {
  return translate(key, params);
}

/** The language the app shows, as `en`, `ja` or `zh` (tracked where read). */
export function language(): "en" | "ja" | "zh" {
  const tag = tr("meta.language");
  return tag === "ja" || tag === "zh" ? tag : "en";
}

/** A short local date and time, in the user's locale and time zone. */
export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale(), {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** "Just now", "12 min ago", "3 h ago", or the date. */
export function formatAgo(iso: string | null, nowMs: number): string {
  const time = Date.parse(iso ?? "");
  if (!Number.isFinite(time)) return "—";
  const minutes = Math.max(0, Math.round((nowMs - time) / 60000));
  if (minutes < 1) return tr("time.justNow");
  if (minutes < 60) return tr("time.minutesAgo", { count: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return tr("time.hoursAgo", { count: hours });
  return formatDateTime(iso);
}

export function formatMagnitude(magnitude: number | null): string {
  return magnitude === null ? "M?" : `M${magnitude.toFixed(1)}`;
}

export function formatDistance(km: number | null): string {
  return km === null ? "—" : tr("unit.km", { value: Math.round(km).toLocaleString(locale()) });
}
