import type { Examples } from "../../gallery/examples";
import { Screen } from "../../gallery/Screen";
import { Notices } from "./Notices";
import styles from "./Notices.gallery.module.css";

export default {
  "Something waiting at a building": <Screen tall={120}><div className={styles.spot}><Notices /></div></Screen>,
  "Its notifications, opened": <Screen tall={320}><div className={styles.spot}><Notices start="clinic" /></div></Screen>,
} satisfies Examples;
