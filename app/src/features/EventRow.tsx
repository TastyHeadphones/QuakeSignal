// One earthquake in a list: magnitude tile, place, time, distance and status in words.
import { Text, View } from "nsh";
import { reportStatus, severity, type QuakeEvent } from "../core/feed";
import { distanceKm } from "../core/geo";
import { formatAgo, formatDistance, formatMagnitude, tr } from "../i18n";
import { openEvent } from "../nav";
import { currentTime } from "../store/events";
import { selectedCity } from "../store/settings";
import { Badge, MagnitudeTile, Pressable, type BadgeTone } from "../ui";

export const STATUS_TONE: Record<ReturnType<typeof reportStatus>, BadgeTone> = {
  preliminary: "primary",
  final: "normal",
  cancelled: "muted",
  training: "training",
};

/** A row of a List: reads its item where used, keeps no state (cells are reused). */
export function EventRow(props: { event: () => QuakeEvent }) {
  const event = () => props.event();
  const status = () => reportStatus(event());
  const distance = () => distanceKm(event(), selectedCity());
  const label = () =>
    `${formatMagnitude(event().magnitude)} ${event().hypocenter}, ${tr(`status.${status()}`)}, ${formatAgo(
      event().originTimeUtc,
      currentTime(),
    )}`;
  return (
    <Pressable onPress={() => openEvent(event().id)} accessibilityLabel={label()} class="px-4 py-3">
      <View class="flex-row items-center gap-3">
        <MagnitudeTile magnitude={event().magnitude} tone={severity(event())} />
        <View class="flex-1 gap-1">
          <Text numberOfLines={1} class="text-base font-semibold text-foreground">
            {event().hypocenter}
          </Text>
          <Text numberOfLines={1} class="text-sm text-muted-foreground">
            {`${formatAgo(event().originTimeUtc, currentTime())} · ${tr(`source.${event().sourceId}`)}`}
          </Text>
        </View>
        <View class="items-end gap-1">
          <Badge label={tr(`status.${status()}`)} tone={STATUS_TONE[status()]} />
          <If when={distance() !== null}>
            <Text class="text-xs text-muted-foreground">{formatDistance(distance())}</Text>
          </If>
        </View>
      </View>
    </Pressable>
  );
}
