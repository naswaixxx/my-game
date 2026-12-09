import { useCallback, useEffect, useState } from "react";
import { useLatest } from "../hooks/useLatest.ts";

export type RequestState<T> =
  | { readonly status: "idle" }
  | { readonly status: "loading" }
  | { readonly status: "error"; readonly message: string }
  | { readonly status: "ready"; readonly data: T };

interface Settled<T> {
  readonly id: string;
  readonly state: RequestState<T>;
}

export interface Request<T> {
  readonly state: RequestState<T>;
  readonly retry: () => void;
}

const IDLE: RequestState<never> = { status: "idle" };
const LOADING: RequestState<never> = { status: "loading" };

export function useRequest<T>(
  key: string | null,
  load: (signal: AbortSignal) => Promise<T>
): Request<T> {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const loadRef = useLatest(load);
  const id = `${key ?? ""}#${attempt}`;

  useEffect(() => {
    if (key === null) return undefined;
    const controller = new AbortController();
    loadRef.current(controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return;
        setSettled({ id, state: { status: "ready", data } });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : "сбой";
        setSettled({ id, state: { status: "error", message } });
      }
    );
    return () => controller.abort();
  }, [key, id, loadRef]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  if (key === null) return { state: IDLE, retry };
  return { state: settled?.id === id ? settled.state : LOADING, retry };
}
