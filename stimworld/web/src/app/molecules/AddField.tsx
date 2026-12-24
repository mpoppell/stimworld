/* AddField (molecule)
   For: typing something and pressing Enter to add it to the list above.
   Remember: it empties itself once it's added, ready for the next. If it couldn't be added, what was typed stays. */
import { useState } from "react";
import { TextField } from "../atoms/TextField";

export function AddField({ label, onAdd }: { label: string; onAdd: (text: string) => Promise<unknown> }) {
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const add = async () => {
    setAdding(true);
    try { await onAdd(text.trim()); setText(""); }
    finally { setAdding(false); }
  };
  return <TextField label={label} value={text} maxLength={300} readOnly={adding} onText={setText} onKeyDown={(e) => { if (e.key === "Enter" && text.trim() && !adding) add(); }} />;
}
