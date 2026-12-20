// Navigation state: the selected section and one stack of pages above it.
import { signal } from "nsh";
import { createNavStack } from "nsh/base";

export type Section = "home" | "reports" | "radar" | "guide" | "settings";
export const SECTIONS: Section[] = ["home", "reports", "radar", "guide", "settings"];

export type Route =
  | { name: "root" }
  | { name: "event"; id: string }
  | { name: "guideTopic"; id: string }
  | { name: "family" }
  | { name: "about" };

export const nav = createNavStack<Route>([{ name: "root" }]);

const section = signal<Section>("home");
export const currentSection = () => section();

/** Shows a section, closing any page pushed above the sections. */
export function showSection(next: Section) {
  section.set(next);
  if (nav.routes().length > 1) nav.popToRoot();
}

export function openEvent(id: string) {
  nav.push({ name: "event", id });
}
