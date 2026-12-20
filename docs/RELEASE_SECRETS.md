# Release secrets and protected environments

QuakeSignal's workflows intentionally contain no private keys, APNs tokens, or
Cloudflare credentials. Add the following values as **environment-scoped
GitHub secrets**, never as repository files, Actions variables, source code,
issues, or pull-request comments.

The client app (`app/`) is built and packaged unsigned by
[`app.yml`](../.github/workflows/app.yml) and needs no secrets. The
environments below belong to the Cloudflare relay and its monitors. Restrict
each to its intended scope and require approval before use **except** the
dedicated read-only `cloudflare-terminal-dlq-monitor` Environment described
below. Configure a protected `main` rule: the workflows use
`github.ref_protected` and will intentionally skip production lanes until that
control exists. The workflows fail with a named missing-value error until
their secrets are present. The required Cloudflare, APNs and DNS credentials
are external prerequisites; none is represented in this repository.

## `cloudflare-staging`

This is a separate, Debug-only notification service. It is not interchangeable
with the user-approved production Workers.dev origin and it must not receive
any `cloudflare-production` secret, production resource ID, Apple distribution
credential, or App Store release variable. Before adding its values, a
UniSphereco LLC release owner must verify that the selected Cloudflare account
is authorized to host this service. If a token cannot be constrained away from
production resources in a shared account, use a separately controlled staging
account instead.

| Name | Kind | Value |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | A staging-only deployment token permitted to edit/list only the isolated Worker, its Durable Object, staging D1 database, derived staging Queues, and that Worker's secret names. It must not be able to deploy the production Worker or alter its D1/Queues. |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | Account ID that owns the isolated staging resources. |
| `CLOUDFLARE_STAGING_WORKER_NAME` | Environment variable | Lowercase Worker name beginning `quakesignal-` and containing a `staging` segment, for example `quakesignal-api-staging`. It is never `quakesignal-api`. |
| `CLOUDFLARE_STAGING_D1_DATABASE_NAME` | Environment variable | Separate, staging-named D1 database, for example `quakesignal-api-staging`; never `quakesignal-production`. |
| `CLOUDFLARE_STAGING_D1_DATABASE_ID` | Environment variable | UUID of that separate D1 database. |
| `CLOUDFLARE_STAGING_DEVICE_API_RATE_LIMIT_NAMESPACE_ID` | Environment variable | New, account-unique namespace ID for the staging 300/minute route-wide `DEVICE_API_RATE_LIMIT` circuit-breaker binding. |
| `CLOUDFLARE_STAGING_DEVICE_MUTATION_RATE_LIMIT_NAMESPACE_ID` | Environment variable | A different new, account-unique namespace ID for the staging `DEVICE_MUTATION_RATE_LIMIT` binding. |
| `CLOUDFLARE_STAGING_APP_ATTEST_CHALLENGE_RATE_LIMIT_NAMESPACE_ID` | Environment variable | A third, different account-unique namespace ID for the historically named staging binding that enforces the 60/minute route-scoped client-IP pseudonym budget on every public route; admitted requests then use the higher `DEVICE_API_RATE_LIMIT` route-wide circuit breaker. |
| `CLOUDFLARE_STAGING_ALLOWED_BUNDLE_VERSIONS` | Environment variable (optional) | Comma-separated Debug `CFBundleVersion` allowlist. Omit or leave blank to use the isolated baseline `1`; set `1,2` for the current build-2 client while build 1 remains installed. |
| `CLOUDFLARE_STAGING_WORKER_URL` | Environment variable (required only for readiness verification) | Bare `https://<worker>.<account-subdomain>.workers.dev` URL. Set it after the first deployment before running the workflow with `verify_staging_apns=true`. |

The checked-in staging template and renderer derive all three Queue names from
the Worker name:

```text
<CLOUDFLARE_STAGING_WORKER_NAME>-alert-delivery
<CLOUDFLARE_STAGING_WORKER_NAME>-alert-delivery-dlq
<CLOUDFLARE_STAGING_WORKER_NAME>-alert-delivery-dlq-fallback
```

Create the separate D1 database and all three derived Queues in the verified account
before the first protected staging deployment. Record only their non-secret
name/ID values in this environment. The renderer rejects the committed
production D1 ID, production database name, production rate-limit namespace
IDs, production Worker names, shared staging rate-limit IDs, routes, and
custom domains. It intentionally produces a `workers.dev` configuration with
public Cloudflare TLS; no private CA, custom origin certificate, or client mTLS
credential is required or allowed.

Start **Cloudflare Staging Worker → Run workflow** from protected `main` with
`deploy_staging=true`. It generates its configuration in the runner's temporary
directory, validates it, applies migrations only to the named staging D1
database, and deploys only the derived staging Worker. The first deployment
does not claim APNs readiness. After it exists, set these four values as
**Worker secrets on that staging Worker**, using the sandbox APNs topic and
credentials approved for the Debug build. `APNS_BUNDLE_ID` remains
`com.quakesignal.app`; device-token environment selects Apple's sandbox APNs
endpoint:

```text
APNS_PRIVATE_KEY
APNS_KEY_ID
APNS_TEAM_ID
APNS_BUNDLE_ID
```

Store the APNs `.p8` recovery copy in the organization's approved secret
manager before entering it. The Apple signing key may be the same Apple team
key where Apple permits it, but the four values must be entered and managed as
separate Cloudflare Worker secrets; never read, copy, or reference the
production Worker's secret store. Set `CLOUDFLARE_STAGING_WORKER_URL`, then
rerun the protected workflow with both `deploy_staging=true` and
`verify_staging_apns=true`. That optional phase verifies only secret *names*,
checks service metadata, legal URLs, and the remote smoke suite against the staging
`workers.dev` origin.

The rendered staging configuration fixes `APP_ATTEST_ENFORCEMENT=development`
and `APP_ATTEST_DEVELOPMENT_ENVIRONMENT=true`, and deliberately omits
`APP_ATTEST_DEVELOPMENT_BYPASS`. Use it to prove real development App Attest
and sandbox APNs on a physical Debug device. Simulator-only bypass testing, if
needed, belongs to a short-lived local setup; it must not be enabled in this
protected environment. The exact physical-device steps are in
[`CLOUDFLARE_PRODUCTION.md`](CLOUDFLARE_PRODUCTION.md#isolated-debug-staging-worker).

## `cloudflare-terminal-dlq-monitor`

This dedicated Environment lets the five-minute **Monitor terminal DLQ
fallback** workflow obtain only the aggregate-metrics credential without
exposing the production deployment credential to an unattended run. Restrict it
to protected `main`, but do **not** require reviewers: a reviewer-gated
Environment causes scheduled runs to remain pending and is not a monitor. It
must contain no APNs key, Worker deployment token, D1 credential, or production
release secret.

| Name | Kind | Value |
| --- | --- | --- |
| `CLOUDFLARE_MONITOR_API_TOKEN` | Secret | Separate Cloudflare API token restricted to **Queues Read** for the account that owns `quakesignal-alert-delivery-dlq-fallback`. It is used only to list Queues and read the terminal Queue's aggregate metrics; do not grant Workers Scripts, D1, Durable Object, Queue write, or message-recovery permissions. |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | Cloudflare account ID that owns the exact terminal fallback Queue. |

This GitHub workflow is a best-effort secondary check only: GitHub can delay or
drop scheduled runs. It never contains a production deployment credential. The
independent Cron Worker below remains recommended operational monitoring, but
is not a production deployment gate.

## `cloudflare-terminal-dlq-monitor-worker`

This separate, reviewer-protected Environment deploys the cron-only
`quakesignal-terminal-dlq-monitor` Worker. It is intentionally distinct from
both the production Worker deploy and the best-effort GitHub monitor above.
The runtime Worker can only read aggregate Queue metrics and create/update a
single recovery issue; it has no Queue message, D1, APNs, delivery, or
production-deployment capability.

| Name | Kind | Value |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | **Separate-monitor-account** Workers Scripts: Edit deployment token. Workers Scripts permission is account-wide, so it must not have access to the production API account. |
| `CLOUDFLARE_DEPLOY_ACCOUNT_ID` | Secret | Account ID for that separate monitor account; it must differ from the production Queue account. |
| `CLOUDFLARE_TARGET_ACCOUNT_ID` | Secret | Production Queue account ID. It is stored as a runtime Worker secret so the target cannot be changed by source. |
| `CLOUDFLARE_MONITOR_API_TOKEN` | Secret | Separate account-scoped **Queues Read** token only. It may list Queues and read aggregate metrics but cannot read, acknowledge, retry, purge, or redrive messages. |
| `TERMINAL_DLQ_GITHUB_APP_ID` | Secret | Numeric ID of a GitHub App installed only on `TastyHeadphones/QuakeSignal`. GitHub reserves the `GITHUB_` secret namespace, so the protected workflow maps this legal Environment-secret name to the Worker's runtime `GITHUB_APP_ID`. |
| `TERMINAL_DLQ_GITHUB_APP_INSTALLATION_ID` | Secret | Numeric ID of that one-repository GitHub App installation. It is mapped only in the protected job to runtime `GITHUB_APP_INSTALLATION_ID`. |
| `TERMINAL_DLQ_GITHUB_APP_PRIVATE_KEY_PKCS8` | Secret | Full unencrypted PKCS#8 RSA private-key PEM for the GitHub App. It is mapped only in the protected job to runtime `GITHUB_APP_PRIVATE_KEY_PKCS8`. Convert a downloaded PKCS#1 key with `openssl pkcs8 -topk8 -nocrypt`; never commit the result. |
| `HEARTBEAT_PING_URL` | Secret | Full opaque HTTPS URL for an independent missed-heartbeat monitor. The Worker follows no redirects, logs neither URL nor response, and pings only after the Queue/GitHub monitor completes successfully. Use a distinct URL per staging/production Environment; configure a staffed alert after roughly 20 minutes (three missed five-minute runs plus jitter), and prove it in staging before using production evidence. |

Create the GitHub App with only repository permission **Issues: Read and
write** (Metadata read is implicit), no webhooks, and repository selection
limited to `TastyHeadphones/QuakeSignal`. In particular, do not grant
**Actions: write**: that permission is repository-wide and could dispatch
unrelated release workflows. The Worker requests a fresh installation token
for each escalation and restricts it to this repository and `issues: write`.

Run **Deploy terminal DLQ monitor → Run workflow → `deploy_monitor=true`**
from protected `main`. It atomically deploys all runtime secrets with the first
`workers_dev:false` Cron Worker version. Cloudflare Cron changes can take up to
15 minutes to propagate. When operating this optional production monitor,
confirm three on-cadence Cron Events, the App credential/scope readiness logged
on every empty-Queue run, a staging-target issue escalation, and an independent
missed-heartbeat/Cron-failure alert. A cron Worker cannot self-report an
invocation that never starts; see its [monitor
runbook](../backend/cloudflare/terminal-dlq-monitor/README.md).

Create a second reviewer-protected Environment named
`cloudflare-terminal-dlq-monitor-worker-staging` with the same secret names,
but a staging Queue account/token. Run the same workflow with
`monitor_target=staging` to exercise the distinct test label/issue path without
putting evidence in the production terminal Queue. The deploy and target
accounts must still differ.

## `cloudflare-production-incident-disposition`

This is a separate, reviewer-protected Environment for the one-time
**Disposition historical APNs incident** workflow. It is not the normal
`cloudflare-production` deployment Environment and must never receive the
Worker deployment, Queue, APNs, Durable Object, or monitor credentials.

| Name | Kind | Value |
| --- | --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | Production account ID, used only to pin the reviewed D1 REST request to the expected account. |
| `CLOUDFLARE_D1_INCIDENT_DISPOSITION_API_TOKEN` | Secret | A short-lived, incident-only Cloudflare API token with **D1 Read** and **D1 Write** only on the production account, with no other permission groups. The reviewed script hard-pins `quakesignal-production`'s D1 UUID. It must not have Workers Scripts, Queues, Durable Objects, APNs, account-wide edit, or message-recovery permissions. Revoke it immediately after the reviewed disposition completes. |

The fixed-manifest script accepts no target IDs, SQL, database ID, or arbitrary
time from workflow input. Its default invocation is read-only and emits only
aggregate target counts. The optional apply checkbox may resolve only the
five reviewed historical provider-page failures after exact compare-and-set
checks prove that their matching outboxes are already terminal `expired`.
It does not delete registrations, read payloads/tokens, redrive a Queue, or
claim a delivery. Do not create this token or run apply until the APNs
environment-isolation Worker revision has been deployed and its smoke test is
green; then run the protected dry-run first and preserve its aggregate result.

## `cloudflare-production`

| Name | Kind | Value |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | Scoped deployment token limited to this Worker, its Durable Object, D1 database/migrations, all three delivery/incident Queues, Worker-secret-name listing, and Workers Scripts Read/Write needed to verify and deploy the `hopeso.workers.dev` Worker. It is never used by the scheduled terminal-DLQ monitor. |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | Cloudflare account ID that owns those resources |
| `CLOUDFLARE_WORKER_URL` | Environment variable | Exactly `https://quakesignal-api.hopeso.workers.dev`; this is the user-approved public Workers.dev production origin |
| `APP_ATTEST_PRODUCTION_ENFORCED` | Environment variable | Exactly `false` for the one-time protected TestFlight bootstrap, then exactly `true` only after a reviewer has completed the physical-device/TestFlight App Attest test plan |

The manual **Cloudflare Worker → Run workflow** deployment is the sole normal
production route for remote D1 migrations and Worker deployment. Include
permission to list this Worker's secret names (never values), **Workers
Queues: Edit** for `quakesignal-alert-delivery`,
`quakesignal-alert-delivery-dlq`, and
`quakesignal-alert-delivery-dlq-fallback` in that
token's scope, plus only the Worker, Durable Object, and D1 permissions needed
by this service. The three native rate-limit bindings remain checked-in,
mandatory production configuration; the protected workflow validates them with
Wrangler and verifies that the selected account owns `hopeso.workers.dev`; it
does not require a Custom Domain, zone ID, or zone-WAF ruleset.
Do not run a routine production `wrangler deploy` or remote migration from a
workstation. Keep delivery credentials in Cloudflare itself:

The following interactive secret commands act on the account selected by the
local Wrangler login. Before entering any APNs value, run `npx wrangler
whoami` and verify that the selected account owns both
`hopeso.workers.dev` and the production `quakesignal-api` Worker. Stop if it
does not; do not place the APNs key in a previously authenticated personal or
staging account. These commands set secrets only—they are not a replacement
for the protected production migration/deploy workflow.

The terminal `quakesignal-alert-delivery-dlq-fallback` Queue intentionally has
no Worker consumer. Its primary monitor is the isolated
`quakesignal-terminal-dlq-monitor` Cloudflare Cron Worker above. It reads only
aggregate Queue metrics; the delivery Worker itself cannot query Queue depth.
The checked-in GitHub Queue-metrics workflow remains a best-effort secondary
audit because GitHub can delay or drop scheduled runs. A nonzero backlog means
both D1 and Durable Object fallback persistence were unavailable long enough to
exhaust DLQ retries, so preserve and recover the retained message through the
approved incident procedure before the consumerless Queue's retention period
expires.

When operating the optional terminal-DLQ monitor, verify that the
separate-account primary monitor targets the exact terminal Queue, its
Queues-Read token and repository-limited **Issues: write** GitHub App
credential are valid, and both monitor deployment Environments are protected.
Exercise the staging-target escalation, confirm on-cadence production Cron
events, configure and test an independent missed-heartbeat/Cron-failure alert,
and ensure a staffed responder has the documented retention-aware recovery
path. The production deployment gate does not inspect Queue depth, retention,
Cron delivery, or Environment wiring. Deploying without the monitor is an
explicit acceptance of the risk that terminal-Queue backlog or a missed Cron
run can go unnoticed until manual inspection.

```bash
cd backend/cloudflare
npx wrangler secret put APNS_PRIVATE_KEY
npx wrangler secret put APNS_KEY_ID
npx wrangler secret put APNS_TEAM_ID
npx wrangler secret put APNS_BUNDLE_ID
```

`APNS_PRIVATE_KEY` is the complete one-time-download Apple APNs `.p8` key.
Store a recovery copy in the organization's approved password manager before
entering it. Do not create a key in the Apple portal until its secure storage
is ready. `ENABLE_PRODUCTION_TEST_PUSH` stays `false`; it controls only the
InternalQA delayed-background scheduler. The ordinary foreground **Send Test
Alert** remains available to an active, attested production registration.
Each existing App Attest key can make only one clearly labelled training push
to its owned production subscription per UTC day across both modes. The Worker
returns `429` with `Retry-After` until the next UTC day after
that slot is claimed, including when APNs later rejects the attempted training
push. The delayed background/locked/terminated training check uses the same
claim and requires the legacy QA-only TestFlight build `1.0 (2)`, or an
explicitly later `InternalQA` build, containing **Schedule Background Test
Alert**. Build `1.0 (2)` predates the current InternalQA configuration, is
assigned to the internal QA group, and is not a public submission candidate
because a public `Release` deliberately excludes that control. Its
physical-device evidence is still required before launch promotion. A
coordinated public `Release` candidate may be signed and uploaded to TestFlight
before promotion, but it must remain TestFlight-only until physical evidence,
Content Rights, launch promotion, and the other App Review gates are complete.
If the source, Worker App Attest allowlist, or checked-in iOS workflow guard
changes after candidate upload, increment the build number and coordinate a
new reviewed Release candidate. The iOS release-contract
verifier then rejects any mismatched dispatch build, generated Xcode setting,
Worker policy, or archive invocation before signing secrets are imported. Its
non-secret App Attest policy fingerprint must match the deployed production
Worker's service metadata response and allow that selected build before a signed
archive can start. This is a deployment-consistency gate; it does not claim
that optional release metadata is present in every valid iOS 17–26 proof.
The signed TestFlight lane and protected production Worker deploy also share a
non-cancelling concurrency lock, so a policy-changing deployment cannot land
between that live proof and the IPA upload.

For the first production Worker deployment, run the protected workflow from
`main` with `deploy_production=true` and `bootstrap_testflight=true` while
`APP_ATTEST_PRODUCTION_ENFORCED=false`. The deployment still checks the APNs
secret names, exact approved public Workers.dev origin, native rate-limit
configuration, and App Attest gate; the extra input only records that
TestFlight evidence cannot exist until the real origin exists. Keep the app
unlisted, perform physical TestFlight App Attest/APNs verification, then set
the variable to `true` and run the same protected workflow with the bootstrap
input disabled before public App Review or release.

There is deliberately no private CA, Cloudflare origin certificate, or iOS
client-mTLS secret in any environment. The user-approved public production
origin is `https://quakesignal-api.hopeso.workers.dev`; Cloudflare serves it
with normal public TLS when `workers_dev=true`. It requires no Custom Domain,
DNS-zone activation, private CA, or client mTLS configuration. Do not
substitute a different Workers.dev URL in either release environment.

Before public iOS registration is enabled, keep all three native Cloudflare
rate-limit bindings: the 60/minute client-pseudonym and 300/minute route-wide
circuits cover every normalized public method/route family, while the 8/minute
actor binding covers device mutations. Also complete Apple App Attest
challenge/assertion verification with replay protection. These controls
deliberately are not replaced by a client-shipped static secret; see
[`CLOUDFLARE_PRODUCTION.md`](CLOUDFLARE_PRODUCTION.md#production-deployment-order).
The production verifier configuration is versioned in `wrangler.jsonc` and
must remain `APP_ATTEST_ENFORCEMENT=required`. Never add
`APP_ATTEST_DEVELOPMENT_BYPASS=true` to `cloudflare-production`; that setting
is only for a short-lived local test setup. Physical Debug testing uses the
protected, isolated `cloudflare-staging` Worker in real development App Attest
mode. It has its own D1, Queues, rate-limit namespace IDs, Worker secrets, and
`workers.dev` hostname; it never shares the production Worker resources or
release App Attest configuration.
