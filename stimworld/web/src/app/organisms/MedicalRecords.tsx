/* MedicalRecords (organism)
   For: your medical records on Health's main page: appointments coming up, things to bring up, current health issues and allergies, with everything else (vaccinations, procedures, test results, past issues) folded below.
   Remember: onOpen and onAdd are given by the page. Resolved issues and done questions are kept, under Everything else. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Tag } from "../atoms/Tag";
import { Fold } from "../molecules/Fold";
import { dateText } from "../state/health";
import { todayIso } from "../state/dates";
import type { MedicalRecord } from "../state/types";
import styles from "./MedicalRecords.module.css";

const KIND: Record<MedicalRecord["kind"], string> = { issue: "Health issue", ask: "To bring up", visit: "Appointment", vaccination: "Vaccination",
  allergy: "Allergy", procedure: "Procedure", test: "Test result", record: "Record" };
const STATUS: Record<string, string> = { active: "Active", managed: "Under control", resolved: "Resolved", open: "To bring up", done: "Done" };

export type MedicalRecordsProps = { records: MedicalRecord[]; onOpen?: (r: MedicalRecord) => void; onAdd?: () => void };

export function MedicalRecords({ records, onOpen, onAdd }: MedicalRecordsProps) {
  const [rest, setRest] = useState(false);
  const today = todayIso();
  const groups: [string, MedicalRecord[]][] = [
    ["Coming up", records.filter((r) => r.kind === "visit" && (r.due_day ?? "") >= today).sort((a, b) => (a.due_day ?? "").localeCompare(b.due_day ?? ""))],
    ["To bring up", records.filter((r) => r.kind === "ask" && r.status !== "done")],
    ["Health issues", records.filter((r) => r.kind === "issue" && r.status !== "resolved")],
    ["Allergies", records.filter((r) => r.kind === "allergy" && r.status !== "resolved")],
  ];
  const shown = new Set(groups.flatMap(([, rs]) => rs));
  const others = records.filter((r) => !shown.has(r));
  const row = (r: MedicalRecord, kind = false) => (
    <li key={r.id}>
      <button type="button" className={styles.row} onClick={onOpen && (() => onOpen(r))}>
        <span className={styles.what}><strong>{r.title}</strong><small>{[kind && KIND[r.kind], r.region, r.who, r.notes].filter(Boolean).join(" · ")}</small></span>
        {r.kind === "visit" && r.due_day ? <Tag>{dateText(r.due_day)}</Tag> : r.status && STATUS[r.status] && r.kind !== "ask" ? <Tag>{STATUS[r.status]}</Tag> : null}
      </button>
    </li>
  );
  return (
    <section className={styles.box}>
      <div className={styles.head}>
        <h3>Medical</h3>
        {onAdd && <Button kind="text" icon="add" onClick={onAdd}>Add</Button>}
      </div>
      {!records.length && <Help>Health issues, allergies, vaccinations, appointments and anything else to keep, such as your blood type.</Help>}
      {groups.filter(([, rs]) => rs.length).map(([title, rs]) => (
        <div key={title} className={styles.group}><h4>{title}</h4><ul>{rs.map((r) => row(r))}</ul></div>
      ))}
      {others.length > 0 && (
        <Fold title="Everything else" hint={String(others.length)} open={rest} onToggle={setRest}>
          <ul>{others.map((r) => row(r, true))}</ul>
        </Fold>
      )}
    </section>
  );
}
