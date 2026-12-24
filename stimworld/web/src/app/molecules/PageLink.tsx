/* PageLink (molecule)
   For: one page in the side bar or the bottom bar: its icon over its name.
   Remember: `current` marks the page that's open, for the eye and for screen readers. */
import type { MouseEvent } from "react";
import { Icon } from "../atoms/Icon";
import styles from "./PageLink.module.css";

export type PageLinkProps = { icon: string; name: string; href: string; current?: boolean; onClick?: (e: MouseEvent) => void; plan?: boolean };

export function PageLink({ icon, name, href, current, onClick, plan }: PageLinkProps) {
  return (
    <a className={styles.link} href={href} aria-current={current ? "page" : undefined} onClick={onClick} data-plan={plan}>
      <span className={styles.icon}><Icon name={icon} /></span><span>{name}</span>
    </a>
  );
}
