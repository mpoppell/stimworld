/* Health (page)
   For: your health, from Wellbeing, in four tabs: Today (doses, check-in, last night, what's running out), Sleep, Medicines and History.
   Remember: only Everything accounts get Health. Until Health takes over from Wellbeing, its buttons say so instead of changing anything. */
import { useState } from "react";
import { Help } from "../atoms/Help";
import { Segments } from "../atoms/Segments";
import { PageHead } from "../molecules/PageHead";
import { CheckinCard } from "../organisms/CheckinCard";
import { DoseList } from "../organisms/DoseList";
import { HealthHistory } from "../organisms/HealthHistory";
import { MedicineCard } from "../organisms/MedicineCard";
import { Resupply } from "../organisms/Resupply";
import { SleepCard } from "../organisms/SleepCard";
import { SleepWeek } from "../organisms/SleepWeek";
import { health, lastNight } from "../state/health";
import { useStore } from "../state/store";
import { toast } from "../state/toast";
import styles from "./Health.module.css";

const TABS = [{ value: "today", text: "Today" }, { value: "sleep", text: "Sleep" }, { value: "medicines", text: "Medicines" }, { value: "history", text: "History" }];
const SOON = () => toast("This works once Health takes over from Wellbeing. Use Wellbeing for now.");

export function Health() {
  useStore();
  const h = health();
  const [tab, setTab] = useState("today");
  const [night, setNight] = useState<string | undefined>(undefined);
  if (!h) return <div className={styles.page}><PageHead title="Health" /><Help>Copy your Wellbeing data first, in Settings → Health.</Help></div>;
  const last = lastNight(h.sleep.nights);
  const shown = h.sleep.nights.find((n) => n.night === night) ?? last;
  const open = (t: string) => () => setTab(t);
  return (
    <div className={styles.page}>
      <PageHead title="Health"><Segments label="Health" choices={TABS} value={tab} onPick={setTab} /></PageHead>
      {tab === "today" && (
        <div className={styles.columns}>
          <div className={styles.column}>
            <DoseList doses={h.doses} medicines={h.medicines} onTaken={SOON} />
            <CheckinCard checkin={h.checkin} onMood={SOON} onAnswer={SOON} />
          </div>
          <div className={styles.column}>
            <SleepCard night={last} goal={h.sleep.goal_min} look="compact" onOpen={open("sleep")} />
            <Resupply medicines={h.medicines} onOpen={open("medicines")} />
          </div>
        </div>
      )}
      {tab === "sleep" && (
        <div className={styles.halves}>
          <SleepCard night={shown} goal={h.sleep.goal_min} onChange={SOON} />
          <SleepWeek sleep={h.sleep} chosen={shown?.night} onPick={setNight} />
        </div>
      )}
      {tab === "medicines" && (
        <div className={styles.column}>
          <Resupply medicines={h.medicines} />
          <div className={styles.grid}>
            {h.medicines.map((m) => <MedicineCard key={m.id} medicine={m} doses={h.doses.filter((d) => d.medicine_id === m.id)} onLog={SOON} onRefill={m.runs_out ? SOON : undefined} />)}
          </div>
        </div>
      )}
      {tab === "history" && <HealthHistory days={h.history} />}
    </div>
  );
}
