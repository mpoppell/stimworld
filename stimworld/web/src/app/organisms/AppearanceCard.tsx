/* AppearanceCard (organism)
   For: how Stimworld looks, in Settings: light or dark, text size and spacing.
   Remember: light or dark is kept in this browser; text size and spacing go with the account, so every device matches. */
import { Help } from "../atoms/Help";
import { Segments } from "../atoms/Segments";
import { ButtonRow } from "../molecules/ButtonRow";
import { SPACINGS, TEXT_SIZES, setAppearance } from "../state/appearance";
import { useStore } from "../state/store";
import { setTheme } from "../state/theme";
import { SettingsCard } from "./SettingsCard";

const THEMES = [{ value: "auto", text: "Match Home Assistant" }, { value: "light", text: "Light" }, { value: "dark", text: "Dark" }];
const named = (list: { value: string; text: string }[], value: number) => list.find((c) => Number(c.value) === value)?.text ?? "";

export function AppearanceCard() {
  const { S, ui } = useStore();
  const text = S.appearance?.text ?? 1, space = S.appearance?.space ?? 1;
  const theme = ui.theme === "auto" ? "Matches Home Assistant" : THEMES.find((t) => t.value === ui.theme)?.text ?? "";
  const sizes = [text !== 1 && `${named(TEXT_SIZES, text)} text`, space !== 1 && named(SPACINGS, space)].filter(Boolean).join(", ");
  return (
    <SettingsCard name="appearance" title="Appearance" summary={sizes ? `${theme} · ${sizes}` : theme}>
      <Help>Match Home Assistant follows its light or dark theme (or your device's, outside Home Assistant). Saved for this browser.</Help>
      <ButtonRow><Segments label="Light or dark" choices={THEMES} value={ui.theme} onPick={setTheme} /></ButtonRow>
      <Help>Text size and spacing go with your account, so your phone and computer match.</Help>
      <ButtonRow><Segments label="Text size" choices={TEXT_SIZES} value={String(text)} onPick={(v) => setAppearance({ text: Number(v) })} /></ButtonRow>
      <ButtonRow><Segments label="Spacing" choices={SPACINGS} value={String(space)} onPick={(v) => setAppearance({ space: Number(v) })} /></ButtonRow>
    </SettingsCard>
  );
}
