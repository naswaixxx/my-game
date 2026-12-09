import { useCallback } from "react";
import { useSearchParams } from "react-router";
import { SOURCE_BUILTIN, isLetter } from "../partner/source.ts";

const PARAM = "letter";

export interface SourceInUrl {
  readonly source: string;
  readonly search: string;
  readonly setSource: (source: string) => void;
}

export function parseSource(raw: string | null): string {
  const letter = (raw ?? "").toLowerCase();
  return isLetter(letter) ? letter : SOURCE_BUILTIN;
}

export function useSource(): SourceInUrl {
  const [params, setParams] = useSearchParams();
  const source = parseSource(params.get(PARAM));
  const search = source === SOURCE_BUILTIN ? "" : `?${PARAM}=${source}`;

  const setSource = useCallback(
    (next: string): void => {
      setParams(
        (previous) => {
          const updated = new URLSearchParams(previous);
          if (isLetter(next)) updated.set(PARAM, next);
          else updated.delete(PARAM);
          return updated;
        },
        { replace: true }
      );
    },
    [setParams]
  );

  return { source, search, setSource };
}
