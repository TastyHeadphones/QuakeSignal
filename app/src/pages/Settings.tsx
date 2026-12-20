// Settings: where you are, what alerts you, how it sounds, and how the app looks.
import { appInfo, signal, Text, View } from "nsh";
import { SOURCE_IDS } from "../core/feed";
import { CITIES, cityName } from "../core/geo";
import { language, tr } from "../i18n";
import { nav } from "../nav";
import { notificationPermission, playAlarm, requestNotifications } from "../store/alerts";
import { clearHistory } from "../store/events";
import { settings, toggleSource, updateSettings, type Appearance, type Language } from "../store/settings";
import { Button, Divider, NavRow, Section, Segmented, SelectRow, SliderRow, SwitchRow } from "../ui";

export function Settings() {
  const permission = signal<string>("default");
  void notificationPermission().then(permission.set);
  const cities = () =>
    CITIES.map((city) => ({ value: city.id, title: cityName(city, language()) })).sort((a, b) =>
      a.title.localeCompare(b.title),
    );

  const enableNotifications = async (enabled: boolean) => {
    updateSettings({ notifications: enabled });
    if (enabled && permission() !== "granted") permission.set(await requestNotifications());
  };

  return (
    <View class="gap-5">
      <Section title={tr("settings.location")} footnote={tr("settings.locationNote")}>
        <SelectRow
          label={tr("settings.city")}
          value={settings().cityId}
          items={cities()}
          placeholder={tr("settings.chooseCity")}
          searchable
          searchPlaceholder={tr("settings.searchCity")}
          onChange={(cityId) => updateSettings({ cityId })}
        />
        <Divider inset />
        <SliderRow
          label={tr("settings.radius")}
          value={settings().radiusKm}
          min={50}
          max={1500}
          step={50}
          format={(value) => tr("unit.km", { value })}
          onChange={(radiusKm) => updateSettings({ radiusKm })}
        />
      </Section>

      <Section
        title={tr("settings.alerts")}
        footnote={permission() === "denied" ? tr("settings.permissionDenied") : tr("settings.alertsNote")}
      >
        <SwitchRow
          label={tr("settings.notifications")}
          description={tr("settings.notificationsBody")}
          checked={settings().notifications}
          onChange={(enabled) => void enableNotifications(enabled)}
        />
        <Divider inset />
        <SliderRow
          label={tr("settings.minMagnitude")}
          value={settings().minMagnitude}
          min={0}
          max={7}
          step={0.5}
          format={(value) => `M${value.toFixed(1)}+`}
          onChange={(minMagnitude) => updateSettings({ minMagnitude })}
        />
        <Divider inset />
        <SwitchRow
          label={tr("settings.alarm")}
          description={tr("settings.alarmBody")}
          checked={settings().alarm}
          onChange={(alarm) => updateSettings({ alarm })}
        />
        <Divider inset />
        <SwitchRow
          label={tr("settings.training")}
          description={tr("settings.trainingBody")}
          checked={settings().includeTraining}
          onChange={(includeTraining) => updateSettings({ includeTraining })}
        />
        <View class="p-3">
          <Button label={tr("settings.testAlarm")} icon="volume" variant="secondary" onPress={() => void playAlarm()} />
        </View>
      </Section>

      <Section title={tr("settings.sources")} footnote={tr("settings.sourcesNote")}>
        <Each of={[...SOURCE_IDS]}>
          {(source, index) => (
            <View>
              <If when={index() > 0}>
                <Divider inset />
              </If>
              <SwitchRow
                label={tr(`source.${source()}`)}
                checked={settings().sources.includes(source())}
                onChange={(enabled) => toggleSource(source(), enabled)}
              />
            </View>
          )}
        </Each>
      </Section>

      <Section title={tr("settings.display")}>
        <View class="gap-3 p-4">
          <Text class="text-sm text-muted-foreground">{tr("settings.appearance")}</Text>
          <Segmented<Appearance>
            label={tr("settings.appearance")}
            value={settings().appearance}
            onChange={(appearance) => updateSettings({ appearance })}
            options={[
              { value: "system", title: tr("settings.system") },
              { value: "light", title: tr("settings.light") },
              { value: "dark", title: tr("settings.dark") },
            ]}
          />
          <Text class="text-sm text-muted-foreground">{tr("settings.language")}</Text>
          <Segmented<Language>
            label={tr("settings.language")}
            value={settings().language}
            onChange={(next) => updateSettings({ language: next })}
            options={[
              { value: "system", title: tr("settings.system") },
              { value: "en", title: "English" },
              { value: "ja", title: "日本語" },
              { value: "zh", title: "简体中文" },
            ]}
          />
        </View>
      </Section>

      <Section title={tr("settings.about")}>
        <NavRow icon="info" title={tr("settings.aboutRow")} detail={tr("settings.version", { version: appInfo().version ?? "dev" })} onPress={() => nav.push({ name: "about" })} />
      </Section>

      <Button label={tr("settings.clearHistory")} variant="ghost" onPress={clearHistory} />
    </View>
  );
}
