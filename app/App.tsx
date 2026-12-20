// QuakeSignal: one app for iOS, Android, macOS, Windows, Linux and the web.
import { effect, mount } from "nsh";
import { isAvailable as desktopAvailable, Tray, Window } from "nsh/desktop";
import { tr } from "./src/i18n";
import { showSection } from "./src/nav";
import { Shell } from "./src/Shell";
import { homeStatus } from "./src/store/events";
import { loadHistory, startFeed } from "./src/store/live";
import { iconUri } from "./src/ui";

function App() {
  return (
    <Window id="main" title="QuakeSignal" defaultSize={{ width: 1100, height: 760 }} minSize={{ width: 420, height: 560 }}>
      <Shell />
    </Window>
  );
}

// On the desktops the menu bar or tray keeps the current status in sight.
if (desktopAvailable) {
  effect(() => {
    const status = homeStatus();
    Tray.set({
      icon: iconUri("waves"),
      tooltip: `QuakeSignal — ${tr(`home.status.${status}.title`)}`,
      menu: [
        { label: tr("tray.open"), onSelect: () => Window.get("main")?.focus() },
        { label: tr("section.reports"), onSelect: () => (showSection("reports"), Window.get("main")?.focus()) },
        { type: "separator" },
        { role: "quit" },
      ],
    });
  });
}

mount(App);
void loadHistory();
startFeed();
