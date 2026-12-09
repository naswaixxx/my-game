import { PageLinks } from "../components/PageLinks.tsx";
import { useSource } from "../navigation/useSource.ts";

export function NotFoundPage() {
  const { search } = useSource();

  return (
    <>
      <title>Страница не найдена — Словоловка</title>
      <h1 tabIndex={-1}>Такой страницы нет</h1>
      <p>Проверьте адрес или перейдите в один из разделов.</p>
      <PageLinks search={search} />
    </>
  );
}
