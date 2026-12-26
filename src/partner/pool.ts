import { MAX_WORDS } from "../gameLogic.ts";
import { WORDS } from "../words.ts";

export const MIN_POOL_SIZE = MAX_WORDS + 1;

export function buildPool(
  partnerWords: readonly string[],
  fallback: readonly string[] = WORDS
): readonly string[] {
  if (partnerWords.length >= MIN_POOL_SIZE) return partnerWords;
  const known = new Set(partnerWords);
  const missing = MIN_POOL_SIZE - partnerWords.length;
  return [
    ...partnerWords,
    ...fallback.filter((word) => !known.has(word)).slice(0, missing),
  ];
}
