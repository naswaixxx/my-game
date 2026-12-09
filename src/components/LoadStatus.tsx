import { useWords } from "../partner/WordsContext.tsx";

export function LoadStatus({ playing }: { playing: boolean }) {
  const { load, retry } = useWords();

  return (
    <div className="source-state" aria-live="polite">
      {load.status === "idle" && playing && (
        <p>Играем со встроенным словарём.</p>
      )}
      {load.status === "loading" && <p>Загружаем слова…</p>}
      {load.status === "error" && (
        <div role="alert">
          <p>
            Не удалось загрузить слова: {load.message}.
            {playing && " Пока играем со встроенным словарём."}
          </p>
          <button type="button" onClick={retry}>
            Повторить
          </button>
        </div>
      )}
      {load.status === "ready" && load.data.length === 0 && (
        <p>
          Ничего не найдено.
          {playing && " Играем со встроенным словарём."}
        </p>
      )}
    </div>
  );
}
