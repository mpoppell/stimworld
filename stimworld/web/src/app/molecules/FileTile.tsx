/* FileTile (molecule)
   For: one photo, receipt or manual as a small picture that opens the real file.
   Remember: goes in a list. One without a picture shows a page icon. */
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import { safeHref } from "../state/links";
import styles from "./FileTile.module.css";

export type FileTileProps = { name: string; kind: string; href: string | null; picture?: string; onRemove: () => void };

export function FileTile({ name, kind, href, picture, onRemove }: FileTileProps) {
  return (
    <li className={styles.tile}>
      <a href={safeHref(href) ?? undefined} target="_blank" rel="noopener" title={`${name}: open in Airtable`}>
        {picture ? <img src={picture} alt={name} loading="lazy" /> : <Icon name="description" size={36} />}
        <span className={styles.kind}>{kind}</span>
      </a>
      <span className={styles.remove}><IconButton icon="close" size={28} label={`Remove ${name}`} onClick={onRemove} /></span>
    </li>
  );
}
