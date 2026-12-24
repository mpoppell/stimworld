/* BackLink (atom)
   For: going back from one thing's details to the list it was in.
   Remember: say where it goes, not "Back". */
import type { ButtonHTMLAttributes, Ref } from "react";
import styles from "./BackLink.module.css";

export function BackLink({ children, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement> }) {
  return <button type="button" className={`${styles.back} ${className}`} {...rest}><span aria-hidden="true">←</span> {children}</button>;
}
