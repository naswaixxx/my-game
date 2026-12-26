import type { ChangeEvent } from "react";
import { useSource } from "../navigation/useSource.ts";
import { LETTERS, SOURCE_BUILTIN } from "../partner/source.ts";

export function SourceSelect() {
  const { source, setSource } = useSource();

  const handleChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    setSource(event.target.value);
  };

  return (
    <div className="source-select">
      <label htmlFor="source-select">Источник слов</label>
      <select id="source-select" value={source} onChange={handleChange}>
        <option value={SOURCE_BUILTIN}>Встроенный словарь</option>
        {[...LETTERS].map((letter) => (
          <option key={letter} value={letter}>
            Википедия: слова на «{letter.toUpperCase()}»
          </option>
        ))}
      </select>
    </div>
  );
}
