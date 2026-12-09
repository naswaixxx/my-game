import confetti from "canvas-confetti";
import { Controls } from "../components/Controls.tsx";
import { GameField } from "../components/GameField.tsx";
import { Rules } from "../components/Rules.tsx";
import { SourcePanel } from "../components/SourcePanel.tsx";
import { Stats } from "../components/Stats.tsx";
import { StatusMessage } from "../components/StatusMessage.tsx";
import { WordList } from "../components/WordList.tsx";
import { getLevel } from "../gameLogic.ts";
import { useOnIncrease } from "../hooks/useOnIncrease.ts";
import { useGameSelector } from "../store/GameContext.tsx";

function celebrate(): void {
  confetti({ particleCount: 60, spread: 70, origin: { y: 0.7 } });
}

export function GamePage() {
  const level = useGameSelector((state) => getLevel(state));
  useOnIncrease(level, celebrate);

  return (
    <>
      <title>Игра — Словоловка</title>
      <h1 tabIndex={-1}>Словоловка</h1>
      <StatusMessage />
      <Stats />
      <GameField />
      <WordList />
      <Controls />
      <SourcePanel />
      <Rules />
    </>
  );
}
