import type { Examples } from "../../gallery/examples";
import { Screen } from "../../gallery/Screen";
import { ClinicNote } from "./ClinicNote";
import styles from "./ClinicNote.gallery.module.css";

export default {
  "A dose is due": <Screen tall={180}><div className={styles.spot}><ClinicNote /></div></Screen>,
} satisfies Examples;
