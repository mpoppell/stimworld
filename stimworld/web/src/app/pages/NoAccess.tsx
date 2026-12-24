/* NoAccess (page)
   For: an account that hasn't been given access yet: says so, and who can give it.
   Remember: the server sends such an account nothing, so this page shows nothing from your data. */
import { Help } from "../atoms/Help";
import { Icon } from "../atoms/Icon";
import { useStore } from "../state/store";
import styles from "./NoAccess.module.css";

export function NoAccess() {
  const name = useStore().S?.viewer?.name;
  return (
    <div className={styles.page}>
      <Icon name="lock" />
      <h1 className={styles.title}>{name ? `${name}, you` : "You"} don't have access to Stimworld yet</h1>
      <Help>Ask whoever runs Stimworld to give your Home Assistant account access, in Settings, under Accounts.</Help>
    </div>
  );
}
