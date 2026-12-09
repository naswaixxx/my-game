import { useWords } from "../partner/WordsContext.tsx";
import { LoadStatus } from "./LoadStatus.tsx";
import { SourceSelect } from "./SourceSelect.tsx";

const PREVIEW_LIMIT = 12;

export function SourcePanel() {
  const { load } = useWords();
  const found = load.status === "ready" ? load.data : [];

  return (
    <section className="source" aria-label="Источник слов для игры">
      <SourceSelect />
      <LoadStatus playing />
      {found.length > 0 && (
        <>
          <p className="found-count">Найдено слов: {found.length}</p>
          <ul className="found" aria-label="Найденные слова">
            {found.slice(0, PREVIEW_LIMIT).map((word) => (
              <li key={word}>{word}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
