/* PlanCard (molecule)
   For: a task waiting for a time, in the list beside the planner's day, with how long it should take.
   Remember: it can be dragged, or picked with a tap and then given a time with another. */
import type { PointerEvent } from "react";
import { minutes } from "../state/dates";
import type { Estimate } from "../state/estimates";
import styles from "./PlanCard.module.css";

const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240];

export type PlanCardProps = {
  id: number;
  title: string;
  note?: string;
  estimate: Estimate;
  picked: boolean;
  onPick: () => void;
  onEstimate: (minutes: number) => void;
  onPointerDown?: (e: PointerEvent) => void;
};

export function PlanCard({ id, title, note, estimate, picked, onPick, onEstimate, onPointerDown }: PlanCardProps) {
  const lengths = [...new Set([...LENGTHS, estimate.m])].sort((a, b) => a - b);
  return (
    <li className={`${styles.card} ${picked ? styles.picked : ""}`} tabIndex={0} data-id={id} aria-pressed={picked} onPointerDown={onPointerDown}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); onPick(); } }}>
      <span className={styles.text}>{title}<small>{note}</small></span>
      <select aria-label={`How long ${title} takes`} title={`Estimate: ${estimate.from}`} value={estimate.m} onChange={(e) => onEstimate(Number(e.target.value))}>
        {lengths.map((m) => <option key={m} value={m}>{minutes(m)}{m === estimate.m && estimate.guess ? "?" : ""}</option>)}
      </select>
    </li>
  );
}
