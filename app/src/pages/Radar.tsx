// Radar: where recent epicenters lie relative to the user's city, at true distance and bearing.
import { platform, Text, View } from "nsh";
import { cityName } from "../core/geo";
import { RadarPlot } from "../features/Charts";
import { EventRow } from "../features/EventRow";
import { language, tr } from "../i18n";
import { showSection } from "../nav";
import { activeWarnings, allEvents, nearbyEvents } from "../store/events";
import { selectedCity, settings } from "../store/settings";
import { Badge, Button, Card, Section } from "../ui";

function Legend() {
  return (
    <View class="flex-row flex-wrap gap-2">
      <Badge label={tr("radar.legend.minor")} tone="minor" />
      <Badge label={tr("radar.legend.moderate")} tone="moderate" />
      <Badge label={tr("radar.legend.strong")} tone="strong" />
      <Badge label={tr("radar.legend.severe")} tone="severe" />
    </View>
  );
}

export function Radar() {
  const city = () => selectedCity();
  const inRadius = () => nearbyEvents().slice(0, 8);
  return (
    <View class={`gap-5 ${platform.desktop ? "flex-row items-start" : ""}`}>
      <Card class={`gap-4 ${platform.desktop ? "flex-1" : ""}`}>
        <View class="gap-1">
          <Text role="header" class="text-lg font-semibold text-foreground">
            {city() ? tr("radar.around", { city: cityName(city()!, language()) }) : tr("radar.region")}
          </Text>
          <Text class="text-sm text-muted-foreground">
            {city() ? tr("radar.radiusNote", { radius: settings().radiusKm }) : tr("radar.noCity")}
          </Text>
        </View>
        <RadarPlot
          city={city()}
          radiusKm={settings().radiusKm}
          events={allEvents()}
          activeIds={activeWarnings().map((event) => event.id)}
          accessibilityLabel={tr("radar.label", { count: allEvents().length })}
        />
        <Legend />
        <If when={!city()}>
          <Button label={tr("home.chooseCity")} icon="pin" variant="secondary" onPress={() => showSection("settings")} />
        </If>
      </Card>
      <Section title={tr("radar.inRadius")} class={platform.desktop ? "w-80" : ""}>
        <If when={inRadius().length} else={<Text class="p-4 text-sm text-muted-foreground">{tr("radar.none")}</Text>}>
          <Each of={inRadius()} key={(event) => event.id}>
            {(event) => <EventRow event={event} />}
          </Each>
        </If>
      </Section>
    </View>
  );
}
