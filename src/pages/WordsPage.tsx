import { Link } from "react-router";
import { LoadStatus } from "../components/LoadStatus.tsx";
import { SourceSelect } from "../components/SourceSelect.tsx";
import { useSource } from "../navigation/useSource.ts";
import { useWords } from "../partner/WordsContext.tsx";
import { SOURCE_BUILTIN } from "../partner/source.ts";
import { WORDS } from "../words.ts";

export function WordsPage() {
  const { source, search } = useSource();
  const { load } = useWords();

  let words: readonly string[] = [];
  if (source === SOURCE_BUILTIN) words = WORDS;
  else if (load.status === "ready") words = load.data;

  return (
    <>
      <title>Словарь — Словоловка</title>
      <h1 tabIndex={-1}>Словарь</h1>
      <section className="source" aria-label="Фильтр словаря">
        <SourceSelect />
        <LoadStatus playing={false} />
      </section>
      {words.length > 0 && (
        <>
          <p className="found-count">Слов в списке: {words.length}</p>
          <ul className="word-links" aria-label="Слова словаря">
            {words.map((word) => (
              <li key={word}>
                <Link to={{ pathname: `/words/${word}`, search }}>{word}</Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
