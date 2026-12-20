# Self-hosting the push relay

The QuakeSignal project does not run a public server, and its GitHub Actions
never deploy one. If you want background push alerts, you run the relay in
`backend/cloudflare` on your own Cloudflare account. This page explains how.

## Do you need it?

Probably not. The QuakeSignal app (`app/`) reads the public Wolfx feeds
directly and raises alerts on the device while it is running. It never contacts
a QuakeSignal server.

The relay is only for push alerts that arrive while the app is closed. It
serves a native iOS client that proves itself with Apple App Attest and gets
alerts through APNs. To use it you need:

- your own Apple Developer team, App ID with App Attest, and APNs `.p8` key;
- an iOS client signed with that team that registers with your relay;
- a Cloudflare account with Workers, Durable Objects, D1 and Queues;
- Node.js 22 on the machine you deploy from.

The relay's architecture, delivery guarantees and data handling are described
in [`backend/cloudflare/README.md`](../backend/cloudflare/README.md).

## What CI does and does not do

The [`Backend`](../.github/workflows/backend.yml) workflow type-checks the
Worker, runs its tests, starts it locally with `wrangler dev --local`, and runs
`wrangler deploy --dry-run`. It holds no Cloudflare or APNs credentials and
cannot deploy. Every deployment below is something you run yourself against
your own account. Don't add deploy credentials to this repository's Actions; if
you automate deploys, do it in your own fork.

## 1. Install and sign in

```bash
cd backend/cloudflare
npm ci
npx wrangler login
npx wrangler whoami
```

Check that `whoami` shows the account you mean to deploy to. Every command
below acts on that account.

## 2. Make the configuration yours

`wrangler.jsonc` holds the values of the project's former deployment. Change
these before your first deploy:

| Setting | Change it to |
| --- | --- |
| `name` | Your Worker name. With `workers_dev: true` it is served at `https://<name>.<your-subdomain>.workers.dev`; add a `routes` entry instead if you want your own domain. |
| `d1_databases[0].database_name` and `database_id` | The database you create in step 3. |
| `APP_ATTEST_APP_ID` | `<TeamID>.<bundle id>` of your iOS client. |
| `APP_ATTEST_APNS_ROUTES` | One entry per allowed client: `{"appIdentity":"<TeamID>.<bundle id>","apnsTopic":"<bundle id>","platform":"ios"}`. It must include `APP_ATTEST_APP_ID`. |
| `APP_ATTEST_ALLOWED_BUNDLE_VERSIONS` | The `CFBundleVersion` values of your client builds. |
| `ratelimits[*].namespace_id` | Three IDs that are unique in your account. Keep them stable after the first deploy. |

Keep `APP_ATTEST_ENFORCEMENT` set to `required` for any deployment real phones
use. If you rename the Queues, change the three `*_QUEUE_NAME`/`*_DLQ_NAME`
variables and the `queues` section together.

Also read the `/privacy`, `/terms` and `/support` pages near the end of
`src/index.ts`. They are served by your Worker, so they should describe your
service accurately.

## 3. Create the database and Queues

```bash
npx wrangler d1 create <your-database-name>
npx wrangler queues create quakesignal-alert-delivery
npx wrangler queues create quakesignal-alert-delivery-dlq
npx wrangler queues create quakesignal-alert-delivery-dlq-fallback
```

Copy the database ID that `d1 create` prints into `wrangler.jsonc`.

## 4. Apply the migrations

```bash
npx wrangler d1 migrations apply <your-database-name> --remote
```

This applies every file in `migrations/` in order. The Worker expects all of
them; never deploy a revision before its migrations are applied.

## 5. Add the APNs secrets

```bash
npx wrangler secret put APNS_PRIVATE_KEY   # full contents of the .p8 file
npx wrangler secret put APNS_KEY_ID
npx wrangler secret put APNS_TEAM_ID
npx wrangler secret put APNS_BUNDLE_ID
```

Keep the `.p8` file in a password manager or secret store, never in the
repository.

## 6. Deploy and check

```bash
npx wrangler deploy
node scripts/smoke-test.mjs https://<your-worker-host>
```

The smoke test reads the public service metadata and the legal pages. It does
not register a device or send a push.

To try the relay without a real device, run it locally instead:

```bash
npx wrangler d1 migrations apply <your-database-name> --local
npx wrangler dev --local \
  --var APP_ATTEST_ENFORCEMENT:development \
  --var APP_ATTEST_DEVELOPMENT_BYPASS:true
```

The development bypass is honored only when both values are set. Never use them
on a deployed Worker.

## Updating

Pull the new code, apply any new migrations (step 4), then deploy (step 6).

## Optional: terminal-DLQ monitor

`terminal-dlq-monitor/` is a separate cron Worker that watches the relay's
last-resort Queue and opens a GitHub issue when it holds anything. Its
[README](../backend/cloudflare/terminal-dlq-monitor/README.md) covers its
setup. Deploy it in a different Cloudflare account from the relay.

## Terminal DLQ fallback recovery

`quakesignal-alert-delivery-dlq-fallback` has no consumer on purpose. A message
there means the relay could neither record a delivery incident in D1 nor in its
Durable Object fallback. Treat it as an incident.

1. **Preserve the Queue.** Don't attach a consumer, purge it, or pull,
   acknowledge, retry or redrive messages with the monitor's credential. Note
   the backlog count and time.
2. **Restore storage first.** Make sure D1 and the relay's Durable Object are
   healthy and the cause is fixed before you touch the Queue.
3. **Replay one message at a time to the DLQ**
   (`quakesignal-alert-delivery-dlq`), never to the primary delivery Queue, using
   a short-lived Queue credential. Wait until the DLQ handler has recorded the
   D1 incident before acknowledging the original copy. Don't resend the
   original alert to APNs this way.
4. **Resolve the incident.** When the backlog and oldest-message timestamp are
   back to zero, mark the incident resolved in D1 with a guarded update that
   sets both fields and changes exactly one row:

   ```sql
   UPDATE alert_delivery_incidents
   SET status = 'resolved', resolved_at_utc = ?
   WHERE queue_message_id = ? AND status = 'active';
   ```

   Bind the current UTC ISO timestamp and the exact message ID. For a provider
   page failure, do the same in `alert_delivery_page_failures` by exact
   `outbox_id`. Setting `status` alone never starts the 14-day retention clock.
   Then close the monitor's GitHub issue by hand; the monitor never closes it.
