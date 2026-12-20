import { Text, type JSX } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Icon, type IconTone } from "./Icon";
import type { IconName } from "./icons";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "onTakeover";

const SURFACE: Record<ButtonVariant, string> = {
  primary: "bg-primary hover:opacity-90",
  secondary: "bg-secondary hover:bg-accent",
  ghost: "bg-transparent hover:bg-wash",
  danger: "bg-destructive hover:opacity-90",
  onTakeover: "bg-takeover-foreground hover:opacity-90",
};

const LABEL: Record<ButtonVariant, string> = {
  primary: "text-primary-foreground",
  secondary: "text-secondary-foreground",
  ghost: "text-primary",
  danger: "text-destructive-foreground",
  onTakeover: "text-takeover",
};

const ICON_TONE: Record<ButtonVariant, IconTone> = {
  primary: "onPrimary",
  secondary: "foreground",
  ghost: "primary",
  danger: "onStatus",
  onTakeover: "alert",
};

const SIZE = {
  md: "min-h-11 px-4 gap-2 rounded-(--radius-control)",
  lg: "min-h-12 px-5 gap-2.5 rounded-(--radius)",
  sm: "min-h-8 px-3 gap-1.5 rounded-(--radius-control)",
} as const;

/** The app's button: a variant, a size, an optional icon. Its look and press feedback live here. */
export function Button(props: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: keyof typeof SIZE;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  accessibilityHint?: string;
  class?: string;
}) {
  const variant = () => props.variant ?? "primary";
  return (
    <BaseButton
      onPress={props.onPress}
      disabled={props.disabled}
      busy={props.busy}
      accessibilityHint={props.accessibilityHint}
      class={`flex-row items-center justify-center transition-transform duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40 ${SURFACE[variant()]} ${SIZE[props.size ?? "md"]} ${props.class ?? ""}`}
    >
      <If when={props.icon}>{(name) => <Icon name={name()} tone={ICON_TONE[variant()]} size="sm" />}</If>
      <Text class={`text-base font-semibold ${LABEL[variant()]}`}>{props.label}</Text>
    </BaseButton>
  );
}

/** An icon-only button; `label` is what screen readers say. */
export function IconButton(props: { icon: IconName; label: string; onPress: () => void; tone?: IconTone; class?: string }) {
  return (
    <BaseButton
      onPress={props.onPress}
      accessibilityLabel={props.label}
      hitSlop={6}
      class={`size-10 items-center justify-center rounded-full transition-transform duration-150 hover:bg-wash active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-ring ${props.class ?? ""}`}
    >
      <Icon name={props.icon} tone={props.tone ?? "foreground"} />
    </BaseButton>
  );
}

/** A pressable surface around arbitrary content: a list row, a card. */
export function Pressable(props: {
  onPress: () => void;
  accessibilityLabel?: string;
  selected?: boolean;
  class?: string;
  children?: JSX.Element;
}) {
  return (
    <BaseButton
      onPress={props.onPress}
      selected={props.selected}
      accessibilityLabel={props.accessibilityLabel}
      class={`transition-colors duration-150 hover:bg-wash active:bg-wash focus-visible:ring-2 focus-visible:ring-ring ${props.class ?? ""}`}
    >
      {props.children}
    </BaseButton>
  );
}
