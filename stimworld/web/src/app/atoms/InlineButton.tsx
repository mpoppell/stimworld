/* InlineButton (atom)
   For: something to press inside a sentence, that looks like a link.
   Remember: anywhere else, use a Button. This one is small and hard to hit with a thumb. */
import styles from "./InlineButton.module.css";

export type InlineButtonProps = { onClick: () => void; children: string };

export function InlineButton({ onClick, children }: InlineButtonProps) {
  return <button type="button" className={styles.button} onClick={onClick}>{children}</button>;
}
