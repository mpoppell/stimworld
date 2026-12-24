/* SettingsCard (organism)
   For: a card in Settings that remembers whether it's open while you're here.
   Remember: a new card needs a name in state/settings, and a place in pages/Settings. */
import type { ReactNode } from "react";
import { Card } from "../molecules/Card";
import { cardId, type CardName, toggleCard } from "../state/settings";
import { useStore } from "../state/store";

export function SettingsCard({ name, title, summary, children }: { name: CardName; title: string; summary: string; children: ReactNode }) {
  const { ui } = useStore();
  return <Card id={cardId(name)} title={title} summary={summary} open={ui.openCards.has(name)} onToggle={() => toggleCard(name)}>{children}</Card>;
}
