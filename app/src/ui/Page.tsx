import { platform, Scroll, Text, View, type JSX } from "nsh";
import { Dialog, Input, NavPage } from "nsh/base";
import { IconButton } from "./Button";

/**
 * A page of the navigation stack: `title` feeds the system header on iOS and
 * Android, `header` draws the desktop and web one (with Back when `onBack`).
 */
export function Page(props: {
  title: string;
  onBack?: () => void;
  backLabel?: string;
  actions?: JSX.Element;
  scroll?: boolean;
  children?: JSX.Element;
}) {
  const header = (
    <View class="h-14 flex-row items-center gap-2 border-b border-border bg-background px-4">
      <If when={props.onBack}>
        <IconButton icon="chevronLeft" label={props.backLabel ?? "Back"} onPress={() => props.onBack?.()} />
      </If>
      <Text role="header" class="flex-1 text-lg font-semibold text-foreground">
        {props.title}
      </Text>
      {props.actions}
    </View>
  );
  return (
    <NavPage title={props.title} header={header}>
      <If
        when={props.scroll === false}
        else={
          <Scroll class="flex-1 bg-background" contentClass="pb-[env(safe-area-inset-bottom)]">
            <View class={`w-full gap-5 self-center p-4 ${platform.desktop ? "max-w-3xl py-6" : ""}`}>{props.children}</View>
          </Scroll>
        }
      >
        {/* A list scrolls itself: it needs a bounded height, not a scroll view around it. */}
        <View class="flex-1 bg-background">{props.children}</View>
      </If>
    </NavPage>
  );
}

/** A full-screen surface for an emergency: it takes the focus and stays until dismissed. */
export function Takeover(props: {
  open: boolean;
  training: boolean;
  label: string;
  onDismiss: () => void;
  children?: JSX.Element;
}) {
  return (
    <Dialog
      open={props.open}
      onOpenChange={(event) => !event.open && props.onDismiss()}
      accessibilityLabel={props.label}
      role="alertdialog"
      closeOnBackdropPress={false}
      class={`absolute inset-0 ${props.training ? "bg-takeover-training" : "bg-takeover"}`}
      backdropClass="bg-black/60"
    >
      <Scroll class="flex-1" contentClass="min-h-full pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <View class="w-full max-w-xl flex-1 gap-6 self-center p-6">{props.children}</View>
      </Scroll>
    </Dialog>
  );
}

/** A labelled text field: the label shows above and is the input's accessible name. */
export function Field(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "phone-pad";
  help?: string;
}) {
  return (
    <View class="gap-1.5 px-4 py-3">
      <Text class="text-sm font-medium text-foreground">{props.label}</Text>
      <Input
        value={props.value}
        onChange={({ value }) => props.onChange(value)}
        placeholder={props.placeholder}
        keyboardType={props.keyboardType}
        accessibilityLabel={props.label}
        class="h-11 rounded-(--radius-control) border border-input bg-background px-3 text-base text-foreground focus-visible:border-ring"
      />
      <If when={props.help}>
        <Text class="text-xs text-muted-foreground">{props.help}</Text>
      </If>
    </View>
  );
}
