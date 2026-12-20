// Preparedness data kept only on this device: the kit checklist and one family contact.
import { effect, signal, Storage } from "nsh";

export const GUIDE_TOPICS = [
  { id: "indoor", icon: "home", steps: 4 },
  { id: "outdoor", icon: "walk", steps: 3 },
  { id: "elevator", icon: "elevator", steps: 3 },
  { id: "car", icon: "car", steps: 3 },
] as const;

export const KIT_ITEMS = ["water", "firstAid", "flashlight", "powerBank", "documents"] as const;
export type KitItem = (typeof KIT_ITEMS)[number];

export interface FamilyContact {
  name: string;
  phone: string;
  meetingPoint: string;
}

const kit = signal<Partial<Record<KitItem, boolean>>>({});
const contact = signal<FamilyContact>({ name: "", phone: "", meetingPoint: "" });
const loaded = signal(false);

export const kitChecked = (item: KitItem) => kit()[item] === true;
export const kitProgress = () => KIT_ITEMS.filter((item) => kit()[item]).length;
export const familyContact = () => contact();

export function setKitItem(item: KitItem, checked: boolean) {
  kit.update((current) => ({ ...current, [item]: checked }));
}

export function updateContact(patch: Partial<FamilyContact>) {
  contact.update((current) => ({ ...current, ...patch }));
}

Promise.all([Storage.getItem("guide.kit"), Storage.getItem("guide.contact")]).then(([savedKit, savedContact]) => {
  try {
    if (savedKit) kit.set(JSON.parse(savedKit));
    if (savedContact) contact.set({ name: "", phone: "", meetingPoint: "", ...JSON.parse(savedContact) });
  } catch {
    // Damaged entries start over.
  }
  loaded.set(true);
});

effect(() => {
  const current = kit();
  if (loaded()) void Storage.setItem("guide.kit", JSON.stringify(current));
});

effect(() => {
  const current = contact();
  if (loaded()) void Storage.setItem("guide.contact", JSON.stringify(current));
});
