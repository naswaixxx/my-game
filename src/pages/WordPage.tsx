import { useParams } from "react-router";
import { PageLinks } from "../components/PageLinks.tsx";
import { isPlayableWord, normalizeWord } from "../gameLogic.ts";
import { useSource } from "../navigation/useSource.ts";
import { useWordInfo } from "../partner/useWordInfo.ts";

const SHOWN_LENGTH = 40;

const shorten = (text: string): string =>
  text.length > SHOWN_LENGTH ? `${text.slice(0, SHOWN_LENGTH)}…` : text;

function WordDetails({ word, valid }: { word: string; valid: boolean }) {
  const { search } = useSource();
  const { state, retry } = useWordInfo(valid ? word : null);
  const info = state.status === "ready" ? state.data : undefined;
  const missing = !valid || info === null;
  const heading = missing ? "Слово не найдено" : (info?.title ?? word);

  return (
    <>
      <title>{`${shorten(heading)} — Словоловка`}</title>
      <h1 tabIndex={-1}>{shorten(heading)}</h1>
      {state.status === "loading" && <p>Загружаем описание…</p>}
      {state.status === "error" && (
        <div role="alert">
          <p>Не удалось загрузить описание: {state.message}.</p>
          <button type="button" onClick={retry}>
            Повторить
          </button>
        </div>
      )}
      {info && (
        <p className="extract">
          {info.extract === "" ? "Краткого описания нет." : info.extract}
        </p>
      )}
      {missing && (
        <p>
          Слова «{shorten(word)}» нет в словаре партнёра. Возможно, ссылка
          устарела.
        </p>
      )}
      <PageLinks search={search} />
    </>
  );
}

export function WordPage() {
  const { word: raw = "" } = useParams();
  const word = normalizeWord(raw);
  return <WordDetails key={word} word={word} valid={isPlayableWord(word)} />;
}
