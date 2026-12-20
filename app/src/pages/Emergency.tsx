// The emergency takeover: one fresh warning near you, what to do now, and the countdown estimate.
import { computed, effect, signal, Text, View } from "nsh";
import { bearing, distanceKm, secondsUntilShaking } from "../core/geo";
import { formatDistance, formatMagnitude, tr } from "../i18n";
import { openEvent } from "../nav";
import { dismissEmergency, emergency } from "../store/alerts";
import { eventById } from "../store/events";
import { selectedCity } from "../store/settings";
import { Button, Icon, Takeover } from "../ui";

export function EmergencyTakeover() {
  const event = computed(() => {
    const id = emergency();
    return id ? eventById(id) : undefined;
  });
  const training = () => event()?.isTraining ?? false;
  // A one-second clock of its own while the takeover shows, so the countdown ticks.
  const tick = signal(Date.now());
  effect(() => {
    if (!event()) return;
    tick.set(Date.now());
    const timer = setInterval(() => tick.set(Date.now()), 1000);
    return () => clearInterval(timer);
  });
  const seconds = () => {
    const quake = event();
    return quake ? secondsUntilShaking(quake, selectedCity(), tick()) : null;
  };
  return (
    <Takeover
      open={!!event()}
      training={training()}
      label={training() ? tr("emergency.trainingTitle") : tr("emergency.title")}
      onDismiss={dismissEmergency}
    >
      <If when={event()}>
        {(quake) => (
          <View class="flex-1 gap-6">
            <View class="flex-row items-center gap-3">
              <Icon name="alert" tone="takeover" size="xl" />
              <Text role="header" class="flex-1 text-2xl font-black uppercase tracking-wide text-takeover-foreground">
                {training() ? tr("emergency.trainingTitle") : tr("emergency.title")}
              </Text>
            </View>
            <View class="gap-1">
              <Text class="text-4xl font-black text-takeover-foreground">{tr("guide.dropCover")}</Text>
              <Text class="text-lg text-takeover-foreground">{tr("emergency.action")}</Text>
            </View>
            <View class="gap-3 rounded-(--radius-card) bg-black/20 p-5">
              <Text class="text-xl font-bold text-takeover-foreground">{quake().hypocenter}</Text>
              <View class="flex-row flex-wrap gap-x-6 gap-y-2">
                <Metric label={tr("detail.magnitude")} value={formatMagnitude(quake().magnitude)} />
                <Metric label={tr("detail.intensity")} value={quake().maxIntensity ?? "—"} />
                <If when={selectedCity()}>
                  {(city) => (
                    <Metric
                      label={tr("detail.distance")}
                      value={`${formatDistance(distanceKm(quake(), city()))} ${
                        bearing(city(), quake()) ? tr(`compass.${bearing(city(), quake())}`) : ""
                      }`}
                    />
                  )}
                </If>
              </View>
              <If when={seconds() !== null}>
                <Text class="text-base font-semibold text-takeover-foreground">
                  {seconds()! > 0 ? tr("emergency.arrival", { seconds: seconds()! }) : tr("emergency.arrived")}
                </Text>
              </If>
            </View>
            <Text class="text-sm text-takeover-foreground">{tr("emergency.disclaimer")}</Text>
            <View class="gap-3">
              <Button label={tr("emergency.dismiss")} variant="onTakeover" size="lg" onPress={dismissEmergency} />
              <Button
                label={tr("emergency.details")}
                variant="secondary"
                size="lg"
                onPress={() => {
                  const id = quake().id;
                  dismissEmergency();
                  openEvent(id);
                }}
              />
            </View>
          </View>
        )}
      </If>
    </Takeover>
  );
}

function Metric(props: { label: string; value: string }) {
  return (
    <View class="gap-0.5">
      <Text class="text-xs uppercase tracking-wider text-takeover-foreground opacity-80">{props.label}</Text>
      <Text class="text-2xl font-bold text-takeover-foreground">{props.value}</Text>
    </View>
  );
}
