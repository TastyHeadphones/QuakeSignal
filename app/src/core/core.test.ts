// Unit tests of the pure feed, merge, distance and alert rules.
import { describe, expect, test } from "nsh/test";
import { alarmWav } from "./alarm";
import {
  isActiveWarning,
  mergeEvents,
  mergeRevision,
  normalizeMessage,
  notifyReason,
  parseLocalDateTime,
  reportStatus,
  routeSource,
  severity,
  type QuakeEvent,
} from "./feed";
import { bearing, cityById, distanceKm, haversineKm, isEmergency, secondsUntilShaking, shouldAlert } from "./geo";

const NOW = Date.UTC(2026, 11, 20, 3, 0, 0); // 12:00 JST

function jmaFrame(overrides: Record<string, unknown> = {}) {
  return {
    type: "jma_eew",
    EventID: "20261220120000",
    Serial: 1,
    AnnouncedTime: "2026/12/20 11:59:50",
    OriginTime: "2026/12/20 11:59:40",
    Hypocenter: "Off Miyagi",
    Latitude: 38.3,
    Longitude: 142.0,
    Magunitude: 6.1,
    Depth: 40,
    MaxIntensity: "5+",
    isWarn: true,
    isFinal: false,
    isCancel: false,
    isTraining: false,
    ...overrides,
  };
}

function eew(overrides: Record<string, unknown> = {}): QuakeEvent {
  return normalizeMessage("jma_eew", jmaFrame(overrides))[0];
}

const preferences = {
  notifications: true,
  sources: ["jma_eew", "cenc_eew", "jma_eqlist", "cenc_eqlist", "sc_eew", "fj_eew", "cq_eew"] as QuakeEvent["sourceId"][],
  minMagnitude: 4,
  radiusKm: 500,
  includeTraining: false,
};

describe("normalization", () => {
  test("JMA times are JST and the magnitude typo is read", () => {
    const event = eew();
    expect(event.id).toBe("jma_eew:20261220120000");
    expect(event.originTimeUtc).toBe("2026-12-20T02:59:40.000Z");
    expect(event.magnitude).toBe(6.1);
    expect(event.maxIntensity).toBe("5+");
    expect(event.kind).toBe("eew");
  });

  test("Chinese feeds are CST and always warnings", () => {
    const [event] = normalizeMessage("cenc_eew", {
      EventID: "cenc-1",
      ReportNum: 2,
      OriginTime: "2026-12-20 10:00:00",
      HypoCenter: "Sichuan Luding",
      Latitude: "29.59",
      Longitude: "102.08",
      Magnitude: "5.8",
    });
    expect(event.originTimeUtc).toBe("2026-12-20T02:00:00.000Z");
    expect(event.serial).toBe(2);
    expect(event.isWarn).toBe(true);
    expect(event.latitude).toBe(29.59);
  });

  test("earthquake lists keep their numbered order and skip junk", () => {
    const events = normalizeMessage("jma_eqlist", {
      No2: { EventID: "b", time: "2026/12/19 08:00:00", location: "Chiba", magnitude: "4.2", shindo: "3" },
      No1: { EventID: "a", time: "2026/12/20 08:00:00", location: "Ibaraki", magnitude: "5.0", shindo: "4" },
      md5: "ignored",
      No3: { EventID: "" },
    });
    expect(events.map((e) => e.eventId)).toEqual(["a", "b"]);
    expect(events[0].isFinal).toBe(true);
    expect(events[0].kind).toBe("report");
  });

  test("bad payloads give nothing", () => {
    expect(normalizeMessage("jma_eew", null)).toEqual([]);
    expect(normalizeMessage("jma_eew", { type: "heartbeat" })).toEqual([]);
    expect(parseLocalDateTime("not a date", 9)).toBeNull();
    expect(routeSource({ type: "sc_eew" })).toBe("sc_eew");
    expect(routeSource({ type: "pong" })).toBeNull();
  });
});

describe("revisions", () => {
  test("a lower serial never replaces a newer one", () => {
    const second = mergeRevision(undefined, eew({ Serial: 2, Magunitude: 6.4 }));
    const replay = mergeRevision(second, eew({ Serial: 1, Magunitude: 5.9 }));
    expect(replay.serial).toBe(2);
    expect(replay.magnitude).toBe(6.4);
  });

  test("final and cancelled are terminal", () => {
    const cancelled = mergeRevision(mergeRevision(undefined, eew()), eew({ Serial: 2, isCancel: true }));
    const replay = mergeRevision(cancelled, eew({ Serial: 3, isCancel: false }));
    expect(replay.isCancel).toBe(true);
    expect(reportStatus(replay)).toBe("cancelled");
  });

  test("the timeline records each distinct revision", () => {
    let event = mergeRevision(undefined, eew());
    event = mergeRevision(event, eew({ Serial: 2, Magunitude: 6.3 }));
    event = mergeRevision(event, eew({ Serial: 2, Magunitude: 6.3 }));
    event = mergeRevision(event, eew({ Serial: 3, isFinal: true }));
    expect(event.revisions.map((r) => r.serial)).toEqual([1, 2, 3]);
    expect(event.revisions[2].status).toBe("final");
  });

  test("merged lists are newest first and capped", () => {
    const older = { ...eew(), id: "x", reportTimeUtc: "2026-12-19T00:00:00.000Z" };
    const newer = { ...eew(), id: "y", reportTimeUtc: "2026-12-20T00:00:00.000Z" };
    expect(mergeEvents([older], [newer]).map((e) => e.id)).toEqual(["y", "x"]);
    expect(mergeEvents([older], [newer], 1)).toHaveLength(1);
  });
});

describe("alert policy", () => {
  test("a fresh warning is active, an old one is history", () => {
    expect(isActiveWarning(eew(), NOW)).toBe(true);
    expect(isActiveWarning(eew(), NOW + 11 * 60 * 1000)).toBe(false);
    expect(isActiveWarning(eew({ isWarn: false }), NOW)).toBe(false);
  });

  test("new, updated, final and cancelled reasons", () => {
    const first = mergeRevision(undefined, eew());
    expect(notifyReason(first, undefined, NOW)).toBe("new");
    const second = mergeRevision(first, eew({ Serial: 2 }));
    expect(notifyReason(second, first, NOW)).toBe("updated");
    const final = mergeRevision(second, eew({ Serial: 3, isFinal: true }));
    expect(notifyReason(final, second, NOW)).toBe("final");
    const cancelled = mergeRevision(second, eew({ Serial: 3, isCancel: true }));
    expect(notifyReason(cancelled, second, NOW)).toBe("cancelled");
    expect(notifyReason(eew({ Serial: 4 }), cancelled, NOW)).toBeNull();
  });

  test("severity follows the magnitude bands", () => {
    expect(severity({ magnitude: 3.9, isCancel: false })).toBe("minor");
    expect(severity({ magnitude: 4.5, isCancel: false })).toBe("moderate");
    expect(severity({ magnitude: 5.5, isCancel: false })).toBe("strong");
    expect(severity({ magnitude: 7.1, isCancel: false })).toBe("severe");
    expect(severity({ magnitude: 7.1, isCancel: true })).toBe("cancelled");
  });

  test("distance, bearing and the radius filter", () => {
    const sendai = cityById("sendai")!;
    const tokyo = cityById("tokyo")!;
    const event = eew();
    const tokyoOsaka = haversineKm(35.6762, 139.6503, 34.6937, 135.5023);
    expect(tokyoOsaka).toBeGreaterThan(390);
    expect(tokyoOsaka).toBeLessThan(405);
    expect(distanceKm(event, sendai)!).toBeLessThan(150);
    expect(bearing(sendai, event)).toBe("E");
    expect(shouldAlert(event, "new", preferences, sendai)).toBe(true);
    expect(shouldAlert(event, "new", { ...preferences, radiusKm: 100 }, tokyo)).toBe(false);
    expect(shouldAlert(event, "new", { ...preferences, minMagnitude: 6.5 }, sendai)).toBe(false);
    expect(shouldAlert(event, "report", preferences, sendai)).toBe(false);
    expect(shouldAlert(eew({ isTraining: true }), "training", preferences, sendai)).toBe(false);
  });

  test("only fresh warnings and drills take over the screen", () => {
    expect(isEmergency(eew(), "new", NOW)).toBe(true);
    expect(isEmergency(eew(), "final", NOW)).toBe(false);
    expect(isEmergency(eew({ isTraining: true }), "training", NOW)).toBe(true);
  });

  test("shaking estimate counts down from the origin time", () => {
    const sendai = cityById("sendai")!;
    const seconds = secondsUntilShaking(eew(), sendai, NOW)!;
    expect(seconds).toBeGreaterThan(-20);
    expect(seconds).toBeLessThan(40);
    expect(secondsUntilShaking(eew(), undefined, NOW)).toBeNull();
  });
});

test("the alarm is a valid 16-bit mono WAV", () => {
  const wav = alarmWav();
  const header = String.fromCharCode(...wav.slice(0, 4)) + String.fromCharCode(...wav.slice(8, 12));
  expect(header).toBe("RIFFWAVE");
  expect(wav.length).toBe(44 + Math.round(2.25 * 22050) * 2);
});
