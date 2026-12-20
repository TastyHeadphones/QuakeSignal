# QuakeSignal — Privacy Policy

Effective date: 20 December 2026

This policy covers the QuakeSignal app on iOS and iPadOS, Android, macOS,
Windows, Linux and the web, and the QuakeSignal notification relay. QuakeSignal
is a free, MIT-licensed open source project; its complete source code is public
at <https://github.com/TastyHeadphones/QuakeSignal>.

QuakeSignal has no account, advertising SDK, behavioural analytics,
crash-reporting SDK, tracking or data brokers. It never sells personal data.

---

## At a glance

| | |
|---|---|
| Account | None |
| Sent to QuakeSignal-operated servers by the app | Nothing |
| Services the app contacts | Wolfx (`api.wolfx.jp`, `ws-api.wolfx.jp`) for earthquake data |
| Stored on your device | Settings, chosen city, recent earthquake history, kit checklist, optional family contact |

## The app

**What leaves your device.** Only requests to the public Wolfx earthquake
service:

- `https://api.wolfx.jp`: recent earthquake history over HTTPS
- `wss://ws-api.wolfx.jp`: live earthquake feeds over encrypted WebSockets

These requests carry no settings, city, location or identifier of yours; Wolfx
sees ordinary connection metadata such as your IP address under
[its own policies](https://wolfx.jp).

**What stays on your device.** Your settings (sources, radius, magnitude floor,
alarm, appearance, language), your chosen city, up to 300 recent earthquakes,
the emergency kit checklist and an optional family contact name, phone number
and meeting point are kept in the app's local storage. On the web, that is the
browser's storage for the site. None of it is sent anywhere.

**Location.** The app does not read your device location. You choose a city
from a built-in list; distances are computed on the device.

**Notifications.** Notifications are local: the app shows them itself from the
feeds it receives while running. It does not register with Apple, Google or any
push service.

**Links.** Opening the source code, privacy policy or a `tel:` link from the
app hands it to your browser or phone app under their own policies.

## The notification relay

The project no longer deploys a hosted push relay, and the current app never
contacts one. Earlier SwiftUI iPhone and iPad releases registered with the
relay at `https://quakesignal-api.hopeso.workers.dev`. While that relay remains
online, it holds for those earlier registrations the APNs device token, the
alert preferences sent with it and an App Attest integrity record in Cloudflare
D1, uses them only to deliver alerts, and removes a registration that has not
been refreshed within 90 days. Cloudflare may process ordinary network and
security metadata for requests to it.

The relay's source stays in this repository so that anyone can run their own
([`SELF_HOSTING.md`](SELF_HOSTING.md)). Whoever runs such a relay is
responsible for the data it holds; this policy does not cover it.

## Third-party services

| Service | Used for | What it receives |
|---|---|---|
| [Wolfx](https://wolfx.jp) | Earthquake data | Connection metadata such as your IP address |
| Cloudflare (Workers, D1, Queues) | The former relay only | Request metadata; earlier iPhone/iPad registrations as described above |
| Apple APNs and App Attest | Earlier iPhone/iPad registrations only | Notification delivery and attestation material under Apple's policies |
| GitHub | Source code, releases and issues | Standard web-request and account data under GitHub's policies |

QuakeSignal is not affiliated with JMA, CENC, Wolfx or any government emergency
agency.

## Children

QuakeSignal is not directed at children and asks no one for a name, email
address, age or account.

## Changes

Material changes will be reflected in this document and its effective date
updated. Every revision is visible in the
[file's history](https://github.com/TastyHeadphones/QuakeSignal/commits/main/docs/PRIVACY.md).

## Contact

Ask questions on the public
[issue tracker](https://github.com/TastyHeadphones/QuakeSignal/issues). Never
post a device token, exact location or other private information there.
