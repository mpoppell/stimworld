/* IconTile (atom)
   For: an icon on a small square of colour, for telling kinds of things apart in a list.
   Remember: the colour is only a hint. `title` says what the icon means. */
import { Icon } from "./Icon";
import styles from "./IconTile.module.css";

export type IconTileProps = { icon: string; tone?: "primary" | "secondary" | "tertiary"; size?: "small" | "normal"; title?: string };

export function IconTile({ icon, tone, size = "normal", title }: IconTileProps) {
  return <span className={`${styles.tile} ${tone ? styles[tone] : ""} ${size === "small" ? styles.small : ""}`} title={title}><Icon name={icon} size={size === "small" ? 16 : 20} /></span>;
}
