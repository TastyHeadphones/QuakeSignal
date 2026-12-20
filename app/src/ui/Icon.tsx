import { Image } from "nsh";
import { iconUri, type IconName } from "./icons";

export type IconTone =
  | "foreground"
  | "muted"
  | "primary"
  | "onPrimary"
  | "normal"
  | "caution"
  | "alert"
  | "training"
  | "onStatus"
  | "takeover";

// Static class names, so the build sees every one of them.
const TONES: Record<IconTone, string> = {
  foreground: "tint-foreground",
  muted: "tint-muted-foreground",
  primary: "tint-primary",
  onPrimary: "tint-primary-foreground",
  normal: "tint-status-normal",
  caution: "tint-status-caution",
  alert: "tint-status-alert",
  training: "tint-status-training",
  onStatus: "tint-on-status",
  takeover: "tint-takeover-foreground",
};

const SIZES = { sm: "size-4", md: "size-5", lg: "size-6", xl: "size-8" } as const;

/** A Lucide icon, tinted from the theme. Decorative unless given a label. */
export function Icon(props: { name: IconName; tone?: IconTone; size?: keyof typeof SIZES; label?: string }) {
  return (
    <Image
      src={iconUri(props.name)}
      class={`${SIZES[props.size ?? "md"]} ${TONES[props.tone ?? "foreground"]}`}
      accessibilityLabel={props.label}
    />
  );
}
