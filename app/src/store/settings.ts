// The user's settings: one private signal, kept on the device with Storage.
import { effect, setColorScheme, signal, Storage } from "nsh";
import { setLocale } from "nsh/i18n";
import { SOURCE_IDS, type SourceId } from "../core/feed";
import { cityById, type AlertPreferences, type City } from "../core/geo";

export type Appearance = "system" | "light" | "dark";
export type Language = "system" | "en" | "ja" | "zh";

export interface Settings extends AlertPreferences {
  cityId: string | null;
  alarm: boolean;
  appearance: Appearance;
  language: Language;
  onboarded: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  cityId: null,
  radiusKm: 300,
  minMagnitude: 4,
  sources: [...SOURCE_IDS],
  notifications: true,
  alarm: true,
  includeTraining: false,
  appearance: "system",
  language: "system",
  onboarded: false,
};

const STORAGE_KEY = "settings";
const state = signal<Settings>(DEFAULT_SETTINGS);
const loaded = signal(false);

/** The current settings (tracked where read). */
export const settings = () => state();
export const selectedCity = (): City | undefined => cityById(state().cityId);
export const settingsLoaded = () => loaded();

export function updateSettings(patch: Partial<Settings>) {
  state.update((current) => ({ ...current, ...patch }));
}

export function toggleSource(source: SourceId, enabled: boolean) {
  state.update((current) => {
    const sources = new Set(current.sources);
    if (enabled) sources.add(source);
    else sources.delete(source);
    return { ...current, sources: SOURCE_IDS.filter((id) => sources.has(id)) };
  });
}

/** Reads saved values over the defaults; unknown or damaged values fall back. */
function parse(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const saved = JSON.parse(raw) as Partial<Settings>;
    const sources = Array.isArray(saved.sources)
      ? SOURCE_IDS.filter((id) => saved.sources!.includes(id))
      : DEFAULT_SETTINGS.sources;
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      sources,
      cityId: cityById(saved.cityId) ? saved.cityId! : null,
      radiusKm: clamp(Number(saved.radiusKm ?? DEFAULT_SETTINGS.radiusKm), 50, 2000),
      minMagnitude: clamp(Number(saved.minMagnitude ?? DEFAULT_SETTINGS.minMagnitude), 0, 8),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function clamp(value: number, min: number, max: number) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
}

Storage.getItem(STORAGE_KEY).then((raw) => {
  state.set(parse(raw));
  loaded.set(true);
});

effect(() => {
  const current = state();
  if (loaded()) void Storage.setItem(STORAGE_KEY, JSON.stringify(current));
});

effect(() => setColorScheme(state().appearance));

effect(() => {
  const language = state().language;
  setLocale(language === "system" ? null : language);
});
