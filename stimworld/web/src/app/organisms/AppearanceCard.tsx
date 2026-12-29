/* AppearanceCard (organism)
   For: how Stimworld looks, in Settings: light or dark, text size, spacing and a colour for each mode.
   Remember: light or dark is kept in this browser; the rest go with the account, so every device matches. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Segments } from "../atoms/Segments";
import { Swatch } from "../atoms/Swatch";
import { Switch } from "../atoms/Switch";
import { ButtonRow } from "../molecules/ButtonRow";
import { SPACINGS, TEXT_SIZES, setAppearance } from "../state/appearance";
import { SEEDS } from "../state/scheme";
import { useStore } from "../state/store";
import { setTheme } from "../state/theme";
import styles from "./AppearanceCard.module.css";
import { SettingsCard } from "./SettingsCard";

const THEMES = [{ value: "auto", text: "Match Home Assistant" }, { value: "light", text: "Light" }, { value: "dark", text: "Dark" }];
const MODES = [{ key: "home", text: "Home" }, { key: "work", text: "Work" }, { key: "both", text: "Both" }] as const;
const named = (list: { value: string; text: string }[], value: number) => list.find((c) => Number(c.value) === value)?.text ?? "";

export function AppearanceCard() {
  const { S, ui } = useStore();
  const text = S.appearance?.text ?? 1, space = S.appearance?.space ?? 1, same = S.appearance?.same ?? false;
  const colours = S.appearance?.colours ?? { home: null, work: null, both: null };
  const own = same || Object.values(colours).some(Boolean);
  const pick = (key: "home" | "work" | "both") => (colour: string) => setAppearance({ colours: { [key]: colour } });
  const theme = ui.theme === "auto" ? "Matches Home Assistant" : THEMES.find((t) => t.value === ui.theme)?.text ?? "";
  const sizes = [text !== 1 && `${named(TEXT_SIZES, text)} text`, space !== 1 && named(SPACINGS, space), own && "your colours"].filter(Boolean).join(", ");
  return (
    <SettingsCard name="appearance" title="Appearance" summary={sizes ? `${theme} · ${sizes}` : theme}>
      <Help>Match Home Assistant follows its light or dark theme (or your device's, outside Home Assistant). Saved for this browser.</Help>
      <ButtonRow><Segments label="Light or dark" choices={THEMES} value={ui.theme} onPick={setTheme} /></ButtonRow>
      <Help>Text size and spacing go with your account, so your phone and computer match.</Help>
      <ButtonRow><Segments label="Text size" choices={TEXT_SIZES} value={String(text)} onPick={(v) => setAppearance({ text: Number(v) })} /></ButtonRow>
      <ButtonRow><Segments label="Spacing" choices={SPACINGS} value={String(space)} onPick={(v) => setAppearance({ space: Number(v) })} /></ButtonRow>
      <Help>Pick a colour for each mode. Stimworld makes a whole light and dark palette from it, easy to read either way.</Help>
      <Switch label="Same colour everywhere" on={same} onChange={(on) => setAppearance({ same: on })} />
      <div className={styles.colours}>
        {(same ? [{ key: "both", text: "Colour" } as const] : MODES).map((m) => (
          <span key={m.key} className={styles.colour}>
            <Swatch label={`${m.text} colour`} colour={colours[m.key] ?? SEEDS[m.key]} onPick={pick(m.key)} />{m.text}
          </span>
        ))}
      </div>
      {own && <ButtonRow><Button kind="text" onClick={() => setAppearance({ colours: { home: null, work: null, both: null }, same: false })}>Back to Stimworld's colours</Button></ButtonRow>}
    </SettingsCard>
  );
}
