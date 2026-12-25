/* Health (page)
   For: your health, from Wellbeing, in four tabs: Today (doses, check-in, last night, what's running out, medical records), Sleep, Medicines and History.
   Remember: only Everything accounts get Health. A medicine's name, card or Running out row opens its sheet. Until Stimworld takes over from Wellbeing (Settings → Health), its buttons say so instead of changing anything. */
import { useState } from "react";
import { Help } from "../atoms/Help";
import { Segments } from "../atoms/Segments";
import { PageHead } from "../molecules/PageHead";
import { CheckinCard } from "../organisms/CheckinCard";
import { DoseList } from "../organisms/DoseList";
import { HealthHistory } from "../organisms/HealthHistory";
import { MedicalRecords } from "../organisms/MedicalRecords";
import { MedicineCard } from "../organisms/MedicineCard";
import { MedicineSheet } from "../organisms/MedicineSheet";
import { Resupply } from "../organisms/Resupply";
import { SleepCard } from "../organisms/SleepCard";
import { NightDialog } from "../organisms/NightDialog";
import { RecordDialog } from "../organisms/RecordDialog";
import { RefillDialog } from "../organisms/RefillDialog";
import { SleepWeek } from "../organisms/SleepWeek";
import { act } from "../state/api";
import { canChange, health, lastNight, medicineRequest } from "../state/health";
import type { MedicalRecord, Medicine, Night } from "../state/types";
import { useStore } from "../state/store";
import { toast } from "../state/toast";
import styles from "./Health.module.css";

const TABS = [{ value: "today", text: "Today" }, { value: "sleep", text: "Sleep" }, { value: "medicines", text: "Medicines" }, { value: "history", text: "History" }];
const WAIT = () => toast("This works once Stimworld takes over from Wellbeing, in Settings → Health. Use Wellbeing until then.");

export function Health() {
  const { ui } = useStore();
  const h = health();
  const [tab, setTab] = useState("today");
  const [night, setNight] = useState<string | undefined>(undefined);
  const [picked, setPicked] = useState<number | null>(null);
  const medicineId = picked ?? ui.medicine ?? null;  // opened here, or from a connection (#/health/medicine/3)
  const setMedicineId = (id: number | null) => { setPicked(id); if (id === null && ui.medicine != null) location.hash = "#/health"; };
  const [editing, setEditing] = useState<{ night?: Night; record?: MedicalRecord | "new"; refill?: Medicine } | null>(null);
  if (!h) return <div className={styles.page}><PageHead title="Health" /><Help>Copy your Wellbeing data first, in Settings → Health.</Help></div>;
  const last = lastNight(h.sleep.nights);
  const shown = h.sleep.nights.find((n) => n.night === night) ?? last;
  const open = (t: string) => () => setTab(t);
  const medicine = h.medicines.find((m) => m.id === medicineId);
  const can = canChange(h), close = () => setEditing(null);
  // every change waits until Stimworld has the log; before that they say why
  const when = <A extends unknown[]>(fn: (...a: A) => unknown) => (can ? fn : WAIT) as (...a: A) => void;
  const logDose = (m: Medicine) => act("POST", `/api/health/medicines/${m.id}/log`, {}, `Logged ${m.name}`);
  const sheet = medicine && (
    <MedicineSheet medicine={medicine} others={h.medicines.filter((m) => m !== medicine)} onClose={() => setMedicineId(null)}
      onChange={when((change) => { const [method, path, body] = medicineRequest(medicine, change); return act(method, path, body); })}
      onLog={when(() => logDose(medicine))} onRefill={when(() => setEditing({ refill: medicine }))} />
  );
  const dialog = editing?.night ? (
    <NightDialog night={editing.night} onClose={close}
      onSave={(start, end) => { close(); act("PUT", `/api/health/nights/${editing.night!.night}`, { start, end }, "Night saved"); }}
      onRemove={() => { close(); act("DELETE", `/api/health/nights/${editing.night!.night}`, undefined, "Night removed"); }} />
  ) : editing?.record ? (
    <RecordDialog record={editing.record === "new" ? undefined : editing.record} onClose={close}
      onSave={(fields) => { close(); const r = editing.record;
        act(r === "new" ? "POST" : "PUT", r === "new" ? "/api/health/records" : `/api/health/records/${r!.id}`, fields, "Saved"); }}
      onDelete={editing.record === "new" ? undefined : () => { close(); act("DELETE", `/api/health/records/${(editing.record as MedicalRecord).id}`, undefined, "Deleted"); }} />
  ) : editing?.refill ? (
    <RefillDialog medicine={editing.refill} onClose={close}
      onSave={(refill) => { close(); act("POST", `/api/health/medicines/${editing.refill!.id}/refill`, refill, `Refilled ${editing.refill!.name}`); }} />
  ) : null;
  return (
    <div className={styles.page}>
      <PageHead title="Health"><Segments label="Health" choices={TABS} value={tab} onPick={setTab} /></PageHead>
      {tab === "today" && (
        <div className={styles.columns}>
          <div className={styles.column}>
            <DoseList doses={h.doses} medicines={h.medicines} onTaken={when((d) => act("POST", `/api/health/doses/${d.id}`, { verb: "taken" }))} />
            <CheckinCard checkin={h.checkin} onAnswer={when((key, chosen) => act("POST", "/api/health/checkin", { key, chosen }))} />
          </div>
          <div className={styles.column}>
            <SleepCard night={last} goal={h.sleep.goal_min} look="compact" onOpen={open("sleep")} />
            <Resupply medicines={h.medicines} onOpen={(m) => { setTab("medicines"); setMedicineId(m.id); }} />
            <MedicalRecords records={h.records} onOpen={when((record) => setEditing({ record }))} onAdd={when(() => setEditing({ record: "new" }))} />
          </div>
        </div>
      )}
      {tab === "sleep" && (
        <div className={styles.halves}>
          <SleepCard night={shown} goal={h.sleep.goal_min} onChange={shown ? when(() => setEditing({ night: shown })) : undefined} />
          <SleepWeek sleep={h.sleep} chosen={shown?.night} onPick={setNight} />
        </div>
      )}
      {tab === "medicines" && (
        <div className={styles.column}>
          <Resupply medicines={h.medicines} onOpen={(m) => setMedicineId(m.id)} />
          <div className={styles.grid}>
            {h.medicines.map((m) => <MedicineCard key={m.id} medicine={m} doses={h.doses.filter((d) => d.medicine_id === m.id)} onOpen={() => setMedicineId(m.id)} onLog={when(() => logDose(m))} onRefill={m.details.supply.enabled ? when(() => setEditing({ refill: m })) : undefined} />)}
          </div>
        </div>
      )}
      {tab === "history" && <HealthHistory days={h.history} />}
      {sheet}
      {dialog}
    </div>
  );
}
