/* answers (state)
   For: asking the server for something only one part of the screen needs, such as what a meeting is connected to.
   Remember: anything in `S` is already here and stays fresh by itself, so look there first. */
import { useEffect, useState } from "react";
import { api } from "./api";
import { toast } from "./toast";

/** The answers to these addresses, once all have arrived, and a way to ask again. It also asks again when `fresh` changes.
    `quiet` is for extras nobody asked for: if they can't be had, nothing is said. */
export function useAnswers<T>(paths: string[], fresh?: unknown, { quiet = false } = {}): [answers: T[] | null, again: () => void] {
  const [answers, setAnswers] = useState<T[] | null>(null);
  const [times, setTimes] = useState(0);
  const key = paths.join("\n");
  useEffect(() => {
    let current = true;
    Promise.all(key.split("\n").filter(Boolean).map((path) => api("GET", path)))
      .then((all) => { if (current) setAnswers(all); }, (err: Error) => { if (current && !quiet) toast(err.message, { error: true }); });
    return () => { current = false; };
  }, [key, times, fresh, quiet]);
  return [answers, () => setTimes((n) => n + 1)];
}
