// The app shell: sections in a tab bar on phones and a sidebar on desktops and the web,
// one navigation stack for pages pushed above them, and the emergency takeover on top.
import { effect, platform, Text, View } from "nsh";
import { NavStack, Tab, Tabs } from "nsh/base";
import { Icon as TabIcon, TabBar } from "nsh/mobile";
import { tr } from "./i18n";
import { currentSection, nav, SECTIONS, showSection, openEvent, type Section } from "./nav";
import { About } from "./pages/About";
import { EmergencyTakeover } from "./pages/Emergency";
import { EventDetail } from "./pages/EventDetail";
import { FamilyPage, Guide, GuideTopicPage } from "./pages/Guide";
import { Home } from "./pages/Home";
import { Radar } from "./pages/Radar";
import { Reports } from "./pages/Reports";
import { Settings } from "./pages/Settings";
import { consumePressedNotification, pressedNotification } from "./store/alerts";
import { homeStatus } from "./store/events";
import { feedState } from "./store/live";
import { ICONS, Icon, Page, type IconName } from "./ui";

const SECTION_ICON: Record<Section, IconName> = {
  home: "activity",
  reports: "list",
  radar: "radar",
  guide: "guide",
  settings: "settings",
};

// SF Symbols on iOS; the same Lucide markup as everywhere else on Android.
const SF_SYMBOL: Record<Section, string> = {
  home: "waveform.path.ecg",
  reports: "list.bullet",
  radar: "scope",
  guide: "cross.case",
  settings: "gearshape",
};

function SectionContent() {
  // One branch per section: switching rebuilds only the section shown.
  return (
    <>
      {currentSection() === "home" ? <Home /> : null}
      {currentSection() === "radar" ? <Radar /> : null}
      {currentSection() === "guide" ? <Guide /> : null}
      {currentSection() === "settings" ? <Settings /> : null}
    </>
  );
}

function RootPage() {
  const title = () => tr(`section.${currentSection()}`);
  // Reports is a list that scrolls itself, so it gets its own unscrolled page;
  // each Page keeps one scroll setting for as long as it is mounted.
  return (
    <If
      when={currentSection() === "reports"}
      else={
        <Page title={title()}>
          <SectionContent />
        </Page>
      }
    >
      <Page title={title()} scroll={false}>
        <Reports />
      </Page>
    </If>
  );
}

function Stack() {
  return (
    <NavStack state={nav} class="flex-1">
      {(route) => {
        switch (route.name) {
          case "root":
            return <RootPage />;
          case "event":
            return <EventDetail id={route.id} />;
          case "guideTopic":
            return <GuideTopicPage id={route.id} />;
          case "family":
            return <FamilyPage />;
          case "about":
            return <About />;
        }
      }}
    </NavStack>
  );
}

function Sidebar() {
  return (
    <View class="w-60 gap-4 border-r border-border bg-sidebar px-3 pt-5 pb-4">
      <View class="flex-row items-center gap-2 px-2">
        <View class="size-8 items-center justify-center rounded-(--radius-control) bg-primary">
          <Icon name="waves" tone="onPrimary" size="sm" />
        </View>
        <Text class="text-lg font-bold text-foreground">QuakeSignal</Text>
      </View>
      <Tabs
        orientation="vertical"
        accessibilityLabel={tr("section.label")}
        class="gap-1"
        indicatorClass="inset-x-0 rounded-(--radius-control) bg-accent"
      >
        <Each of={SECTIONS}>
          {(section) => (
            <Tab
              selected={currentSection() === section() && nav.routes().length === 1}
              onPress={() => showSection(section())}
              class="group h-9 flex-row items-center gap-3 rounded-(--radius-control) px-3 hover:bg-wash focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon name={SECTION_ICON[section()]} tone={currentSection() === section() ? "primary" : "muted"} size="sm" />
              <Text
                class={`text-sm ${currentSection() === section() ? "font-semibold text-accent-foreground" : "text-foreground"}`}
              >
                {tr(`section.${section()}`)}
              </Text>
              <If when={section() === "home" && homeStatus() !== "normal"}>
                <View class={`ml-auto size-2 rounded-full ${homeStatus() === "alert" ? "bg-status-alert" : "bg-status-caution"}`} />
              </If>
            </Tab>
          )}
        </Each>
      </Tabs>
      <View class="mt-auto flex-row items-center gap-2 px-2">
        <View class={`size-2 rounded-full ${feedState() === "live" ? "bg-status-normal" : feedState() === "connecting" ? "bg-status-caution" : "bg-status-muted"}`} />
        <Text class="text-xs text-muted-foreground">{tr(`feed.${feedState()}`)}</Text>
      </View>
    </View>
  );
}

/** Phone-sized browsers have no system tab bar: the same sections, drawn by the app. */
function BottomTabs() {
  return (
    <If when={nav.routes().length === 1}>
      <Tabs
        orientation="horizontal"
        accessibilityLabel={tr("section.label")}
        class="flex-row border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
      >
        <Each of={SECTIONS}>
          {(section) => (
            <Tab
              selected={currentSection() === section()}
              onPress={() => showSection(section())}
              class="min-h-14 flex-1 items-center justify-center gap-0.5 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon name={SECTION_ICON[section()]} tone={currentSection() === section() ? "primary" : "muted"} size="md" />
              <Text class={`text-xs ${currentSection() === section() ? "font-semibold text-primary" : "text-muted-foreground"}`}>
                {tr(`section.${section()}`)}
              </Text>
            </Tab>
          )}
        </Each>
      </Tabs>
    </If>
  );
}

export function Shell() {
  // A pressed notification opens its event, from any section.
  effect(() => {
    const id = pressedNotification();
    if (!id) return;
    consumePressedNotification();
    openEvent(id);
  });

  const tabIndex = () => SECTIONS.indexOf(currentSection());
  const nativeTabs = platform.os === "ios" || platform.os === "android";
  return (
    <View class="flex-1 bg-background">
      {platform.desktop ? (
        <View class="flex-1 flex-row">
          <Sidebar />
          <View class="flex-1">
            <Stack />
          </View>
        </View>
      ) : (
        <View class="flex-1">
          <Stack />
          {nativeTabs ? (
            <TabBar
              items={SECTIONS.map((section) => ({
                title: tr(`section.${section}`),
                icon: platform.os === "ios" ? SF_SYMBOL[section] : <TabIcon svg={ICONS[SECTION_ICON[section]]} />,
                badge: section === "home" && homeStatus() === "alert" ? "" : undefined,
              }))}
              selectedIndex={tabIndex()}
              hidden={nav.routes().length > 1}
              onChange={({ index }) => showSection(SECTIONS[index])}
            />
          ) : (
            <BottomTabs />
          )}
        </View>
      )}
      <EmergencyTakeover />
    </View>
  );
}
