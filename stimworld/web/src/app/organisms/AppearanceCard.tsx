/* AppearanceCard (organism)
   For: choosing light or dark in Settings.
   Remember: it's kept in this browser, not in Stimworld, so each device can differ. */
import { Help } from "../atoms/Help";
import { Segments } from "../atoms/Segments";
import { ButtonRow } from "../molecules/ButtonRow";
import { useStore } from "../state/store";
import { setTheme } from "../state/theme";
import { SettingsCard } from "./SettingsCard";

const THEMES = [{ value: "auto", text: "Match Home Assistant" }, { value: "light", text: "Light" }, { value: "dark", text: "Dark" }];

export function AppearanceCard() {
  const { ui } = useStore();
  const summary = ui.theme === "auto" ? "Matches Home Assistant" : THEMES.find((t) => t.value === ui.theme)?.text ?? "";
  return (
    <SettingsCard name="appearance" title="Appearance" summary={summary}>
      <Help>Match Home Assistant follows its light or dark theme (or your device's, outside Home Assistant). Saved for this browser.</Help>
      <ButtonRow><Segments label="Light or dark" choices={THEMES} value={ui.theme} onPick={setTheme} /></ButtonRow>
    </SettingsCard>
  );
}
