# QuakeSignal app

The QuakeSignal client: one [nsh](https://nsh.dev) TSX app that renders native
views on iOS, Android, macOS, Windows, Linux and the web.

```
app/
├── App.tsx            entry: desktop window and tray, starts the feeds
├── App.test.tsx       headless flow tests against stubbed feeds
├── nsh.json           app id, version, icon, theme, window defaults
├── theme.json         design tokens (light and dark)
├── locales/           en, ja, zh translations
├── assets/            app icon
└── src/
    ├── core/          pure logic: feed normalization, revisions, geo, alarm WAV (+ unit tests)
    ├── store/         signals: settings, event history, live feed, alerts, guide
    ├── ui/            the app's own component layer over nsh/base
    ├── features/      event rows, radar and seismic-trace canvases
    ├── pages/         Now, Reports, Radar, Guide, Settings, detail, takeover, about
    ├── Shell.tsx      tab bar / sidebar / bottom tabs per idiom, navigation stack
    ├── nav.ts         sections and routes
    └── i18n.ts        translation and formatting helpers
```

See [DESIGN.md](DESIGN.md) for the design system.

## Commands

Per this repository's rules, builds, type checks, tests and packaging run in
GitHub Actions ([`.github/workflows/app.yml`](../.github/workflows/app.yml)),
not on a workstation. The workflow runs, from `app/`:

```bash
nsh check
```

```bash
nsh test --junit test-results.xml
```

```bash
nsh package App.tsx --target web
```

and packages `ios-simulator`, `android`, `macos`, `windows` and `linux` on
GitHub-hosted runners, uploading each as a workflow artifact. The packages are
unsigned.

## Data flow

1. At launch the app loads each Wolfx HTTP snapshot (`jma_eew`, `sc_eew`,
   `cenc_eew`, `fj_eew`, `cq_eew`, `jma_eqlist`, `cenc_eqlist`) as a silent
   baseline.
2. It opens the Wolfx WebSockets (`all_eew`, `jma_eqlist`, `cenc_eqlist`) with
   exponential backoff and a 20-second ping, and reconnects when the app comes
   back to the foreground, the machine wakes or the network returns.
3. Each frame is normalized, merged by event with monotonic revisions, saved
   (300 events at most) and checked against the user's alert rules.
4. A matching warning shows a local notification, plays the synthesized alarm
   while the app is in front, and opens the full-screen takeover.
