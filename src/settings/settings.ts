export type Theme = "light" | "dark";

export interface Settings {
  readonly theme: Theme;
}

export type SettingsAction = {
  readonly type: "setTheme";
  readonly theme: Theme;
};

const SETTINGS_KEY = "word_catcher_settings_v1";

export function settingsReducer(
  settings: Settings,
  action: SettingsAction
): Settings {
  return { ...settings, theme: action.theme };
}

export function parseSettings(json: unknown): Settings | null {
  if (typeof json !== "string") return null;
  try {
    const data: unknown = JSON.parse(json);
    if (typeof data !== "object" || data === null) return null;
    const { theme } = data as Record<string, unknown>;
    if (theme !== "light" && theme !== "dark") return null;
    return { theme };
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  return typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function initSettings(): Settings {
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(SETTINGS_KEY);
  } catch {
    saved = null;
  }
  return parseSettings(saved) ?? { theme: systemTheme() };
}

export function saveSettings(settings: Settings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    return;
  }
}
