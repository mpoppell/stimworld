/* RuleValues (organism)
   For: each value of an Asana field: whether its tasks come in, and which marker they get.
   Remember: it's the opened part of one rule in FieldRules. */
import { Help } from "../atoms/Help";
import { Segments } from "../atoms/Segments";
import { SmallSelect } from "../atoms/SmallSelect";
import { type Bring, bringOf, type FieldRule, type FieldValue, MARKER_NAMES, setBring, setMarker } from "../state/asana-rules";
import styles from "./RuleValues.module.css";

const CHOICES = [{ value: "in", text: "Always" }, { value: "", text: "Maybe" }, { value: "out", text: "Never" }];

export function RuleValues({ rule: r, values, onChange }: { rule: FieldRule; values: FieldValue[]; onChange: (changes: Partial<FieldRule>) => void }) {
  return (
    <>
      <table className={styles.values}>
        <thead><tr><th>Value</th><th>Bring in?</th><th>Shows as</th></tr></thead>
        <tbody>
          {values.map(({ name, count, in: inside }) => {
            const bring = bringOf(r, name);
            return (
              <tr key={name} className={bring && styles[bring]}>
                <td><span>{name}</span><small> {count ? `${count} open${inside !== undefined ? `, ${inside} in` : ""}` : "none open"}</small></td>
                <td><Segments label={`Bring in ${name}`} size="small" choices={CHOICES} value={bring} onPick={(to) => onChange(setBring(r, name, to as Bring))} /></td>
                <td><SmallSelect label={`${name} shows as`} value={r.markers[name] ?? ""} options={MARKER_NAMES} onPick={(marker) => onChange(setMarker(r, name, marker))} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Help small>Always: comes in whatever else. Never: stays out whatever else. Maybe: comes in if another rule brings it in.</Help>
    </>
  );
}
