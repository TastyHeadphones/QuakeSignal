# QuakeSignal push relay (self-hosted)

This Cloudflare Worker is an optional APNs push relay. The QuakeSignal project
does not run a public instance and GitHub Actions never deploys it: the
[`Backend`](../../.github/workflows/backend.yml) workflow only type-checks,
tests and dry-runs it. To run your own, follow
[`docs/SELF_HOSTING.md`](../../docs/SELF_HOSTING.md).

The current nsh app does not call this relay. It reads Wolfx directly and
alerts locally while it is running. The relay serves a native iOS client that
proves itself with Apple App Attest and receives alerts through APNs, so using
it requires your own Apple Developer team, App ID, APNs key and such a client.

## Architecture

QuakeSignal separates upstream event ingestion from APNs fan-out:

```text
Wolfx watcher Durable Object
        │ D1 transactional outbox
        ▼
quakesignal-alert-delivery Queue ──► bounded Queue consumer ──► relay Durable Object ──► APNs
        │                                      │
        └── after 5 retries ──► quakesignal-alert-delivery-dlq ──► D1 incident record
                                                       │ D1 unavailable
                                                       ▼
                                      token-free Durable Object fallback ──► replay D1 incident
                                                       │ Durable Object unavailable
                                                       ▼
                            quakesignal-alert-delivery-dlq-fallback (consumerless, independent Cron Queue monitor)
```

The Queue messages contain a normalized earthquake snapshot, notification
reason, and an internal SQLite cursor. They never contain an APNs device token.
The consumer has one configured concurrent invocation, and the relay sends at
most two APNs requests concurrently. After each such provider batch, every
APNs 2xx crosses a bounded Durable Object journal before recipient-failure D1
cleanup or any later APNs batch begins. D1 then records the acceptance for 14
days so a retry does not intentionally duplicate a particular event revision
for a device; APNs acceptance does not prove display or user receipt.

Live WebSocket events first enter a small Durable Object journal; it coalesces
each event's revisions safely and reports source freshness only after the D1
event and outbox transaction commits. The event revision and its first
`alert_delivery_outbox` row are written in one D1 batch, and its outbox insert
is conditional on no newer committed serial. That same batch retires pending
lower-serial pages; the relay rechecks the authoritative event serial before
each small APNs batch, terminalizing a delayed older Queue page as
`superseded` before it can reach APNs. Before `Queue.send()`, the relay conditionally claims the row in D1,
so concurrent alarms, delivery requests, and health checks cannot duplicate an
event fan-out. Once Queues accepts it, the row receives a 72-hour hand-off
lease while Queues owns its configured five retry attempts and DLQ routing. A
successful delivery or atomically recorded DLQ incident terminally finalizes
the row. This is deliberately at-least-once: a crash between Queue acceptance
and its D1 hand-off timestamp can produce one recovery replay after the short
claim lease, but cannot silently lose a deduplicated alert. Later recipient
pages are durably inserted before their parent message is acknowledged.

The Worker also imports any legacy Durable Object or Queue hand-off found
during this upgrade into the D1 outbox before acknowledging the old copy.

Fresh `new`/`updated` EEW warning work has a ten-minute event/creation deadline.
Reports and meaningful final/cancel lifecycle notices retain a one-hour
nonurgent window; training keeps its separate thirty-minute window. Only a
fresh `isWarn && !isFinal && !isCancel && !isTraining` EEW receives Time
Sensitive interruption and the registration's allow-listed bundled sound
(`system`, `urgent-tone`, or `japanese-voice`). The APNs payload includes a
bounded typed event snapshot and remains below the regular 4 KB payload limit.

The APNs provider-key secrets (`APNS_PRIVATE_KEY`, `APNS_KEY_ID`, and
`APNS_TEAM_ID`) are mandatory. `APNS_BUNDLE_ID` remains mandatory in legacy
single-route mode and is retained for backwards-compatible deployments; an
explicit `APP_ATTEST_APNS_ROUTES` allow-list owns topics in multi-platform
mode. A missing secret, provider-token, topic, payload, transport, or
APNs-service failure retries the exact outbox
page through the bounded Queue policy and then records a DLQ incident if it
cannot recover. Each APNs request has a 20-second Worker-side timeout; a hung
connection is aborted and follows this same page-level retry/DLQ path. These
page failures are held in
`alert_delivery_page_failures`, never copied into per-device quarantine rows.
`InvalidProviderToken`, `MissingProviderToken`, `TopicDisallowed`, and
`DeviceTokenNotForTopic` therefore remain visible provider incidents rather
than silently suppressing recipients. Mixed-platform pages are grouped by
their stored topic; a topic-scoped failure stops that route while allowing
other route groups on the page to finish. APNs `429
TooManyRequests` and `BadDeviceToken` remain recipient-scoped; provider-token
update throttling remains page-scoped. An `ExpiredProviderToken` clears the
relay's cached JWT before a later retry. Only an APNs `410` with a valid
invalidation timestamp makes the sent snapshot eligible for cleanup. D1 then
removes only its exact opaque registration revision, so a same-millisecond or
clock-skewed authenticated renewal with a different revision is preserved. A
malformed 410 is quarantined instead of risking deletion.

The DLQ consumer has a separate persistence safety boundary. If D1 cannot
store its sanitized incident record, the consumer sends only the queue ID,
attempt count, delivery/event identifiers, notification reason, and outbox ID
to the global Durable Object—never a device token, raw upstream payload, or
event body. It acknowledges the DLQ message only after that Durable Object
write succeeds. The relay retries that marker into the same atomic D1 incident
and terminal-outbox transaction before normal outbox replay; while any marker
exists, the private relay status returns `503` with
`delivery.pendingDlqPersistenceFallbacks=true`. If both D1 and Durable Object
storage are unavailable, the DLQ message remains retriable. Its bounded DLQ
consumer policy finally routes the original message to the intentionally
consumerless `quakesignal-alert-delivery-dlq-fallback` Queue. Cloudflare Queue
backlog is not available to this Worker, so the optional, separate cron-only
[`terminal-DLQ monitor`](terminal-dlq-monitor/) reads only the Queue's aggregate
Cloudflare metrics and opens one labelled recovery issue on any retained
evidence. Configure it, its heartbeat alert, and the recovery steps before
Cloudflare's consumerless-DLQ retention ends; see
[`docs/SELF_HOSTING.md`](../../docs/SELF_HOSTING.md#terminal-dlq-fallback-recovery).

The APNs delivery journal is also a readiness boundary. Before a small provider
batch starts, one record durably captures its exact queued event/delivery data
and one complete sent registration snapshot: the raw APNs token and SHA-256
hash, opaque registration revision and optional App Attest key ID,
server-selected environment/topic/platform route, coarse matching area,
preferences, sources, registration timestamps, and the original lineage
revision plus a stable original-recipient index for each actual contact. An
observed batch can additionally contain
the nullable APNs response ID, HTTP status/reason, accepted or invalidation
timestamp, `Retry-After`, and bounded cleanup/disposition flags. The global
relay serializes APNs batches, retains at most 128 combined intent/acceptance
records of at most 64 KiB each, and writes conservative
`unknown_provider_outcome` lifecycle evidence for every still-consenting active
warning recipient before each bounded provider contact. A known APNs 2xx
promotes that evidence and writes exact delivery deduplication; possible
acceptance never fabricates a dedupe row. If an isolate stops immediately after
APNs accepts a request, startup/alarm recovery can re-dispatch the current
eligible route with the stable collapse ID; this is at-least-once. Recovery
uses at most the initial contact plus five later contacts per original recipient, persists the latest
contact-observation time and the next eligible retry time before network I/O,
honors a longer provider `Retry-After`, and lets unrelated alerts proceed while
one intent waits. Valid, integrity-matched records become eligible for safe
retirement after 14 days; a D1 outage or consent race can delay deletion until
the conservative evidence transaction succeeds. Malformed or
hash/key-mismatched records are preserved for operator repair, can exceed that
age until repaired, and make the private relay status return `503` with a
nonzero or unavailable `delivery.pendingApnsAcceptanceBatches`; they are not
silently treated as delivered. The relay reconciles this journal before every
outbox acknowledgement, supersession, expiry, or DLQ terminalization, and on
startup/alarm. A not-yet-due intent is isolated rather than globally blocking
independent provider work; its already-durable possible-contact evidence keeps
later lifecycle handling conservative. Replay respects current source consent
and deletion fences:
ordinary token rotation or a fresh exact-token key rebind preserves continuity,
while explicit removal, empty-source remediation, or stale-registration
retention blocks the retired authenticated lineage from being resurrected;
current magnitude/location/training/quiet-hour eligibility is reapplied before
redispatch. Work that has reached its persisted safety deadline is not sent,
but any still-consenting possible-contact lineage is retained for closure.

Each page has a persisted deadline. New and updated EEW work expires after 10
minutes; final/cancel EEW and earthquake reports after 60 minutes; controlled
training work after 30 minutes. APNs itself still receives `apns-expiration: 0`, so
Apple never retains an old emergency alert for an offline device. The deadline
uses the event report/origin timestamp but is never later than the same cap
after durable creation, so future source-clock skew cannot extend retries. An
expired page is terminalized without making an APNs request; its active provider
incident remains visible for review.

## Operations and privacy

- The DLQ consumer stores sanitized delivery metadata in
  `alert_delivery_incidents` and then acknowledges the DLQ message. It never
  automatically replays an alert. A nonzero active incident count makes
  the private relay status return `503` with `delivery.status: "degraded"`; resolve the
  incident deliberately in D1 by setting `status = 'resolved'` and
  `resolved_at_utc` to the same reviewed current UTC timestamp in one guarded
  update of the exact `queue_message_id` (or exact page-failure `outbox_id`). A
  status-only manual update never starts retention. Only then manually redrive
  an alert if it is still safe and useful to do so.
- If that initial DLQ D1 write fails, the Worker retains token-free incident
  evidence in the global Durable Object and acknowledges the DLQ message only
  after that independent durable write. The relay retries it into D1 before
  ordinary outbox replay. Any pending fallback marker makes the private relay status return
  `503` with `delivery.pendingDlqPersistenceFallbacks=true`; do not delete the
  marker manually. If both D1 and Durable Object storage fail, the original
  DLQ message remains retriable and ultimately enters the consumerless
  `quakesignal-alert-delivery-dlq-fallback` Queue. the private relay status cannot inspect
  Queue backlog, so monitor that Queue externally and recover its evidence
  before Cloudflare's consumerless-DLQ retention expires. A production
  deployment does not attest that the monitor is deployed or healthy; it does
  not claim to query Queue depth or dashboard alert wiring automatically.
- A nonzero or unavailable `delivery.pendingApnsAcceptanceBatches` also makes
  the private relay status return `503`. It means a bounded pre-send provider intent needs
  recovery, a rolling post-2xx record still needs D1 replay, or its integrity
  shape/hash/storage key needs operator
  repair. Do not delete it merely to clear health; outbox acknowledgement,
  supersession, expiry, and DLQ finalization all wait behind this gate.
- Active per-device quarantines or transient retry failures also make
  the private relay status return `503`. They store only a token hash, delivery/event
  metadata, APNs status, and reason; resolve the underlying
  topic/payload/configuration issue and mark the D1 row resolved only after
  review. An immediate later APNs acceptance resolves only matching evidence
  whose recorded provider-response time is no later; delayed journal replay
  restores acceptance state without clearing active evidence by D1 order alone.
- Active `alert_delivery_page_failures` also make the private relay status return `503`.
  They identify provider/topic/payload failure for one alert page without a
  token hash. A successful later page resolves the record; a final DLQ record
  replaces it with the durable DLQ incident. Expiry does not resolve a provider
  failure automatically, because the underlying configuration may still be
  broken.
- the private relay status is a readiness endpoint: it is route-rate-limited before entering
  the global relay and returns `503` for missing APNs configuration or invalid
  local signing key, a stale pending outbox row,
  DLQ/Durable-Object-persistence-fallback/retry/quarantine incident, or any
  required Wolfx source with neither a current WebSocket nor a current valid
  HTTP-alternate snapshot. After any required WebSocket source has been degraded
  for 90 seconds, the relay may report `upstream.transport: "http-polling"`
  (with `websocketStatus: "degraded"`) only while every affected source has a
  structurally valid, durably ingested HTTP snapshot less than three minutes
  old. The emergency fallback begins one full sweep of affected sources per
  minute, with individual source requests at least 600 ms apart. It accepts
  only fresh revisions inside the existing 10-minute alert window and never
  turns a historical backfill into an alert. On the Workers Free plan,
  Cloudflare currently allows 100,000 Durable Object rows written per day. To
  stay within a routine budget, healthy WebSocket and emergency HTTP freshness
  checkpoints are each written at most once per source per minute. Repeated
  unchanged ranked earthquake-list WebSocket frames are committed through one
  bounded snapshot cursor and then deduplicated by a post-D1 fingerprint, so
  they do not create one journal row per list entry. Each list source holds at
  most an active cursor plus two newer accepted snapshots. The third distinct
  frame is made durable before it marks the source overloaded and the private relay status
  fails closed; only then does the relay close that list socket. Later frames
  after explicit backpressure are not admitted, so the path remains bounded
  rather than spending one write per frame. The relay drains active → latest →
  overflow before a fresh complete resync can clear the overload marker. This
  guarantees durability for frames admitted before the close; it cannot turn a
  finite relay window into an upstream replay log, so health remains failed
  closed until that resync. A bare WebSocket Upgrade does not reset reconnect backoff or
  publish freshness; only valid Wolfx traffic does, and a route must stay live
  for one minute before its exponential reconnect history is cleared. This is
  not an unlimited-capacity claim: unusual sustained changed-event, reconnect, or recovery
  activity can still exhaust the quota. Monitor Durable Object usage; a failed
  durable checkpoint is not treated as fresh and the three-minute stale policy
  makes the private relay status fail closed.
- Keep `ENABLE_PRODUCTION_TEST_PUSH=false` unless a reviewed delayed
  background-training exercise explicitly requires the InternalQA scheduler.
  The ordinary foreground **Send Test Alert** remains available to an active,
  attested production registration while the flag is false. An existing App
  Attest key may make exactly one **clearly labelled training/drill** push to
  its owned production subscription per UTC calendar day. The Worker atomically
  consumes the one-time App Attest
  assertion/counter and D1 claim before it contacts APNs. A second valid request
  receives `429`, `Cache-Control: no-store`, an exact `Retry-After` to the next
  UTC midnight, and `retryAtUtc`; an APNs failure after a claim still consumes
  that day's single outbound training attempt. The claim retains only the
  opaque App Attest key ID and UTC timestamps—never an APNs token, proof, or
  request body—and becomes eligible for deletion after 14 days. The next
  successful routine cleanup removes it; an operational cleanup failure can
  delay deletion. Immediately before either production training contact, the
  relay also writes a separate pseudonymous D1 provider-attempt fence containing
  a random attempt ID, the exact opaque registration revision, a SHA-256 token
  hash, synthetic training event/outbox references, and admission/reconciliation
  timestamps. It contains no raw token, proof, request body, preferences, or
  location. Device mutation fails closed while that exact marker is unresolved;
  provider settlement resolves it, while a crash releases it after 60 seconds
  without claiming APNs acceptance. A resolved marker becomes eligible for
  deletion 14 days after admission. The always-available immediate and
  flag-gated delayed modes share this same claim. The delayed mode stores only the opaque key ID, due
  time, and at-most-once state in a private per-key Durable Object; it rechecks
  the current D1 ownership and the production flag inside the global APNs/D1
  decision lane, then rechecks its absolute deadline after authorization and
  collapse-ID work immediately before APNs. It drops jobs more than 30 seconds
  late and never retries an APNs result. Production training shares causal
  ordering with alert delivery but does not enter the emergency-alert intent
  journal.
- Device registrations are refreshed by the client and become eligible for
  deletion after they have not been refreshed for 90 days. The next successful
  daily maintenance pass removes stale registrations and matching
  delivery records, plus orphaned App Attest key, public verifier, receipt,
  counter, and challenge records; an operational cleanup failure can delay
  deletion. App Attest challenges become invalid within five minutes, and their
  expired rows are removed by the next successful routine cleanup. When the
  last registration for a key is removed, that integrity record is deleted too.
  The separate token-free production-training claim, resolved production-training
  provider-attempt fences, delivery-deduplication records, alert-lifecycle
  recipient rows, terminal outbox snapshots, and
  ordinary/resolved delivery-failure token hashes and processed-registration
  revision fences become eligible for deletion after 14 days and
  are removed by the next successful routine cleanup; an operational cleanup
  failure can delay deletion. Resolved page-failure and terminal-DLQ incident
  evidence uses a 14-day period measured from `resolved_at_utc`. A later
  confirmed page attempt automatically resolves its matching provider-page
  failure; terminal-Queue incidents require an operator to set both
  `status='resolved'` and `resolved_at_utc` after verified recovery. Alert
  expiry alone never starts either retention clock.
  Active `BadDeviceToken` quarantine/retry hashes instead follow a 90-day
  last-seen window aligned with stale registration cleanup unless later
  registration or APNs acceptance resolves them first.
- Device APIs use JSON request bodies and `Cache-Control: no-store`; there is
  intentionally no permissive browser CORS policy. Native iOS networking is
  unaffected. Before routing every public request—including root/legal pages,
  `OPTIONS`, metadata, disabled endpoints, and normalized unmatched paths—the historically named
  `APP_ATTEST_CHALLENGE_RATE_LIMIT` first allows at most 60 requests/minute for
  each normalized method/route family plus a route-scoped
  SHA-256 pseudonym derived only from Cloudflare's authenticated client-IP
  header at a Cloudflare location before the relay is
  activated. Missing or malformed headers share one bounded fallback bucket.
  Only requests admitted by that client/fallback bucket consume the separate
  `DEVICE_API_RATE_LIMIT` 300/minute route-wide key for the same normalized family,
  so one client cannot consume more than 60 of that route capacity.
  `DEVICE_MUTATION_RATE_LIMIT` then allows at most 8 requests/minute for each
  mutation family plus SHA-256-derived App Attest key ID and/or bounded APNs token
  during the App Attest rollout. Before challenge-body parsing, the same
  60/minute per-client binding uses the challenge route-scoped pseudonym and
  still runs before the shared 300/minute
  circuit breaker, so one blocked IP cannot drain challenge capacity by
  rotating a proposed key ID. Rate-limit keys are native 60-second edge
  counters and are never written to D1 or application logs. Rate-limit logs
  contain only the route and actor category, never a raw key, token, IP address,
  or client-IP pseudonym. A quota or binding
  failure returns a `429` with `Cache-Control: no-store` and fails the public
  mutation closed. These native counters are per-location and eventually
  consistent, so they are defense in depth alongside the required one-time App
  Attest verification. Do not replace them with a client-shipped static
  secret.
- APNs `BadDeviceToken` is a documented terminal token outcome. The Worker
  conditionally deletes only the exact opaque registration revision sent to
  APNs. Successful deletion removes the invalid device, its orphaned App
  Attest verifier, and active per-token evidence, so later fanout stops without
  degrading readiness. A separate processed-revision fence retains the opaque
  revision, optional SHA-256 token hash, optional opaque App Attest key ID,
  random decision ID, decision kind, replay-blocking flag, and timestamp for
  14 days so a duplicate stale response cannot act on a reincarnated row; it
  never contains the raw APNs token, location, proof, or request body.
  The next client registration can use the existing one-retry key-replacement/
  re-attestation path if the verifier is absent. A same-token refresh serialized
  before the APNs cleanup transaction is preserved but its token hash is
  quarantined across delivery IDs and degrades readiness unless that sent
  revision was already processed. An authenticated same-token renewal
  serialized after that transaction resolves the active quarantine while
  retaining the marker. An APNs acceptance whose D1 success-recording batch
  carries a provider-response timestamp no earlier than existing
  `BadDeviceToken` evidence may resolve it; a later observed rejection remains
  active even if its D1 write serializes first or clocks differ between colos.
  The active hash follows a 90-day last-seen window aligned with stale
  registration cleanup, and its last-seen value is never earlier than the
  preserved registration's update time. Processed fences use the ordinary
  14-day evidence window. If D1 cleanup/evidence persistence is unavailable,
  the bounded Queue attempt may issue APNs again because there is no separate
  cleanup-only work item.
- App Attest proofs, certificates, receipts, APNs tokens, raw locations, and
  assertion bodies are never returned or logged. While a registration is
  active, the database retains only the opaque App Attest key identifier,
  public verification key, Apple receipt, counter, integrity timestamps, and
  any Apple-supplied release category/version needed to prevent replay. The
  verifier pins Apple's public App Attestation trust chain. This is independent
  of the normal public TLS certificate Cloudflare manages for the Worker; no
  private CA or client mTLS certificate is used.
- App Attest keys legitimately rotate after reinstall or device restore. A
  freshly verified production attestation that supplies the exact APNs token
  may atomically rebind that one token and retire its old key record. Assertion
  requests and tokenless deletes cannot transfer another key's subscription;
  if APNs has not supplied the token, use the support deletion path.
