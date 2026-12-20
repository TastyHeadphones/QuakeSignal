# QuakeSignal design

One calm, legible surface that turns into an unmistakable alarm when it has to.
The same TSX renders as native views on iOS, Android, macOS, Windows, Linux and
the web, so the design is written once in tokens and adapts by idiom, not by
platform-specific forks.

## Principles

1. **Distance first.** Every quake is framed by how far it is from the user's
   city and whether it is inside their alert radius. The magnitude tile and
   the distance are the two things a glance must catch.
2. **Status before data.** The Now screen leads with one sentence of state
   (normal, caution, alert, training) in the status colour, then the details.
3. **Calm until it is not.** Neutral paper backgrounds and one blue accent in
   normal use; red is reserved for active warnings and the takeover.
4. **Honest.** Every warning surface carries the disclaimer that this is not an
   official service and arrival times are estimates.
5. **Works offline.** The guide, kit checklist and family contact never need
   the network.

## Tokens

All colours live in [`theme.json`](theme.json) as shadcn roles plus app roles,
each with a light and a dark value. Components use token classes only
(`bg-card`, `text-status-alert`, `tint-mag-strong`), never hex.

| Role | Use |
|---|---|
| `background`, `card`, `sidebar`, `wash`, `grid` | Paper, raised cards, the desktop sidebar, hover/press wash, chart grid lines |
| `primary` | The one accent: selected tab, primary buttons, the user's city on the radar |
| `status-normal` / `caution` / `alert` / `training` / `muted` | Home status, feed state dot, badges |
| `mag-minor` / `moderate` / `strong` / `severe` | Magnitude tiles and epicenter dots: below M4, M4–5, M5–6, M6+ |
| `takeover`, `takeover-training`, `takeover-foreground` | The full-screen emergency surface (real, drill) |

Radii: `radius-control` 10 for controls, `radius` 12 for rows, `radius-card` 20
for cards. Type uses the platform's system font; numbers that update (magnitude,
countdown) use tabular figures.

## Layout by idiom

| Idiom | Navigation | Content width |
|---|---|---|
| Phone (iOS, Android) | Native tab bar (`nsh/mobile` `TabBar`, SF Symbols on iOS) | Full width, safe-area insets |
| Phone-sized browser | Bottom tab row drawn by the app | Full width |
| Desktop and wide web | Sidebar with brand, sections and the live feed state | Centered, `max-w-3xl` |

Desktop builds add a tray icon whose tooltip carries the current status, and a
menu to open the window or jump to Reports.

## Screens

| Screen | Content | Motion |
|---|---|---|
| **Now** | Status hero (city badge, title, body, 48-hour seismic trace), active warning card, latest report with stat tiles, feed status, recent nearby list, disclaimer | Trace redraws as events arrive |
| **Reports** | Filters (kind, magnitude floor, area) and a virtualized list with pull-to-refresh | Native list insert/remove; refresh spinner |
| **Radar** | Azimuthal-equidistant plot centred on the city: distance rings, north line, dashed alert radius, epicenters coloured by magnitude, red rings on active warnings; legend; list of quakes inside the radius | Canvas redraw on change |
| **Guide** | Drop-cover-hold-on card, four situation topics, after-shaking steps, kit checklist with progress, family check-in | Native page push |
| **Settings** | City and radius, alert rules (notifications, minimum magnitude, alarm, drills, test alarm), sources, appearance and language, about, clear history | Switch and slider native motion |
| **Event detail** | Header card, facts, single-event radar, revision timeline | Native page push |
| **Emergency takeover** | Full-screen alert dialog: title, the action to take, magnitude/intensity/distance, S-wave countdown, disclaimer, Dismiss and Details | Appears over everything; countdown ticks every second; alarm plays |

## Accessibility

- The status hero, magnitude tiles and charts carry accessibility labels that
  read the same facts the visuals show.
- Colour is never the only signal: every status has a title and a badge, every
  magnitude its number.
- The takeover uses the `alertdialog` role so screen readers announce it.
- Hit targets are at least 44 points; text follows the system's font scale.
