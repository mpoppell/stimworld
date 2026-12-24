/* NotificationsCard (organism)
   For: which phones get notifications, and what about.
   Remember: phones come from Home Assistant's Companion app, so there are none until it's signed in on one. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Hint } from "../atoms/Hint";
import { Switch } from "../atoms/Switch";
import { ButtonRow } from "../molecules/ButtonRow";
import { ChipGroup } from "../molecules/ChipGroup";
import { act } from "../state/api";
import { haOptions, saveSettings, toggled } from "../state/settings";
import { useStore } from "../state/store";
import { SettingsCard } from "./SettingsCard";

const short = (service: string) => service.replace("notify.mobile_app_", "").replace("notify.", "");

export function NotificationsCard() {
  const st = useStore().S.settings, ha = haOptions(), targets: string[] = st.notify_targets;
  return (
    <SettingsCard name="notifications" title="Phone notifications" summary={targets.length ? `To ${targets.map(short).join(", ")}` : "Off: no phone chosen"}>
      <Help>Sent through the Home Assistant Companion app, with buttons to start the next round, skip, or tick a reminder off.</Help>
      {ha.notify.length > 0 ? (
        <ChipGroup title="Send to" icon="notifications" choices={ha.notify.map((service) => ({ value: service, text: short(service) }))} chosen={targets}
          onPick={(service) => saveSettings({ notify_targets: toggled(targets, service) })} />
      ) : <Hint>{ha.ready ? "No phones found. Install the Home Assistant Companion app and sign in." : "Looking for your phones…"}</Hint>}
      <div>
        <Switch label="When a focus round or break ends" on={st.notify_pomodoro} onChange={(notify_pomodoro) => saveSettings({ notify_pomodoro })} />
        <Switch label="Task reminders" on={st.notify_reminders} onChange={(notify_reminders) => saveSettings({ notify_reminders })} />
      </div>
      {targets.length > 0 && <ButtonRow><Button kind="outlined" icon="notifications" onClick={() => act("POST", "api/notify-test", undefined, "Sent a test notification")}>Send a test</Button></ButtonRow>}
    </SettingsCard>
  );
}
