import { loadWordInfo } from "./api.ts";
import type { WordInfo } from "./api.ts";
import { useRequest } from "./useRequest.ts";
import type { Request } from "./useRequest.ts";

export function useWordInfo(word: string | null): Request<WordInfo | null> {
  return useRequest(word, (signal) =>
    word === null ? Promise.resolve(null) : loadWordInfo(word, signal)
  );
}
