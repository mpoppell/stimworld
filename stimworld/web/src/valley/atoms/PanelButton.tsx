/* PanelButton (atom)
   For: anything you press on a panel that has words on it.
   Remember: use "main" for the one main action or the choice that's on. With `href` it's a link that looks the same. */
import type { ButtonHTMLAttributes, Ref } from "react";
import styles from "./PanelButton.module.css";

export type PanelButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: "outline" | "main";
  /** From the smallest: "tiny" beside the water, "small" on the clinic's note, "compact" in the editor, "narrow" at its top. */
  size?: "tiny" | "small" | "compact" | "narrow" | "normal";
  href?: string;
  /** For a link: leaves the frame Home Assistant shows Stimworld in. */
  top?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

export function PanelButton({ kind = "outline", size = "normal", href, top, className: _, ...rest }: PanelButtonProps) {
  const look = `${styles.button} ${styles[kind]} ${styles[size]}`;
  if (href) return <a className={`${look} ${styles.link}`} href={href} target={top ? "_top" : undefined}>{rest.children}</a>;
  return <button type="button" className={look} {...rest} />;
}
