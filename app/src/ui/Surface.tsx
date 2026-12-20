import { Text, View, type JSX } from "nsh";
import { Icon } from "./Icon";
import type { IconName } from "./icons";

/** A raised card: the app's one container surface. */
export function Card(props: { class?: string; children?: JSX.Element; accessibilityLabel?: string }) {
  return (
    <View
      accessibilityLabel={props.accessibilityLabel}
      class={`rounded-(--radius-card) border border-border bg-card p-4 ${props.class ?? ""}`}
    >
      {props.children}
    </View>
  );
}

/** A titled group of rows or cards, with an optional footnote. */
export function Section(props: { title?: string; footnote?: string; class?: string; children?: JSX.Element }) {
  return (
    <View class={`gap-2 ${props.class ?? ""}`}>
      <If when={props.title}>
        <Text role="header" class="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {props.title}
        </Text>
      </If>
      <View class="overflow-hidden rounded-(--radius-card) border border-border bg-card">{props.children}</View>
      <If when={props.footnote}>
        <Text class="px-1 text-xs text-muted-foreground">{props.footnote}</Text>
      </If>
    </View>
  );
}

export type BadgeTone =
  | "normal"
  | "caution"
  | "alert"
  | "training"
  | "muted"
  | "primary"
  | "minor"
  | "moderate"
  | "strong"
  | "severe"
  | "cancelled";

const BADGE: Record<BadgeTone, string> = {
  normal: "bg-status-normal",
  caution: "bg-status-caution",
  alert: "bg-status-alert",
  training: "bg-status-training",
  muted: "bg-status-muted",
  primary: "bg-primary",
  minor: "bg-mag-minor",
  moderate: "bg-mag-moderate",
  strong: "bg-mag-strong",
  severe: "bg-mag-severe",
  cancelled: "bg-status-muted",
};

/** A small filled label. Status is said in words too, never by color alone. */
export function Badge(props: { label: string; tone: BadgeTone; class?: string }) {
  return (
    <View class={`self-start rounded-full px-2 py-0.5 ${BADGE[props.tone]} ${props.class ?? ""}`}>
      <Text class="text-xs font-semibold text-on-status">{props.label}</Text>
    </View>
  );
}

/** The magnitude as a solid square: the number reads first, its band by color and size. */
export function MagnitudeTile(props: { magnitude: number | null; tone: BadgeTone; size?: "md" | "lg" }) {
  const large = () => props.size === "lg";
  return (
    <View
      accessibilityLabel={props.magnitude === null ? "M?" : `M${props.magnitude.toFixed(1)}`}
      class={`items-center justify-center rounded-(--radius) ${BADGE[props.tone]} ${large() ? "size-20" : "size-12"}`}
    >
      <Text class={`font-bold text-on-status ${large() ? "text-3xl" : "text-lg"}`}>
        {props.magnitude === null ? "?" : props.magnitude.toFixed(1)}
      </Text>
    </View>
  );
}

/** A hairline between rows of a Section. */
export function Divider(props: { inset?: boolean }) {
  return <View class={`h-px bg-border ${props.inset ? "ml-4" : ""}`} />;
}

/** What a screen shows when it has nothing to show, and what to do about it. */
export function Empty(props: { icon: IconName; title: string; message?: string; children?: JSX.Element }) {
  return (
    <View class="items-center gap-3 px-6 py-12">
      <View class="size-14 items-center justify-center rounded-full bg-muted">
        <Icon name={props.icon} tone="muted" size="lg" />
      </View>
      <Text role="header" class="text-center text-base font-semibold text-foreground">
        {props.title}
      </Text>
      <If when={props.message}>
        <Text class="max-w-80 text-center text-sm text-muted-foreground">{props.message}</Text>
      </If>
      {props.children}
    </View>
  );
}

/** A label and a value on one line, for details. */
export function Fact(props: { label: string; value: string }) {
  return (
    <View class="flex-row items-center justify-between gap-4 px-4 py-3">
      <Text class="text-sm text-muted-foreground">{props.label}</Text>
      <Text class="shrink text-right text-sm font-medium text-foreground">
        {props.value}
      </Text>
    </View>
  );
}
