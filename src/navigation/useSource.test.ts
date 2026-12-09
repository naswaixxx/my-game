import { describe, expect, test } from "vitest";
import { SOURCE_BUILTIN } from "../partner/source.ts";
import { parseSource } from "./useSource.ts";

describe("буква из адреса", () => {
  test("корректная буква принимается, регистр не важен", () => {
    expect(parseSource("к")).toBe("к");
    expect(parseSource("К")).toBe("к");
    expect(parseSource("ё")).toBe("ё");
  });

  test("всё остальное из адреса даёт встроенный словарь", () => {
    for (const raw of [null, "", "кк", "q", "1", " ", "builtin", "к?"]) {
      expect(parseSource(raw), String(raw)).toBe(SOURCE_BUILTIN);
    }
  });
});
