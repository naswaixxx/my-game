import { describe, expect, test } from "vitest";
import { parseSettings, settingsReducer } from "./settings.ts";
import type { Settings } from "./settings.ts";

const base: Settings = { theme: "light" };

describe("настройки", () => {
  test("тема меняется на выбранную", () => {
    expect(settingsReducer(base, { type: "setTheme", theme: "dark" })).toEqual({
      theme: "dark",
    });
    expect(
      settingsReducer({ theme: "dark" }, { type: "setTheme", theme: "light" })
    ).toEqual({ theme: "light" });
  });

  test("корректные сохранённые настройки читаются", () => {
    expect(parseSettings(JSON.stringify({ theme: "dark" }))).toEqual({
      theme: "dark",
    });
  });

  test("старое сохранение с полем source всё равно читается", () => {
    const old = JSON.stringify({ theme: "dark", source: "ё" });
    expect(parseSettings(old)).toEqual({ theme: "dark" });
  });

  test("повреждённые настройки отклоняются", () => {
    const broken = ["{", "null", "[]", '{"theme":"red"}', "{}"];
    for (const json of broken) expect(parseSettings(json), json).toBeNull();
    expect(parseSettings(null)).toBeNull();
  });
});
