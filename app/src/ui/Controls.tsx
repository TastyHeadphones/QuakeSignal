import { Text, View, type JSX } from "nsh";
import { Button as BaseButton, Select, Slider, Switch, Toggle, ToggleGroup } from "nsh/base";
import { Icon } from "./Icon";
import type { IconName } from "./icons";

/** A row with a label, an optional description, and a switch at its end. */
export function SwitchRow(props: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Switch
      checked={props.checked}
      disabled={props.disabled}
      onChange={({ checked }) => props.onChange(checked)}
      accessibilityLabel={props.label}
      class="min-h-12 flex-row-reverse items-center justify-between gap-4 px-4 py-2.5 disabled:opacity-50"
      trackClass="w-12 rounded-full bg-input p-0.5 transition-colors duration-150 checked:bg-status-normal"
      thumbClass="size-6 rounded-full bg-card shadow-sm transition-transform duration-200 checked:translate-x-5"
    >
      <View class="flex-1 gap-0.5">
        <Text class="text-base text-foreground">{props.label}</Text>
        <If when={props.description}>
          <Text class="text-xs text-muted-foreground">{props.description}</Text>
        </If>
      </View>
    </Switch>
  );
}

/** A row that opens a list of choices: a popup on desktops, a sheet on phones. */
export function SelectRow(props: {
  label: string;
  value: string | null;
  items: { value: string; title: string }[];
  placeholder: string;
  onChange: (value: string) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
}) {
  const title = () => props.items.find((item) => item.value === props.value)?.title;
  return (
    <Select
      items={props.items}
      value={props.value}
      onChange={({ value }) => value !== null && props.onChange(value)}
      accessibilityLabel={props.label}
      placeholder={props.placeholder}
      searchable={props.searchable}
      searchPlaceholder={props.searchPlaceholder}
      searchAccessibilityLabel={props.searchPlaceholder}
      offset={4}
      align="end"
      popupClass="max-h-96 min-w-56 rounded-(--radius) border border-border bg-popover p-1 shadow-lg"
      backdropClass="bg-black/40"
      listClass="max-h-80"
      itemClass="rounded-(--radius-control) px-3 py-2 text-sm text-popover-foreground focus:bg-accent selected:font-semibold selected:text-primary"
      searchClass="m-1 rounded-(--radius-control) border border-input px-3 py-2 text-sm text-foreground"
      trigger={
        <View class="min-h-12 flex-row items-center justify-between gap-4 px-4 py-2.5 hover:bg-wash active:bg-wash">
          <Text class="text-base text-foreground">{props.label}</Text>
          <View class="flex-row items-center gap-1">
            <Text class={`text-base ${title() ? "text-muted-foreground" : "text-primary"}`}>
              {title() ?? props.placeholder}
            </Text>
            <Icon name="chevronDown" tone="muted" size="sm" />
          </View>
        </View>
      }
    />
  );
}

/** A labelled slider with its value shown as text. */
export function SliderRow(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <View class="gap-2 px-4 py-3">
      <View class="flex-row items-center justify-between">
        <Text class="text-base text-foreground">{props.label}</Text>
        <Text class="text-base font-semibold text-primary">{props.format(props.value)}</Text>
      </View>
      <Slider
        value={props.value}
        min={props.min}
        max={props.max}
        step={props.step}
        onChange={({ value }) => props.onChange(value as number)}
        accessibilityLabel={props.label}
        trackClass="h-8 justify-center"
        indicatorClass="h-1.5 rounded-full bg-input"
        rangeClass="h-1.5 rounded-full bg-primary"
        thumbClass="size-6 rounded-full border border-border bg-card shadow-md focus-visible:ring-2 focus-visible:ring-ring"
      />
    </View>
  );
}

/** A segmented control: one value of a few, joined toggles. */
export function Segmented<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; title: string }[];
  onChange: (value: T) => void;
  class?: string;
}) {
  return (
    <ToggleGroup
      axis="horizontal"
      class={`flex-row rounded-(--radius-control) bg-muted p-1 ${props.class ?? ""}`}
    >
      <Each of={props.options} key={(option) => option.value}>
        {(option) => (
          <Toggle
            pressed={props.value === option().value}
            onChange={() => props.onChange(option().value)}
            class="min-h-9 flex-1 items-center justify-center rounded-(--radius-control) px-3 transition-colors duration-150 hover:bg-wash aria-pressed:bg-card aria-pressed:shadow-sm focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Text
              class={`text-sm ${props.value === option().value ? "font-semibold text-foreground" : "text-muted-foreground"}`}
            >
              {option().title}
            </Text>
          </Toggle>
        )}
      </Each>
    </ToggleGroup>
  );
}

/** A navigation row: icon, title, optional detail and a chevron. */
export function NavRow(props: {
  icon?: IconName;
  title: string;
  detail?: string;
  onPress: () => void;
  trailing?: JSX.Element;
}) {
  return (
    <BaseButton
      onPress={props.onPress}
      class="min-h-12 flex-row items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-wash active:bg-wash focus-visible:ring-2 focus-visible:ring-ring"
    >
      <If when={props.icon}>
        {(name) => (
          <View class="size-8 items-center justify-center rounded-(--radius-control) bg-accent">
            <Icon name={name()} tone="primary" size="sm" />
          </View>
        )}
      </If>
      <View class="flex-1 gap-0.5">
        <Text class="text-base text-foreground">{props.title}</Text>
        <If when={props.detail}>
          <Text class="text-xs text-muted-foreground">{props.detail}</Text>
        </If>
      </View>
      {props.trailing}
      <Icon name="chevronRight" tone="muted" size="sm" />
    </BaseButton>
  );
}
