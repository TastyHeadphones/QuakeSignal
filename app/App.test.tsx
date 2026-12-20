// Headless flow tests: the app opened against stubbed Wolfx feeds, driven as a user would.
import { describe, expect, open, test } from "nsh/test";

const NOW = Date.UTC(2026, 11, 20, 3, 0, 0); // 2026-12-20 12:00 JST
const HTTP = "https://api.wolfx.jp";

const EMPTY_EEW = { type: "heartbeat" };

const JMA_LIST = {
  No1: {
    EventID: "20261220113000",
    time: "2026/12/20 11:30:00",
    location: "Ibaraki Prefecture southern",
    magnitude: "5.0",
    shindo: "4",
    depth: "50km",
    latitude: "36.1",
    longitude: "139.9",
  },
  No2: {
    EventID: "20261219080000",
    time: "2026/12/19 08:00:00",
    location: "Hokkaido Eastern Offshore",
    magnitude: "4.4",
    shindo: "2",
    depth: "30km",
    latitude: "42.9",
    longitude: "145.6",
  },
};

const ACTIVE_EEW = {
  type: "jma_eew",
  EventID: "20261220115940",
  Serial: 3,
  AnnouncedTime: "2026/12/20 11:59:55",
  OriginTime: "2026/12/20 11:59:40",
  Hypocenter: "Chiba Prefecture northwestern",
  Latitude: 35.7,
  Longitude: 140.1,
  Magunitude: 6.2,
  Depth: 60,
  MaxIntensity: "5+",
  isWarn: true,
  isFinal: false,
  isCancel: false,
  isTraining: false,
};

function feeds(overrides: Record<string, unknown> = {}) {
  const bodies: Record<string, unknown> = {
    jma_eew: EMPTY_EEW,
    sc_eew: EMPTY_EEW,
    cenc_eew: EMPTY_EEW,
    fj_eew: EMPTY_EEW,
    cq_eew: EMPTY_EEW,
    jma_eqlist: JMA_LIST,
    cenc_eqlist: {},
    ...overrides,
  };
  return Object.fromEntries(Object.entries(bodies).map(([name, body]) => [`GET ${HTTP}/${name}.json`, { body }]));
}

const TOKYO = { settings: JSON.stringify({ cityId: "tokyo", onboarded: true }) };

describe("home", () => {
  test("shows the latest nearby report and a caution status", async () => {
    const app = await open("./App.tsx", { network: feeds(), storage: TOKYO, clock: { time: NOW }, platform: "macos" });
    await app.waitFor("text:Ibaraki Prefecture southern");
    expect(app.texts()).toContain("Recent shaking nearby");
  });

  test("an active warning near the city puts the status on alert", async () => {
    const app = await open("./App.tsx", {
      network: feeds({ jma_eew: ACTIVE_EEW }),
      storage: TOKYO,
      clock: { time: NOW },
      platform: "macos",
    });
    await app.waitFor("text:Earthquake warning");
    expect(app.texts()).toContain("Chiba Prefecture northwestern");
  });

  test("feeds that cannot be reached show the failure and a retry", async () => {
    const network = Object.fromEntries(Object.keys(feeds()).map((route) => [route, { error: "offline" }]));
    const app = await open("./App.tsx", { network, storage: TOKYO, clock: { time: NOW }, platform: "macos" });
    await app.waitFor("text:Reports unavailable");
    expect(app.texts()).toContain("Retry");
  });

  test("without a city the hero asks for one", async () => {
    const app = await open("./App.tsx", { network: feeds(), clock: { time: NOW }, platform: "macos" });
    await app.waitFor("text:Choose your city");
  });
});

describe("navigation", () => {
  test("reports list every event and opens its detail", async () => {
    const app = await open("./App.tsx", { network: feeds(), storage: TOKYO, clock: { time: NOW }, platform: "macos" });
    await app.waitFor("text:Ibaraki Prefecture southern");
    await app.press("text:Reports");
    await app.waitFor("text:Hokkaido Eastern Offshore");
    await app.press("text:Hokkaido Eastern Offshore");
    // Section titles are set in capitals, so wait for the first revision row instead.
    await app.waitFor("text:Revision 1");
    expect(app.texts()).toContain("JMA reports");
  });

  test("the guide works without any data", async () => {
    const network = Object.fromEntries(Object.keys(feeds()).map((route) => [route, { error: "offline" }]));
    const app = await open("./App.tsx", { network, clock: { time: NOW }, platform: "macos" });
    await app.press("text:Guide");
    await app.waitFor("text:Drop, cover, hold on");
    await app.press("text:Indoors");
    await app.waitFor("text:Take cover under a sturdy desk or table");
  });

  test("settings persist the chosen language", async () => {
    const app = await open("./App.tsx", { network: feeds(), storage: TOKYO, clock: { time: NOW }, platform: "macos" });
    await app.press("text:Settings");
    await app.waitFor("text:Alert radius");
    await app.press("text:日本語");
    await app.waitUntil(() => JSON.parse(app.storage().settings ?? "{}").language === "ja");
    await app.waitFor("text:警戒範囲");
  });
});

describe("languages", () => {
  test("Chinese users see the app in Chinese", async () => {
    const app = await open("./App.tsx", {
      network: feeds(),
      storage: TOKYO,
      clock: { time: NOW },
      platform: "macos",
      locale: "zh-CN",
    });
    await app.waitFor("text:附近近期有震动");
  });
});
