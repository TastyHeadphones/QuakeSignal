# Independent terminal-DLQ monitor

This is a separate, cron-only Cloudflare Worker for the deliberately
consumerless `quakesignal-alert-delivery-dlq-fallback` Queue. It has no public
route (`workers_dev: false`) and no D1, Queue, APNs, delivery, Durable Object,
or service binding.

Every five minutes it:

1. Uses a **Queues Read** token only to list Queues and read aggregate metrics
   for the one fixed terminal Queue.
2. Validates its GitHub App's repository/permission scope on every run, but
   does not open or update an issue when both aggregate values are zero.
3. When either value is nonzero, creates or updates one labelled, token-free
   GitHub recovery issue through a GitHub App installation limited to
   **Issues: write** on the one repository fixed in `src/index.ts`.
4. When its Queue probe fails, creates or updates a separate monitor-failure
   issue when GitHub remains reachable, then records the Cron failure.
5. Only after the complete Queue/GitHub monitor path succeeds, sends one
   no-redirect HTTPS heartbeat to an external missed-heartbeat monitor.

It never requests Queue messages and never logs provider responses, access
tokens, app JWTs, private keys, device data, or message contents.

The monitor is optional. Deploy it only if you run your own relay; see
[`docs/SELF_HOSTING.md`](../../../docs/SELF_HOSTING.md).

## Point it at your repository

The issue target is fixed in source so a runtime value cannot redirect it.
Before deploying, set `GITHUB_REPOSITORY` (`owner/name`) and
`GITHUB_REPOSITORY_ID` (the numeric ID from
`https://api.github.com/repos/<owner>/<name>`) near the top of
[`src/index.ts`](src/index.ts) to the repository that should receive recovery
issues.

## Least-privilege setup

Deploy the monitor in a **separate Cloudflare account** from the relay. A
Workers Scripts: Edit token is account-wide, so a monitor in the relay's
account would be able to modify the relay Worker. The monitor reaches the
relay's Queue only through a separate read-only Queue token.

The Worker needs these runtime secrets:

| Name | Value |
| --- | --- |
| `CLOUDFLARE_TARGET_ACCOUNT_ID` | Account ID that owns `quakesignal-alert-delivery-dlq-fallback`. Stored as a secret so the target cannot be changed from source. |
| `CLOUDFLARE_MONITOR_API_TOKEN` | Account-scoped **Queues: Read** token only. It can list Queues and read aggregate metrics, but cannot read, acknowledge, retry, purge or redrive messages. |
| `GITHUB_APP_ID` | Numeric ID of the GitHub App below. |
| `GITHUB_APP_INSTALLATION_ID` | Numeric installation ID, limited to the one repository. |
| `GITHUB_APP_PRIVATE_KEY_PKCS8` | Unencrypted PKCS#8 RSA private-key PEM for that App. |
| `HEARTBEAT_PING_URL` | Complete **HTTPS** ping URL of an independent missed-heartbeat monitor. The Worker follows no redirects and logs neither the URL nor the response. Use a distinct URL for staging and production. |

Create a dedicated GitHub App installed on **only** your repository, with only
the repository permission **Issues: Read and write** (Metadata read is
implicit). Grant nothing else; no webhook is required. The Worker requests a
fresh installation token for every run and verifies that its scope is exactly
that repository with `issues: write`.

GitHub usually downloads App private keys as PKCS#1 PEM. Cloudflare Web Crypto
imports PKCS#8, so convert the key outside this repository:

```bash
openssl pkcs8 -topk8 -nocrypt \
  -in github-app-private-key.pem \
  -out github-app-private-key-pkcs8.pem
```

## Deploy and verify

Write the six values to a JSON secrets file outside the repository, deploy
them atomically with the Worker so its first version never runs without them,
then delete the file:

```bash
cd backend/cloudflare/terminal-dlq-monitor
npm ci
npx wrangler login            # the separate monitor account
npx wrangler deploy --secrets-file /path/outside/repo/monitor-secrets.json
```

The Worker has `workers_dev: false` and a `*/5 * * * *` Cron Trigger.
Cloudflare can take up to 15 minutes to propagate Cron changes. Then:

1. Confirm at least three on-cadence Cron Events and the matching token-free
   `terminal_dlq_monitor_completed` logs.
2. Give the heartbeat monitor a timeout of about 20 minutes (three missed
   intervals plus jitter) and a recipient who will act on it. A Worker cannot
   alert when its own scheduled run never starts.
3. Rehearse the recovery steps in
   [`docs/SELF_HOSTING.md`](../../../docs/SELF_HOSTING.md#terminal-dlq-fallback-recovery).

To prove the issue path without adding evidence to your production Queue,
deploy `wrangler.staging.jsonc` (`--config wrangler.staging.jsonc`) against a
staging relay. It watches a staging Queue and uses a distinct
`quakesignal-staging-terminal-dlq-fallback` label; close its test issue by
hand afterwards.
