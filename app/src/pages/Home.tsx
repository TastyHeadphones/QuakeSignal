// Home: one answer first (is anything happening near me?), then the latest event.
import { Text, View } from "nsh";
import { reportStatus, severity } from "../core/feed";
import { bearing, cityName, distanceKm } from "../core/geo";
import { color, SeismicTrace } from "../features/Charts";
import { EventRow, STATUS_TONE } from "../features/EventRow";
import { formatAgo, formatDistance, formatMagnitude, language, tr } from "../i18n";
import { openEvent, showSection } from "../nav";
import { activeWarnings, allEvents, currentTime, homeStatus, nearbyEvents, type HomeStatus } from "../store/events";
import { feedState, historyStatus, lastUpdate, reconnect } from "../store/live";
import { selectedCity, settings } from "../store/settings";
import { Badge, Button, Card, Empty, Icon, MagnitudeTile, Pressable, Section, type BadgeTone, type IconTone } from "../ui";

const STATUS_BADGE: Record<HomeStatus, BadgeTone> = {
  normal: "normal",
  caution: "caution",
  alert: "alert",
  training: "training",
};
const STATUS_ICON: Record<HomeStatus, IconTone> = {
  normal: "normal",
  caution: "caution",
  alert: "alert",
  training: "training",
};
const STATUS_TRACE: Record<HomeStatus, string> = {
  normal: "status-normal",
  caution: "status-caution",
  alert: "status-alert",
  training: "status-training",
};

function StatusHero() {
  const status = () => homeStatus();
  const city = () => selectedCity();
  const latest = () => nearbyEvents()[0];
  return (
    <Card class="gap-4 p-5" accessibilityLabel={`${tr(`home.status.${status()}.title`)}. ${tr(`home.status.${status()}.body`)}`}>
      <View class="flex-row items-center justify-between">
        <View class="flex-row items-center gap-2">
          <Icon name="pin" tone="muted" size="sm" />
          <Text class="text-sm text-muted-foreground">
            {city() ? cityName(city()!, language()) : tr("home.noCity")}
          </Text>
        </View>
        <Badge label={tr(`home.status.${status()}.badge`)} tone={STATUS_BADGE[status()]} />
      </View>
      <View class="flex-row items-center gap-3">
        <View class="size-12 items-center justify-center rounded-full bg-muted">
          <Icon name={status() === "normal" ? "check" : "alert"} tone={STATUS_ICON[status()]} size="lg" />
        </View>
        <View class="flex-1 gap-1">
          <Text role="header" class="text-2xl font-bold text-foreground">
            {tr(`home.status.${status()}.title`)}
          </Text>
          <Text class="text-sm text-muted-foreground">{tr(`home.status.${status()}.body`)}</Text>
        </View>
      </View>
      <View class="gap-1">
        <SeismicTrace
          events={nearbyEvents()}
          now={currentTime()}
          tone={color(STATUS_TRACE[status()])}
          accessibilityLabel={tr("home.traceLabel", { count: nearbyEvents().length })}
        />
        <View class="flex-row justify-between">
          <Text class="text-xs text-muted-foreground">{tr("home.trace48h")}</Text>
          <Text class="text-xs text-muted-foreground">{tr("time.now")}</Text>
        </View>
      </View>
      <If when={!city()}>
        <Button
          label={tr("home.chooseCity")}
          icon="pin"
          variant="secondary"
          onPress={() => showSection("settings")}
        />
      </If>
      <If when={latest() && !activeWarnings().length}>
        <Text class="text-xs text-muted-foreground">
          {tr("home.lastNearby", { time: formatAgo(latest()?.originTimeUtc ?? null, currentTime()) })}
        </Text>
      </If>
    </Card>
  );
}

function ActiveWarningCard() {
  const warning = () => activeWarnings()[0];
  return (
    <If when={warning()}>
      {(event) => (
        <Pressable
          onPress={() => openEvent(event().id)}
          accessibilityLabel={`${tr("home.activeWarning")}: ${event().hypocenter} ${formatMagnitude(event().magnitude)}`}
          class="rounded-(--radius-card) bg-status-alert p-5"
        >
          <View class="flex-row items-center gap-4">
            <View class="flex-1 gap-1">
              <Text class="text-xs font-semibold uppercase tracking-wider text-on-status">{tr("home.activeWarning")}</Text>
              <Text class="text-xl font-bold text-on-status">{event().hypocenter}</Text>
              <Text class="text-sm text-on-status">
                {`${formatMagnitude(event().magnitude)} · ${tr("detail.intensity")} ${event().maxIntensity ?? "—"}`}
              </Text>
            </View>
            <Icon name="chevronRight" tone="onStatus" />
          </View>
        </Pressable>
      )}
    </If>
  );
}

function LatestCard() {
  const event = () => allEvents()[0];
  const city = () => selectedCity();
  return (
    <If when={event()}>
      {(latest) => (
        <Pressable
          onPress={() => openEvent(latest().id)}
          accessibilityLabel={`${tr("home.latest")}: ${latest().hypocenter} ${formatMagnitude(latest().magnitude)}`}
          class="rounded-(--radius-card) border border-border bg-card p-5"
        >
          <View class="gap-4">
            <View class="flex-row items-center justify-between">
              <Text class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{tr("home.latest")}</Text>
              <Badge label={tr(`status.${reportStatus(latest())}`)} tone={STATUS_TONE[reportStatus(latest())]} />
            </View>
            <View class="flex-row items-center gap-4">
              <MagnitudeTile magnitude={latest().magnitude} tone={severity(latest())} size="lg" />
              <View class="flex-1 gap-1">
                <Text class="text-xl font-bold text-foreground">{latest().hypocenter}</Text>
                <Text class="text-sm text-muted-foreground">
                  {`${formatAgo(latest().originTimeUtc, currentTime())} · ${tr(`source.${latest().sourceId}`)}`}
                </Text>
              </View>
            </View>
            <View class="flex-row gap-2">
              <Stat label={tr("detail.intensity")} value={latest().maxIntensity ?? "—"} />
              <Stat label={tr("detail.depth")} value={latest().depth === null ? "—" : tr("unit.km", { value: latest().depth! })} />
              <Stat
                label={tr("detail.distance")}
                value={
                  city()
                    ? `${formatDistance(distanceKm(latest(), city()))} ${bearing(city()!, latest()) ? tr(`compass.${bearing(city()!, latest())}`) : ""}`
                    : "—"
                }
              />
            </View>
          </View>
        </Pressable>
      )}
    </If>
  );
}

function Stat(props: { label: string; value: string }) {
  return (
    <View class="flex-1 gap-0.5 rounded-(--radius) bg-muted px-3 py-2">
      <Text class="text-xs text-muted-foreground">{props.label}</Text>
      <Text numberOfLines={1} class="text-base font-semibold text-foreground">
        {props.value}
      </Text>
    </View>
  );
}

function FeedStatus() {
  return (
    <View class="flex-row items-center justify-between gap-3 px-1">
      <View class="flex-row items-center gap-2">
        <View
          class={`size-2 rounded-full ${
            feedState() === "live" ? "bg-status-normal" : feedState() === "connecting" ? "bg-status-caution" : "bg-status-muted"
          }`}
        />
        <Text class="text-xs text-muted-foreground">
          {lastUpdate()
            ? tr(`feed.${feedState()}`) + " · " + tr("feed.updated", { time: formatAgo(new Date(lastUpdate()!).toISOString(), currentTime()) })
            : tr(`feed.${feedState()}`)}
        </Text>
      </View>
      <If when={feedState() === "offline"}>
        <Button label={tr("feed.retry")} variant="ghost" size="sm" icon="refresh" onPress={reconnect} />
      </If>
    </View>
  );
}

export function Home() {
  const recent = () => nearbyEvents().slice(0, 5);
  return (
    <View class="gap-5">
      <ActiveWarningCard />
      <StatusHero />
      <LatestCard />
      <Section title={settings().cityId ? tr("home.nearbyRecent") : tr("home.recent")}>
        <If
          when={recent().length}
          else={
            <Empty
              icon={historyStatus() === "failed" ? "offline" : "waves"}
              title={historyStatus() === "loading" ? tr("home.loading") : historyStatus() === "failed" ? tr("home.failed") : tr("home.quiet")}
              message={historyStatus() === "failed" ? tr("home.failedBody") : undefined}
            />
          }
        >
          <Each of={recent()} key={(event) => event.id}>
            {(event) => <EventRow event={event} />}
          </Each>
        </If>
      </Section>
      <FeedStatus />
      <Text class="px-1 text-xs text-muted-foreground">{tr("disclaimer.short")}</Text>
    </View>
  );
}
