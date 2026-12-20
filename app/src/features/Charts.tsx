// The two drawn views: the epicenter radar around the user's city, and the seismic trace.
import { Canvas, token, type CanvasRenderingContext2D } from "nsh";
import { severity, type QuakeEvent, type Severity } from "../core/feed";
import { haversineKm, type City } from "../core/geo";

const SEVERITY_TOKEN = {
  minor: "mag-minor",
  moderate: "mag-moderate",
  strong: "mag-strong",
  severe: "mag-severe",
  cancelled: "status-muted",
} as const satisfies Record<Severity, string>;

/** A theme color by token name, reactive to light and dark. */
export function color(name: string): string {
  return (token as unknown as (key: string) => string)(name);
}

/** Exact azimuth from the city, for the azimuthal-equidistant plot. */
function azimuth(city: City, latitude: number, longitude: number): number {
  const rad = Math.PI / 180;
  const y = Math.sin((longitude - city.longitude) * rad) * Math.cos(latitude * rad);
  const x =
    Math.cos(city.latitude * rad) * Math.sin(latitude * rad) -
    Math.sin(city.latitude * rad) * Math.cos(latitude * rad) * Math.cos((longitude - city.longitude) * rad);
  return Math.atan2(y, x);
}

export const RADAR_CENTER: City = { id: "center", en: "", ja: "", zh: "", latitude: 33, longitude: 125 };

/**
 * Epicenters around the city on an azimuthal-equidistant plot: true distance and
 * direction from the center, rings every third of the view, the alert radius dashed.
 */
export function RadarPlot(props: {
  city: City | undefined;
  radiusKm: number;
  events: QuakeEvent[];
  activeIds: string[];
  accessibilityLabel: string;
  class?: string;
}) {
  const draw = (cx: CanvasRenderingContext2D, size: { width: number; height: number }) => {
    const center = props.city ?? RADAR_CENTER;
    const viewKm = props.city ? Math.max(600, props.radiusKm * 1.6) : 2600;
    const r = Math.min(size.width, size.height) / 2 - 12;
    const ox = size.width / 2;
    const oy = size.height / 2;
    const scale = r / viewKm;

    // Rings and labels.
    cx.lineWidth = 1;
    cx.strokeStyle = color("grid");
    cx.fillStyle = color("muted-foreground");
    cx.font = "500 10px system-ui";
    cx.textAlign = "left";
    cx.textBaseline = "bottom";
    for (let i = 1; i <= 3; i++) {
      const ringKm = (viewKm / 3) * i;
      cx.beginPath();
      cx.arc(ox, oy, ringKm * scale, 0, Math.PI * 2);
      cx.stroke();
      cx.fillText(`${Math.round(ringKm)} km`, ox + 4, oy - ringKm * scale - 2);
    }
    cx.beginPath();
    cx.moveTo(ox - r, oy);
    cx.lineTo(ox + r, oy);
    cx.moveTo(ox, oy - r);
    cx.lineTo(ox, oy + r);
    cx.stroke();
    cx.textAlign = "center";
    cx.textBaseline = "top";
    cx.fillText("N", ox, oy - r - 10);

    // The alert radius.
    if (props.city) {
      cx.save();
      cx.setLineDash([6, 5]);
      cx.lineWidth = 1.5;
      cx.strokeStyle = color("primary");
      cx.beginPath();
      cx.arc(ox, oy, props.radiusKm * scale, 0, Math.PI * 2);
      cx.stroke();
      cx.restore();
    }

    // Epicenters, oldest first so the newest sit on top.
    const plotted = props.events
      .filter((event) => event.latitude !== null && event.longitude !== null)
      .slice(0, 120)
      .reverse();
    for (const event of plotted) {
      const d = haversineKm(center.latitude, center.longitude, event.latitude!, event.longitude!);
      if (d > viewKm) continue;
      const a = azimuth(center, event.latitude!, event.longitude!);
      const x = ox + Math.sin(a) * d * scale;
      const y = oy - Math.cos(a) * d * scale;
      const m = Math.max(1, event.magnitude ?? 3);
      const dot = 2 + m * 1.4;
      const fill = color(SEVERITY_TOKEN[severity(event)]);
      cx.globalAlpha = 0.25;
      cx.fillStyle = fill;
      cx.beginPath();
      cx.arc(x, y, dot * 1.9, 0, Math.PI * 2);
      cx.fill();
      cx.globalAlpha = 1;
      cx.beginPath();
      cx.arc(x, y, dot, 0, Math.PI * 2);
      cx.fill();
      if (props.activeIds.includes(event.id)) {
        cx.lineWidth = 2;
        cx.strokeStyle = color("status-alert");
        cx.beginPath();
        cx.arc(x, y, dot * 3, 0, Math.PI * 2);
        cx.stroke();
      }
    }

    // The city.
    cx.fillStyle = color("foreground");
    cx.beginPath();
    cx.arc(ox, oy, 4, 0, Math.PI * 2);
    cx.fill();
    cx.lineWidth = 2;
    cx.strokeStyle = color("card");
    cx.stroke();
  };
  return (
    <Canvas
      draw={draw}
      accessibilityLabel={props.accessibilityLabel}
      class={`aspect-square w-full ${props.class ?? ""}`}
    />
  );
}

/**
 * The last 48 hours as a seismograph: a calm baseline with one spike per event,
 * its height the magnitude and its color the band.
 */
export function SeismicTrace(props: { events: QuakeEvent[]; now: number; tone: string; accessibilityLabel: string }) {
  const draw = (cx: CanvasRenderingContext2D, size: { width: number; height: number }) => {
    const span = 48 * 3600 * 1000;
    const start = props.now - span;
    const mid = size.height * 0.62;
    const x = (time: number) => ((time - start) / span) * size.width;

    cx.lineWidth = 1;
    cx.strokeStyle = color("grid");
    for (let h = 0; h <= 48; h += 12) {
      cx.beginPath();
      cx.moveTo(x(start + h * 3600 * 1000), 4);
      cx.lineTo(x(start + h * 3600 * 1000), size.height - 4);
      cx.stroke();
    }

    const spikes = props.events
      .map((event) => ({ event, time: Date.parse(event.originTimeUtc ?? "") }))
      .filter(({ time }) => Number.isFinite(time) && time >= start && time <= props.now)
      .sort((a, b) => a.time - b.time);

    // The baseline, with a gentle wobble so it reads as a live trace.
    cx.strokeStyle = props.tone;
    cx.lineWidth = 1.5;
    cx.lineJoin = "round";
    cx.beginPath();
    cx.moveTo(0, mid);
    const steps = Math.max(24, Math.floor(size.width / 3));
    for (let i = 1; i <= steps; i++) {
      const px = (i / steps) * size.width;
      cx.lineTo(px, mid + Math.sin(i * 1.7) * 1.2);
    }
    cx.stroke();

    for (const { event, time } of spikes) {
      const px = x(time);
      const height = Math.min(mid - 4, (Math.max(1, event.magnitude ?? 2) / 8) * (mid - 4) * 1.15);
      cx.strokeStyle = color(SEVERITY_TOKEN[severity(event)]);
      cx.lineWidth = 2;
      cx.beginPath();
      cx.moveTo(px - 3, mid);
      cx.lineTo(px - 1.5, mid - height);
      cx.lineTo(px, mid + height * 0.55);
      cx.lineTo(px + 1.5, mid - height * 0.3);
      cx.lineTo(px + 3, mid);
      cx.stroke();
    }
  };
  return <Canvas draw={draw} accessibilityLabel={props.accessibilityLabel} class="h-16 w-full" />;
}

