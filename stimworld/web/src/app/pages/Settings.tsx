/* Settings (page)
   For: everything you can set, in cards that fold to a line on how each is set.
   Remember: every change saves by itself, except Asana's, which has its own Save. A new card needs a name in state/settings.
   Health reminders show once Stimworld has the health log. */
import { AccountsCard } from "../organisms/AccountsCard";
import { AppearanceCard } from "../organisms/AppearanceCard";
import { AsanaCard } from "../organisms/AsanaCard";
import { CalendarsCard } from "../organisms/CalendarsCard";
import { ConnectionsCard } from "../organisms/ConnectionsCard";
import { EmailCard } from "../organisms/EmailCard";
import { HealthCard } from "../organisms/HealthCard";
import { HealthReminders } from "../organisms/HealthReminders";
import { HomeWorkCard } from "../organisms/HomeWorkCard";
import { MoreCard } from "../organisms/MoreCard";
import { NotificationsCard } from "../organisms/NotificationsCard";
import { PomodoroCard } from "../organisms/PomodoroCard";
import { StreamsCard } from "../organisms/StreamsCard";
import { TemplatesCard } from "../organisms/TemplatesCard";
import { act } from "../state/api";
import { full } from "../state/access";
import { canChange, health } from "../state/health";
import { useStore } from "../state/store";
import styles from "./Settings.module.css";

export function Settings() {
  useStore();
  const h = health();
  return (
    <div className={styles.page}>
      <AccountsCard /><ConnectionsCard /><AppearanceCard /><HomeWorkCard /><CalendarsCard /><PomodoroCard /><NotificationsCard /><HealthCard />{h?.settings && canChange(h) && <HealthReminders settings={h.settings} onSave={(changes) => act("PUT", "/api/health/settings", changes)} />}<EmailCard /><AsanaCard /><StreamsCard />{full() && <TemplatesCard />}<MoreCard />
    </div>
  );
}
