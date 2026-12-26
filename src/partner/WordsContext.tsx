import { createContext, use, useMemo } from "react";
import type { ReactNode } from "react";
import { useSource } from "../navigation/useSource.ts";
import { WORDS } from "../words.ts";
import { buildPool } from "./pool.ts";
import { useWordPack } from "./useWordPack.ts";
import type { Load } from "./useWordPack.ts";

interface WordsValue {
  readonly load: Load;
  readonly retry: () => void;
}

const WordsContext = createContext<WordsValue | null>(null);

export function WordsProvider({ children }: { children: ReactNode }) {
  const { source } = useSource();
  const { state, retry } = useWordPack(source);
  const value = useMemo(() => ({ load: state, retry }), [state, retry]);
  return <WordsContext value={value}>{children}</WordsContext>;
}

export function useWords(): WordsValue {
  const value = use(WordsContext);
  if (value === null) throw new Error("Нет WordsProvider выше в дереве");
  return value;
}

export function usePool(): readonly string[] {
  const { load } = useWords();
  return useMemo(
    () =>
      load.status === "ready" && load.data.length > 0
        ? buildPool(load.data)
        : WORDS,
    [load]
  );
}
