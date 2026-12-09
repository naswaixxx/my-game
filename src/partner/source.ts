export const SOURCE_BUILTIN = "builtin";
export const LETTERS = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя";

export const isLetter = (value: unknown): value is string =>
  typeof value === "string" && value.length === 1 && LETTERS.includes(value);
