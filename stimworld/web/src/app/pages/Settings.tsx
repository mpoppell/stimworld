/* Settings (page)
   For: everything you can set, in cards that fold to a line on how each is set.
   Remember: every change saves by itself, except Asana's, which has its own Save. A new card needs a name in state/settings. */
import { AccountsCard } from "../organisms/AccountsCard";
import { AppearanceCard } from "../organisms/AppearanceCard";
import { AsanaCard } from "../organisms/AsanaCard";
import { CalendarsCard } from "../organisms/CalendarsCard";
import { ConnectionsCard } from "../organisms/ConnectionsCard";
import { EmailCard } from "../organisms/EmailCard";
import { HealthCard } from "../organisms/HealthCard";
import { HomeWorkCard } from "../organisms/HomeWorkCard";
import { MoreCard } from "../organisms/MoreCard";
import { NotificationsCard } from "../organisms/NotificationsCard";
import { PomodoroCard } from "../organisms/PomodoroCard";
import { StreamsCard } from "../organisms/StreamsCard";
import styles from "./Settings.module.css";

export function Settings() {
  return (
    <div className={styles.page}>
      <AccountsCard /><ConnectionsCard /><AppearanceCard /><HomeWorkCard /><CalendarsCard /><PomodoroCard /><NotificationsCard /><HealthCard /><EmailCard /><AsanaCard /><StreamsCard /><MoreCard />
    </div>
  );
}
