// Guide: what to do during and after shaking, a kit checklist and a family check-in. Works offline.
import { openUrl, Text, View } from "nsh";
import { tr } from "../i18n";
import { nav } from "../nav";
import {
  familyContact,
  GUIDE_TOPICS,
  KIT_ITEMS,
  kitChecked,
  kitProgress,
  setKitItem,
  updateContact,
} from "../store/guide";
import { Badge, Button, Card, Divider, Field, Icon, NavRow, Page, Section, SwitchRow } from "../ui";

export function Guide() {
  return (
    <View class="gap-5">
      <Card class="gap-3 bg-accent">
        <View class="flex-row items-center justify-between">
          <Text role="header" class="text-xl font-bold text-accent-foreground">
            {tr("guide.dropCover")}
          </Text>
          <Badge label={tr("guide.offline")} tone="primary" />
        </View>
        <Text class="text-sm text-accent-foreground">{tr("guide.dropCoverBody")}</Text>
      </Card>

      <Section title={tr("guide.during")}>
        <Each of={[...GUIDE_TOPICS]} key={(topic) => topic.id}>
          {(topic, index) => (
            <View>
              <If when={index() > 0}>
                <Divider inset />
              </If>
              <NavRow
                icon={topic().icon}
                title={tr(`guide.topic.${topic().id}.title`)}
                detail={tr(`guide.topic.${topic().id}.summary`)}
                onPress={() => nav.push({ name: "guideTopic", id: topic().id })}
              />
            </View>
          )}
        </Each>
      </Section>

      <Section title={tr("guide.afterTitle")}>
        <View class="gap-3 p-4">
          <Each of={["1", "2", "3"]}>
            {(n) => (
              <View class="flex-row gap-3">
                <View class="size-6 items-center justify-center rounded-full bg-primary">
                  <Text class="text-xs font-bold text-primary-foreground">{n()}</Text>
                </View>
                <Text class="flex-1 text-base text-foreground">{tr(`guide.after.item${n()}`)}</Text>
              </View>
            )}
          </Each>
        </View>
      </Section>

      <Section title={tr("guide.kitTitle", { done: kitProgress(), total: KIT_ITEMS.length })}>
        <Each of={[...KIT_ITEMS]}>
          {(item, index) => (
            <View>
              <If when={index() > 0}>
                <Divider inset />
              </If>
              <SwitchRow
                label={tr(`guide.kit.${item()}`)}
                checked={kitChecked(item())}
                onChange={(checked) => setKitItem(item(), checked)}
              />
            </View>
          )}
        </Each>
      </Section>

      <Section title={tr("guide.family.title")}>
        <NavRow
          icon="phone"
          title={familyContact().name || tr("guide.family.add")}
          detail={familyContact().phone || tr("guide.family.addBody")}
          onPress={() => nav.push({ name: "family" })}
        />
      </Section>
    </View>
  );
}

export function GuideTopicPage(props: { id: string }) {
  const topic = () => GUIDE_TOPICS.find((t) => t.id === props.id) ?? GUIDE_TOPICS[0];
  return (
    <Page title={tr(`guide.topic.${topic().id}.title`)} onBack={() => nav.pop()} backLabel={tr("common.back")}>
      <Card class="gap-3">
        <View class="flex-row items-center gap-3">
          <View class="size-10 items-center justify-center rounded-full bg-accent">
            <Icon name={topic().icon} tone="primary" />
          </View>
          <Text class="flex-1 text-base text-muted-foreground">{tr(`guide.topic.${topic().id}.summary`)}</Text>
        </View>
      </Card>
      <Section title={tr("guide.steps")}>
        <View class="gap-4 p-4">
          <Each of={Array.from({ length: topic().steps }, (_, i) => i + 1)}>
            {(n) => (
              <View class="flex-row gap-3">
                <View class="size-7 items-center justify-center rounded-full bg-primary">
                  <Text class="text-sm font-bold text-primary-foreground">{String(n())}</Text>
                </View>
                <Text class="flex-1 text-base text-foreground">{tr(`guide.topic.${topic().id}.step${n()}`)}</Text>
              </View>
            )}
          </Each>
        </View>
      </Section>
    </Page>
  );
}

export function FamilyPage() {
  const contact = () => familyContact();
  return (
    <Page title={tr("guide.family.title")} onBack={() => nav.pop()} backLabel={tr("common.back")}>
      <Text class="px-1 text-sm text-muted-foreground">{tr("guide.family.explanation")}</Text>
      <Section>
        <Field label={tr("guide.family.name")} value={contact().name} onChange={(name) => updateContact({ name })} />
        <Divider inset />
        <Field
          label={tr("guide.family.phone")}
          value={contact().phone}
          keyboardType="phone-pad"
          onChange={(phone) => updateContact({ phone })}
        />
        <Divider inset />
        <Field
          label={tr("guide.family.meetingPoint")}
          value={contact().meetingPoint}
          placeholder={tr("guide.family.meetingPointHint")}
          onChange={(meetingPoint) => updateContact({ meetingPoint })}
        />
      </Section>
      <If when={contact().phone.trim()}>
        <Button
          label={tr("guide.family.call", { name: contact().name || contact().phone })}
          icon="phone"
          onPress={() => void openUrl(`tel:${contact().phone.replace(/[^\d+]/g, "")}`).catch(() => undefined)}
        />
      </If>
    </Page>
  );
}
