import { Route, Routes } from "react-router";
import { Layout } from "./components/Layout.tsx";
import { GamePage } from "./pages/GamePage.tsx";
import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { WordPage } from "./pages/WordPage.tsx";
import { WordsPage } from "./pages/WordsPage.tsx";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<GamePage />} />
        <Route path="words" element={<WordsPage />} />
        <Route path="words/:word" element={<WordPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
