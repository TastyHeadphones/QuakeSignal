<div align="right">

[简体中文](README.zh-CN.md) · [日本語](README.ja.md)

</div>

<div align="center">

<img src="app/assets/icon.png" width="112" alt="QuakeSignal app icon" />

# QuakeSignal

### Earthquake warnings, nearby reports and preparedness, written once and run natively everywhere.

[![App CI](https://github.com/TastyHeadphones/QuakeSignal/actions/workflows/app.yml/badge.svg?branch=main)](https://github.com/TastyHeadphones/QuakeSignal/actions/workflows/app.yml)
[![Built with nsh](https://img.shields.io/badge/built_with-nsh.dev-0E63C4)](https://nsh.dev)
[![Platforms](https://img.shields.io/badge/iOS_·_Android_·_macOS_·_Windows_·_Linux_·_Web-native-141820)](#platforms)
[![Cloudflare Workers](https://img.shields.io/badge/relay-Cloudflare_Workers-F38020?logo=cloudflare&logoColor=white)](backend/cloudflare/)
[![Languages](https://img.shields.io/badge/languages-English_·_日本語_·_简体中文-0A3D73)](#localization)
[![MIT License](https://img.shields.io/badge/license-MIT-30B14F)](LICENSE)
[![Privacy](https://img.shields.io/badge/privacy-policy-0A3D73)](docs/PRIVACY.md)

</div>

QuakeSignal follows public earthquake feeds from Japan and China and frames
every event by how far it is from your city. It is a single
[nsh](https://nsh.dev) TSX app: one codebase that renders real native views on
iPhone and iPad, Android, macOS, Windows, Linux and the web.

> [!IMPORTANT]
> QuakeSignal is an independent, non-official app. It relays JMA and Chinese
> earthquake information through Wolfx, and that information may be delayed,
> incomplete, revised or wrong. Always follow official announcements and local
> emergency instructions.

## What it does

| | Capability | Details |
|---|---|---|
| 📡 | Live feeds | Wolfx WebSockets for JMA, CENC, Sichuan, Fujian and Chongqing early warnings plus JMA and CENC reports, with HTTP snapshots as a baseline. |
| 📍 | Distance first | Pick a city; every quake shows distance and direction, and alerts only fire inside your radius and above your magnitude floor. |
| ⚠️ | Clear states | Preliminary, updated, final, cancelled and training messages are told apart by title and badge, never by colour alone. |
| 🚨 | Emergency takeover | A fresh warning near you opens a full-screen alert with the action to take, an S-wave arrival estimate and a synthesized alarm. |
| 🔔 | Local notifications | Matching warnings and reports raise system notifications while the app runs. |
| 🛰️ | Radar | An azimuthal plot centred on your city with distance rings, your alert radius and colour-coded epicenters. |
| 🗂️ | Reports and detail | A filterable, virtualized history with pull-to-refresh, event detail and a revision timeline. |
| 🧰 | Offline guide | Drop-cover-hold-on, four situations, after-shaking steps, an emergency kit checklist and a family check-in contact. |
| 🖥️ | Desktop extras | A sidebar layout and a tray icon that shows the current status on macOS, Windows and Linux. |

## Platforms

| Platform | Minimum | Navigation | Package from CI |
|---|---|---|---|
| iOS / iPadOS | iOS 15 | Native tab bar | iOS simulator `.app` |
| Android | Android 8 (API 26) | Native tab bar | debug-signed `.apk` |
| macOS | macOS 14 | Sidebar + tray | unsigned `.app` |
| Windows | Windows 10 1809 | Sidebar + tray | directory / `.zip` |
| Linux | glibc 2.39, GTK 4.14 | Sidebar + tray | directory + `.tar.gz` |
| Web | modern browsers | Sidebar or bottom tabs | static site |

Each package is uploaded as an artifact of the [App workflow](.github/workflows/app.yml).
Packages are unsigned; store submission is not automated.

## Design

The interface is calm paper and one blue accent until something matters, then
it escalates through status colours to a full-screen red takeover. The design
system (tokens, layout by idiom, screens, accessibility) is in
[`app/DESIGN.md`](app/DESIGN.md), and every colour is a light/dark token in
[`app/theme.json`](app/theme.json).

| Normal | Caution | Alert | Training |
|:---:|:---:|:---:|:---:|
| `#23914A` | `#C97400` | `#D42C20` | `#7A49D1` |
| No warning nearby | Recent nearby activity | Active warning in your radius | Clearly marked drill |

## Architecture

```mermaid
flowchart LR
  W[Wolfx HTTP + WebSocket] --> N[normalize + merge revisions]
  N --> S[(Storage: 300 events)]
  N --> P{alert rules: source, magnitude, radius}
  P --> L[local notification]
  P --> A[alarm + takeover]
  S --> UI[Now · Reports · Radar · Guide · Settings]
```

- **Client (`app/`)**: nsh TSX on QuickJS with a Rust engine and native views
  (UIKit, Android views, AppKit, Win32, GTK, DOM). Pure logic in `src/core`,
  signals in `src/store`, an app-owned component layer in `src/ui`, screens in
  `src/pages`. See [`app/README.md`](app/README.md).
- **Relay (`backend/cloudflare/`, optional, self-hosted)**: a Cloudflare
  Worker that watches JMA feeds and fans out APNs pushes to registered native
  iOS clients. The app does not need it.

### Repository map

| Path | Contents |
|---|---|
| [`app/`](app/) | The nsh client, its tests, translations, theme and design notes |
| [`backend/cloudflare/`](backend/cloudflare/) | Optional self-hosted push relay: Worker, D1 migrations, queues, monitor |
| [`backend/src/`](backend/src/) | Feed normalization and push policy shared by the Worker |
| [`docs/`](docs/) | Features, privacy, Wolfx terms, self-hosting guide |
| [`.github/workflows/`](.github/workflows/) | GitHub-hosted CI: app, backend validation, lint. Nothing deploys. |

## Build and verify

All builds, tests and packages run on GitHub-hosted GitHub Actions runners
(see [`AGENTS.md`](AGENTS.md)). A push or pull request that touches `app/`
runs the **App** workflow:

1. `nsh check`: type-check against the generated nsh declarations.
2. `nsh build --release`: bundle and compile to QuickJS bytecode.
3. `nsh test`: headless unit and flow tests with stubbed feeds.
4. `nsh package App.tsx --target …` for web, Linux, Android, macOS,
   iOS simulator and Windows, then upload each package.

With [nsh installed](https://nsh.dev/docs/installation), you can run the app
from `app/`:

```bash
nsh run App.tsx
```

## Relay and push

The app needs no server: it reads Wolfx directly and alerts while it runs.
The project no longer hosts a push relay, and GitHub Actions only validates
`backend/` (the **Backend** workflow) and never deploys it. If you want
background push for a native iOS client, deploy the relay to your own
Cloudflare account with [`docs/SELF_HOSTING.md`](docs/SELF_HOSTING.md).
Device registration requires Apple App Attest, which the nsh client cannot
provide without a native module, so **the nsh client does not register for
background push**.

## Localization

Every screen is translated into English, Japanese and Simplified Chinese
([`app/locales/`](app/locales/)). The app follows the system language or the
choice in Settings.

## Safety and delivery limits

- QuakeSignal is independent from JMA, CENC, Wolfx and government emergency
  agencies. It is not an official warning or forecast service.
- Alerts depend on the upstream feeds, the network and the app running. A
  closed app receives nothing.
- The S-wave arrival time is a rough estimate from origin time and distance,
  not a local-intensity forecast.

## License

QuakeSignal is available under the [MIT License](LICENSE).
