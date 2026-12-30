/* NotificationsCard (organism)
   For: where Stimworld's notifications go: every browser that has joined, and the phone for the sides, streams and tasks you choose.
   Remember: browsers come from Home Assistant's HTML5 push and phones from its Companion app. Until a browser has joined, the phone
   gets everything, as before, so the phone choices only show once there's a browser. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Hint } from "../atoms/Hint";
import { Switch } from "../atoms/Switch";
import { ButtonRow } from "../molecules/ButtonRow";
import { ChipGroup } from "../molecules/ChipGroup";
import { FormGrid } from "../molecules/FormGrid";
import { act } from "../state/api";
import { haOptions, saveSettings, toggled, whoGetsNotifications } from "../state/settings";
import { useStore } from "../state/store";
import { SettingsCard } from "./SettingsCard";

const short = (service: string) => service.replace("notify.mobile_app_", "").replace("notify.", "");

export function NotificationsCard() {
  const { S } = useStore(), st = S.settings, ha = haOptions(), targets: string[] = st.notify_targets, off: string[] = st.notify_browsers_off ?? [];
  const phoneFor: { home: boolean; work: boolean; streams: number[] } = st.phone_for ?? { home: false, work: false, streams: [] };
  const reach = whoGetsNotifications(ha.browsers, st);
  const sides = [phoneFor.home && "home", phoneFor.work && "work", ...phoneFor.streams.map(String)].filter(Boolean) as string[];
  const pickPhoneFor = (value: string) => saveSettings({ phone_for: value === "home" || value === "work" ? { ...phoneFor, [value]: !phoneFor[value] }
    : { ...phoneFor, streams: toggled(phoneFor.streams.map(String), value).map(Number) } });
  const summary = [reach.browsers.length && `${reach.browsers.length} browser${reach.browsers.length === 1 ? "" : "s"}`, reach.phones.map(short).join(", ")].filter(Boolean).join(" and ");
  return (
    <SettingsCard name="notifications" title="Notifications" summary={summary ? `To ${summary}` : "Off: nothing chosen"}>
      <FormGrid title="Browsers">
        {ha.browsers.length > 0
          ? ha.browsers.map((b) => <Switch key={b.entity_id} label={b.name} on={!off.includes(b.entity_id)} onChange={() => saveSettings({ notify_browsers_off: toggled(off, b.entity_id) })} />)
          : <>
            <Hint>{ha.ready ? "No browsers yet. In Home Assistant, add HTML5 Push Notifications, then turn on push in your profile in each browser." : "Looking for your browsers…"}</Hint>
            {ha.ready && <ButtonRow>
              <Button kind="text" icon="open_in_new" href="/config/integrations/dashboard/add?domain=html5" target="_top">Add HTML5 push</Button>
              <Button kind="text" icon="person" href="/profile" target="_top">Open your profile</Button>
            </ButtonRow>}
          </>}
      </FormGrid>
      <FormGrid title="Phones">
        <Help>Sent through the Home Assistant Companion app, with buttons to start the next round, skip, or tick a reminder off.</Help>
        {ha.notify.length > 0 ? (
          <ChipGroup title="Send to" icon="phone" choices={ha.notify.map((service) => ({ value: service, text: short(service) }))} chosen={targets}
            onPick={(service) => saveSettings({ notify_targets: toggled(targets, service) })} />
        ) : <Hint>{ha.ready ? "No phones found. Install the Home Assistant Companion app and sign in." : "Looking for your phones…"}</Hint>}
        {ha.browsers.length > 0 && <>
          <ChipGroup title="Also send to my phone for" chosen={sides} onPick={pickPhoneFor}
            choices={[{ value: "home", text: "Home" }, { value: "work", text: "Work" }, ...S.streams.filter((s) => !s.archived).map((s) => ({ value: String(s.id), text: s.name }))]} />
          <Hint>Or switch on "Send to my phone" in a task's More details.</Hint>
        </>}
      </FormGrid>
      {ha.ready && !reach.browsers.length && !reach.phones.length && <Hint>Nothing can get notifications: switch on a browser or choose a phone.</Hint>}
      <div>
        <Switch label="When a focus round or break ends" on={st.notify_pomodoro} onChange={(notify_pomodoro) => saveSettings({ notify_pomodoro })} />
        <Switch label="Task reminders" on={st.notify_reminders} onChange={(notify_reminders) => saveSettings({ notify_reminders })} />
      </div>
      {(reach.browsers.length > 0 || targets.length > 0) && <ButtonRow><Button kind="outlined" icon="notifications" onClick={() => act("POST", "api/notify-test", undefined, "Sent a test notification")}>Send a test</Button></ButtonRow>}
    </SettingsCard>
  );
}
