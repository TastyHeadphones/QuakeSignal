# QuakeSignal feature and architecture guide

QuakeSignal is one [nsh](https://nsh.dev) TSX app in [`app/`](../app/) that
renders native views on iOS, Android, macOS, Windows, Linux and the web, plus
the Cloudflare relay in [`backend/cloudflare/`](../backend/cloudflare/).

## Data sources

| Source | Kind | HTTP snapshot | Live stream |
|---|---|---|---|
| `jma_eew` | JMA early warning | `api.wolfx.jp/jma_eew.json` | `ws-api.wolfx.jp/all_eew` |
| `sc_eew` | Sichuan early warning | `api.wolfx.jp/sc_eew.json` | `ws-api.wolfx.jp/all_eew` |
| `cenc_eew` | CENC early warning | `api.wolfx.jp/cenc_eew.json` | `ws-api.wolfx.jp/all_eew` |
| `fj_eew` | Fujian early warning | `api.wolfx.jp/fj_eew.json` | `ws-api.wolfx.jp/all_eew` |
| `cq_eew` | Chongqing early warning | `api.wolfx.jp/cq_eew.json` | `ws-api.wolfx.jp/all_eew` |
| `jma_eqlist` | JMA reports | `api.wolfx.jp/jma_eqlist.json` | `ws-api.wolfx.jp/jma_eqlist` |
| `cenc_eqlist` | CENC reports | `api.wolfx.jp/cenc_eqlist.json` | `ws-api.wolfx.jp/cenc_eqlist` |

JMA times are read as JST (UTC+9) and Chinese feeds as CST (UTC+8). The terms
of use are summarized in [`WOLFX_API.md`](WOLFX_API.md).

## Feed pipeline (`app/src/core`, `app/src/store`)

1. **Snapshot.** At launch every HTTP endpoint is fetched once. Snapshot
   events set the baseline and never alert.
2. **Stream.** Three WebSockets reconnect with exponential backoff (1 s to
   30 s) and send a ping every 20 seconds; heartbeat and pong frames are
   ignored. The first frame per source after each connect also counts as a
   baseline. The app reconnects when it returns to the foreground, when the
   machine wakes, and when the network comes back.
3. **Normalize.** Each frame becomes a `QuakeEvent` with UTC times, numeric
   coordinates, magnitude, depth and maximum intensity.
4. **Merge.** Revisions of one event merge monotonically: a lower serial never
   replaces a newer one, and final or cancelled reports are terminal. Each
   event keeps its last 12 revisions.
5. **Store.** History keeps the 300 newest events in `Storage`, saved with a
   one-second debounce.
6. **Decide.** `notifyReason` names why an event is news (new, updated, final,
   cancelled, training, report) and `shouldAlert` applies the user's rules:
   notifications on, source enabled, drills allowed, magnitude floor and
   radius around the chosen city.
7. **Deliver.** A matching event shows a system notification. A fresh warning
   (within 10 minutes of origin) or a drill also opens the emergency takeover
   and plays the alarm while the app is in front.

## Screens (`app/src/pages`)

| Screen | What it shows |
|---|---|
| Now | Status hero (normal, caution, alert, training) with a 48-hour seismic trace, active warning, latest report, feed status, recent nearby quakes |
| Reports | Kind, magnitude and area filters over a virtualized list with pull-to-refresh |
| Radar | Azimuthal-equidistant plot around the city: rings, north, dashed alert radius, epicenters by magnitude, active warnings ringed in red |
| Guide | Drop-cover-hold-on, indoor/outdoor/elevator/car steps, after-shaking steps, kit checklist, family check-in |
| Settings | City, radius (50–1500 km), notifications, minimum magnitude, alarm, drills, test alarm, sources, appearance, language, clear history |
| Event detail | Facts, single-event radar, revision timeline |
| Emergency takeover | Full-screen alert dialog with the action to take, metrics, S-wave countdown and disclaimer |
| About | Disclaimer, data sources, privacy and source links |

The S-wave estimate assumes 3.5 km/s from the origin time over the
epicentral distance. It is a rough guide, not a local-intensity forecast.

## Alarm

The alarm is a two-tone E5/A5 pattern (2.25 s, 22.05 kHz mono) that
`app/src/core/alarm.ts` synthesizes as WAV bytes at run time, so no audio file
ships with the app.

## Layout by platform

| Idiom | Navigation |
|---|---|
| iOS, Android | Native tab bar (`nsh/mobile`) |
| Phone-sized browser | Bottom tab row |
| macOS, Windows, Linux, wide web | Sidebar with sections and the live feed state; tray icon on the desktops |

## Relay (`backend/cloudflare`)

The Worker watches the JMA feeds from a Durable Object, stores opted-in APNs
registrations in D1, fans out pushes through Cloudflare Queues and requires
App Attest for device changes. The nsh client does not register with it yet,
because App Attest needs a native module. Operations are documented in
[`CLOUDFLARE_PRODUCTION.md`](CLOUDFLARE_PRODUCTION.md) and
[`RELEASE_SECRETS.md`](RELEASE_SECRETS.md).

## Not included

- Background push for the nsh client (see above).
- Apple Watch, Apple TV and Apple Vision Pro apps. nsh does not target them.
- Device location and a geographic base map. The city picker and radar replace
  them.
- Signed store packages. CI produces unsigned packages only.
