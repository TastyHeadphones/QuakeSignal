// One earthquake: what, where, how strong, how far, and how the report changed.
import { Text, View } from "nsh";
import { reportStatus, severity } from "../core/feed";
import { bearing, distanceKm } from "../core/geo";
import { RadarPlot } from "../features/Charts";
import { STATUS_TONE } from "../features/EventRow";
import { formatDateTime, formatDistance, formatMagnitude, tr } from "../i18n";
import { nav } from "../nav";
import { eventById } from "../store/events";
import { selectedCity, settings } from "../store/settings";
import { Badge, Card, Divider, Empty, Fact, MagnitudeTile, Page, Section } from "../ui";

export function EventDetail(props: { id: string }) {
  // A closure: it follows the store as new revisions of this event arrive.
  const event = () => eventById(props.id);
  return (
    <Page title={tr("detail.title")} onBack={() => nav.pop()} backLabel={tr("common.back")}>
      <If when={event()} else={<Empty icon="info" title={tr("detail.missing")} />}>
        {(quake) => (
          <View class="gap-5">
            <Card class="gap-4">
              <View class="flex-row items-center gap-4">
                <MagnitudeTile magnitude={quake().magnitude} tone={severity(quake())} size="lg" />
                <View class="flex-1 gap-1.5">
                  <Text role="header" class="text-xl font-bold text-foreground">
                    {quake().hypocenter}
                  </Text>
                  <View class="flex-row flex-wrap gap-2">
                    <Badge label={tr(`status.${reportStatus(quake())}`)} tone={STATUS_TONE[reportStatus(quake())]} />
                    <Badge label={tr(`kind.${quake().kind}`)} tone="primary" />
                  </View>
                </View>
              </View>
              <If when={quake().isCancel}>
                <Text class="text-sm text-muted-foreground">{tr("detail.cancelledNote")}</Text>
              </If>
              <If when={quake().tsunami}>
                <Text class="text-sm font-medium text-foreground">{quake().tsunami}</Text>
              </If>
            </Card>

            <Section title={tr("detail.facts")}>
              <Fact label={tr("detail.magnitude")} value={formatMagnitude(quake().magnitude)} />
              <Divider inset />
              <Fact label={tr("detail.intensity")} value={quake().maxIntensity ?? "—"} />
              <Divider inset />
              <Fact
                label={tr("detail.depth")}
                value={quake().depth === null ? "—" : tr("unit.km", { value: quake().depth! })}
              />
              <Divider inset />
              <Fact label={tr("detail.origin")} value={formatDateTime(quake().originTimeUtc)} />
              <Divider inset />
              <Fact label={tr("detail.reported")} value={formatDateTime(quake().reportTimeUtc)} />
              <Divider inset />
              <Fact
                label={tr("detail.coordinates")}
                value={
                  quake().latitude === null || quake().longitude === null
                    ? "—"
                    : `${quake().latitude!.toFixed(2)}°, ${quake().longitude!.toFixed(2)}°`
                }
              />
              <If when={selectedCity()}>
                {(city) => (
                  <View>
                    <Divider inset />
                    <Fact
                      label={tr("detail.distance")}
                      value={`${formatDistance(distanceKm(quake(), city()))}${
                        bearing(city(), quake()) ? ` ${tr(`compass.${bearing(city(), quake())}`)}` : ""
                      }`}
                    />
                  </View>
                )}
              </If>
              <Divider inset />
              <Fact label={tr("detail.source")} value={tr(`source.${quake().sourceId}`)} />
            </Section>

            <If when={quake().latitude !== null}>
              <Card>
                <RadarPlot
                  city={selectedCity()}
                  radiusKm={settings().radiusKm}
                  events={[quake()]}
                  activeIds={[]}
                  accessibilityLabel={tr("detail.plotLabel")}
                />
              </Card>
            </If>

            <Section title={tr("detail.timeline")}>
              <Each of={[...quake().revisions].reverse()} key={(revision) => `${revision.serial}-${revision.status}`}>
                {(revision, index) => (
                  <View>
                    <If when={index() > 0}>
                      <Divider inset />
                    </If>
                    <View class="flex-row items-center gap-3 px-4 py-3">
                      <View class={`size-2.5 rounded-full ${index() === 0 ? "bg-primary" : "bg-status-muted"}`} />
                      <View class="flex-1 gap-0.5">
                        <Text class="text-sm font-medium text-foreground">
                          {tr("detail.revision", { serial: revision().serial })}
                        </Text>
                        <Text class="text-xs text-muted-foreground">{formatDateTime(revision().reportTimeUtc)}</Text>
                      </View>
                      <Text class="text-sm text-foreground">{formatMagnitude(revision().magnitude)}</Text>
                      <Badge label={tr(`status.${revision().status}`)} tone={STATUS_TONE[revision().status]} />
                    </View>
                  </View>
                )}
              </Each>
            </Section>
            <Text class="px-1 text-xs text-muted-foreground">{tr("disclaimer.short")}</Text>
          </View>
        )}
      </If>
    </Page>
  );
}
