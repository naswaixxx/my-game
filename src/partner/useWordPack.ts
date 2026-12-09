import { loadWords } from "./api.ts";
import { SOURCE_BUILTIN } from "./source.ts";
import { useRequest } from "./useRequest.ts";
import type { Request, RequestState } from "./useRequest.ts";

export type Load = RequestState<readonly string[]>;

export function useWordPack(source: string): Request<readonly string[]> {
  return useRequest(source === SOURCE_BUILTIN ? null : source, (signal) =>
    loadWords(source, signal)
  );
}
