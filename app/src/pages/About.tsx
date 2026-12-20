// About: what QuakeSignal is and is not, where its data comes from, and privacy.
import { appInfo, openUrl, Text } from "nsh";
import { tr } from "../i18n";
import { nav } from "../nav";
import { Card, Divider, NavRow, Page, Section } from "../ui";

const open = (url: string) => void openUrl(url).catch(() => undefined);

export function About() {
  return (
    <Page title={tr("about.title")} onBack={() => nav.pop()} backLabel={tr("common.back")}>
      <Card class="gap-2">
        <Text role="header" class="text-lg font-semibold text-foreground">
          QuakeSignal {appInfo().version ?? ""}
        </Text>
        <Text class="text-sm text-muted-foreground">{tr("disclaimer.long")}</Text>
      </Card>
      <Section title={tr("about.data")} footnote={tr("about.dataNote")}>
        <NavRow icon="info" title="Wolfx Open API" detail="wolfx.jp" onPress={() => open("https://wolfx.jp/")} />
        <Divider inset />
        <NavRow
          icon="info"
          title={tr("about.jma")}
          detail="jma.go.jp"
          onPress={() => open("https://www.jma.go.jp/jma/en/copyright.html")}
        />
      </Section>
      <Section title={tr("about.privacy")} footnote={tr("about.privacyNote")}>
        <NavRow
          icon="info"
          title={tr("about.privacyPolicy")}
          onPress={() => open("https://github.com/TastyHeadphones/QuakeSignal/blob/main/docs/PRIVACY.md")}
        />
        <Divider inset />
        <NavRow
          icon="info"
          title={tr("about.source")}
          detail="github.com/TastyHeadphones/QuakeSignal"
          onPress={() => open("https://github.com/TastyHeadphones/QuakeSignal")}
        />
      </Section>
    </Page>
  );
}
