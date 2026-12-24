/* SetupCard (organism)
   For: the short list on Today of what's worth setting up first.
   Remember: it goes for good once everything is done or it's hidden. Settings → Connections has it all. */
import { Button } from "../atoms/Button";
import { Icon } from "../atoms/Icon";
import { act } from "../state/api";
import { openDialog } from "../state/dialogs";
import { showCard } from "../state/settings";
import { useStore } from "../state/store";
import { startTimer } from "../state/timer";
import styles from "./SetupCard.module.css";

export function SetupCard() {
  const { S } = useStore();
  const { setup } = S;
  const steps: [text: string, done: boolean, go: () => void, button?: string][] = [
    ["Get notifications on your phone", setup.phone, () => showCard("connections")],
    ["Keep your Home Assistant to-do lists in step", setup.lists, () => showCard("streams")],
    ["Turn starred Gmail into tasks", setup.gmail, () => openDialog("gmail-setup", {})],
    ["Bring in your most important Asana tasks", setup.asana, () => openDialog("asana-setup", { at: S.asana_status?.configured ? 2 : 0 })],
    ["Try a pomodoro", setup.pomodoro, () => startTimer("pomodoro"), "Start one"],
  ];
  const done = steps.filter(([, ok]) => ok).length;
  if (setup.dismissed || done === steps.length) return null;
  return (
    <section className={styles.card}>
      <div className={styles.head}>
        <h3>Get Stimworld set up</h3>
        <span className={styles.count}>{`${done} of ${steps.length} done`}</span>
        <Button kind="onColour" onClick={() => act("POST", "api/setup/dismiss", {}, "Hidden. Settings → Connections has it all.")}>Hide</Button>
      </div>
      <ul>
        {steps.map(([text, ok, go, button = "Set up"]) => (
          <li key={text} className={ok ? styles.done : undefined}>
            <Icon name={ok ? "check_circle_fill" : "radio_button_unchecked"} />
            <span>{text}</span>
            {!ok && <Button kind="onColour" onClick={go}>{button}</Button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
