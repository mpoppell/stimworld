/* ContextSwitch (organism)
   For: choosing Home, Work or Both, and saying whether you or Stimworld chose it.
   Remember: a phone gets one chip with a menu, everything else gets the buttons. The dot is filled in when chosen by hand. */
import { useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../atoms/Button";
import { Icon } from "../atoms/Icon";
import { Segments } from "../atoms/Segments";
import { act } from "../state/api";
import { label } from "../state/names";
import { useClickAway } from "../state/screen";
import { useStore } from "../state/store";
import styles from "./ContextSwitch.module.css";

const CHOICES = [["home", "Home", "home"], ["work", "Work", "work"], ["both", "Both", "join"]].map(([value, text, icon]) => ({ value, text, icon, title: `${text} (${text[0]})` }));
const choose = (context: string) => act("POST", "api/context", { context });

function useWhy(): string {
  const { S: { context } } = useStore();
  return context.manual ? `Chosen by hand. Auto would show ${label(context.auto)}.` : `Auto: ${context.reason.toLowerCase()}`;
}

export function ContextSwitch() {
  const { S: { context } } = useStore();
  const [open, setOpen] = useState(false);
  const why = useWhy();
  useClickAway("context-why", open, () => setOpen(false));
  return (
    <div className={styles.switch} data-part="context-why">
      <Segments label="Show tasks for" size="wide" choices={CHOICES} value={context.context} onPick={choose} />
      <button type="button" className={`${styles.dot} ${context.manual ? styles.manual : ""}`} title={why} aria-expanded={open}
        aria-label={context.manual ? "Chosen by hand: more" : "Chosen automatically: why"} onClick={() => setOpen(!open)}><span /></button>
      {open && (
        <div className={styles.why} role="dialog" aria-label="How Home or Work is chosen">
          <p>{why}</p>
          {context.manual && <Button kind="text" onClick={() => { setOpen(false); choose("auto"); }}>Back to auto</Button>}
        </div>
      )}
    </div>
  );
}

/** `small` leaves the word out, for a crowded bar. */
export function ContextChip({ small }: { small?: boolean }) {
  const { S: { context } } = useStore();
  const [open, setOpen] = useState(false);
  const why = useWhy();
  useClickAway("context-menu", open, () => setOpen(false));
  const isOn = (value: string) => (value === "auto" ? !context.manual : context.manual && context.context === value);
  return (
    <>
      <button type="button" className={styles.chip} data-part="context-menu" aria-haspopup="menu" aria-expanded={open}
        aria-label={`Showing ${label(context.context)}${context.manual ? ", chosen by hand" : ", automatically"}. Change`} onClick={() => setOpen(!open)}>
        <Icon name={CHOICES.find((c) => c.value === context.context)!.icon} size={18} />{!small && <span>{label(context.context)}</span>}
        {context.manual && <span className={styles.byHand} />}<Icon name="expand_more" size={18} />
      </button>
      {open && createPortal(
        <div className={styles.menu} role="menu" data-part="context-menu">
          <p>{why}</p>
          {[...CHOICES, { value: "auto", text: "Auto", icon: "autorenew" }].map(({ value, text, icon }) => (
            <button key={value} type="button" role="menuitemradio" aria-checked={isOn(value)} onClick={() => { setOpen(false); choose(value); }}>
              <Icon name={icon} /><span>{text}</span>{isOn(value) && <span className={styles.tick}><Icon name="check" /></span>}
            </button>
          ))}
        </div>, document.body)}
    </>
  );
}
