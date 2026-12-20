// Reports: every event, newest first, filtered by kind, magnitude and the user's area.
import { computed, List, platform, signal, Text, View } from "nsh";
import { distanceKm } from "../core/geo";
import { EventRow } from "../features/EventRow";
import { tr } from "../i18n";
import { allEvents } from "../store/events";
import { historyStatus, loadHistory } from "../store/live";
import { selectedCity, settings } from "../store/settings";
import { Empty, Segmented } from "../ui";

type Kind = "all" | "eew" | "report";
type Floor = "0" | "3" | "4" | "5";
type Area = "all" | "nearby";

// Module-level, so the filters stay as the user left them across sections.
const kind = signal<Kind>("all");
const floor = signal<Floor>("0");
const area = signal<Area>("all");

export function Reports() {
  const filtered = computed(() => {
    const city = selectedCity();
    const radius = settings().radiusKm;
    const min = Number(floor());
    return allEvents().filter((event) => {
      if (kind() !== "all" && event.kind !== kind()) return false;
      if ((event.magnitude ?? 0) < min) return false;
      if (area() === "nearby" && city) {
        const distance = distanceKm(event, city);
        if (distance === null || distance > radius) return false;
      }
      return true;
    });
  });
  const refreshing = () => historyStatus() === "loading";

  return (
    <View class="flex-1">
      <View class={`gap-2 border-b border-border px-4 py-3 ${platform.desktop ? "max-w-3xl w-full self-center" : ""}`}>
        <Segmented
          label={tr("reports.kind")}
          value={kind()}
          onChange={kind.set}
          options={[
            { value: "all", title: tr("reports.all") },
            { value: "eew", title: tr("reports.warnings") },
            { value: "report", title: tr("reports.reports") },
          ]}
        />
        <View class="flex-row gap-2">
          <Segmented
            class="flex-1"
            label={tr("reports.magnitude")}
            value={floor()}
            onChange={floor.set}
            options={[
              { value: "0", title: tr("reports.anyMagnitude") },
              { value: "3", title: "M3+" },
              { value: "4", title: "M4+" },
              { value: "5", title: "M5+" },
            ]}
          />
          <If when={selectedCity()}>
            <Segmented
              label={tr("reports.area")}
              value={area()}
              onChange={area.set}
              options={[
                { value: "all", title: tr("reports.everywhere") },
                { value: "nearby", title: tr("reports.nearby") },
              ]}
            />
          </If>
        </View>
        <Text class="text-xs text-muted-foreground">{tr("reports.count", { count: filtered().length })}</Text>
      </View>
      <If
        when={filtered().length}
        else={<Empty icon="list" title={tr("reports.emptyTitle")} message={tr("reports.emptyBody")} />}
      >
        <List
          each={filtered()}
          keyExtractor={(event) => event.id}
          estimatedItemSize={72}
          refreshing={refreshing()}
          onRefresh={() => void loadHistory()}
          class={`flex-1 ${platform.desktop ? "max-w-3xl w-full self-center" : ""}`}
        >
          {(event) => (
            <View class="border-b border-border">
              <EventRow event={event} />
            </View>
          )}
        </List>
      </If>
    </View>
  );
}
