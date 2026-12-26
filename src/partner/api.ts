import { isPlayableWord, normalizeWord } from "../gameLogic.ts";

const WORDS_LIMIT = 100;

export const REQUEST_TIMEOUT_MS = 10_000;

const NETWORK_MESSAGE = "нет соединения с сервером слов";
const BAD_JSON_MESSAGE = "сервер слов вернул неверный ответ";
const UNEXPECTED_MESSAGE = "сервер слов вернул неожиданные данные";
const TIMEOUT_MESSAGE = "сервер слов не ответил вовремя";

export interface WordInfo {
  readonly title: string;
  readonly extract: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function extractTitles(data: unknown): string[] | null {
  if (!isRecord(data) || !("batchcomplete" in data)) return null;
  if (!("query" in data)) return [];
  const { query } = data;
  if (!isRecord(query)) return null;
  const found = query["prefixsearch"];
  if (!Array.isArray(found)) return null;
  const titles: string[] = [];
  for (const item of found) {
    if (!isRecord(item) || typeof item["title"] !== "string") return null;
    titles.push(item["title"]);
  }
  return titles;
}

function toWords(titles: readonly string[]): string[] {
  return [...new Set(titles.map(normalizeWord))].filter(isPlayableWord);
}

function extractInfo(data: unknown): WordInfo | null | undefined {
  if (!isRecord(data) || !("batchcomplete" in data)) return undefined;
  const { query } = data;
  if (!isRecord(query)) return undefined;
  const pages = query["pages"];
  if (!Array.isArray(pages)) return undefined;
  const [page] = pages as unknown[];
  if (!isRecord(page) || typeof page["title"] !== "string") return undefined;
  if (page["missing"] === true || page["invalid"] === true) return null;
  const extract = page["extract"];
  return {
    title: page["title"],
    extract: typeof extract === "string" ? extract.trim() : "",
  };
}

export function buildUrl(baseUrl: string, letter: string): string {
  const params = new URLSearchParams({
    action: "query",
    list: "prefixsearch",
    pssearch: letter,
    psnamespace: "0",
    pslimit: String(WORDS_LIMIT),
    format: "json",
    formatversion: "2",
    origin: "*",
  });
  return `${baseUrl}/w/api.php?${params.toString()}`;
}

export function buildInfoUrl(baseUrl: string, word: string): string {
  const params = new URLSearchParams({
    action: "query",
    prop: "extracts",
    exintro: "1",
    explaintext: "1",
    redirects: "1",
    titles: word,
    format: "json",
    formatversion: "2",
    origin: "*",
  });
  return `${baseUrl}/w/api.php?${params.toString()}`;
}

async function download(
  url: string,
  inner: AbortSignal,
  caller: AbortSignal
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { signal: inner });
  } catch (error) {
    if (caller.aborted) throw error;
    throw new Error(NETWORK_MESSAGE);
  }
  if (!response.ok) {
    throw new Error(`сервер слов вернул ошибку ${response.status}`);
  }
  try {
    return (await response.json()) as unknown;
  } catch (error) {
    if (caller.aborted) throw error;
    throw new Error(BAD_JSON_MESSAGE);
  }
}

async function requestJson(
  url: string,
  signal: AbortSignal,
  timeoutMs: number
): Promise<unknown> {
  const inner = new AbortController();
  const forward = (): void => inner.abort();
  if (signal.aborted) inner.abort();
  else signal.addEventListener("abort", forward, { once: true });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(TIMEOUT_MESSAGE));
      inner.abort();
    }, timeoutMs);
  });

  try {
    return await Promise.race([download(url, inner.signal, signal), timeout]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", forward);
  }
}

export async function loadWords(
  letter: string,
  signal: AbortSignal,
  baseUrl: string = import.meta.env.VITE_API_URL,
  timeoutMs: number = REQUEST_TIMEOUT_MS
): Promise<string[]> {
  const data = await requestJson(buildUrl(baseUrl, letter), signal, timeoutMs);
  const titles = extractTitles(data);
  if (titles === null) throw new Error(UNEXPECTED_MESSAGE);
  return toWords(titles);
}

export async function loadWordInfo(
  word: string,
  signal: AbortSignal,
  baseUrl: string = import.meta.env.VITE_API_URL,
  timeoutMs: number = REQUEST_TIMEOUT_MS
): Promise<WordInfo | null> {
  const data = await requestJson(
    buildInfoUrl(baseUrl, word),
    signal,
    timeoutMs
  );
  const info = extractInfo(data);
  if (info === undefined) throw new Error(UNEXPECTED_MESSAGE);
  return info;
}
