/** Every component on one page, with its examples, in each theme and context. Files join by being named Name.gallery.tsx. */
import { useEffect, useState } from "react";
import { Button } from "../app/atoms/Button";
import { Dialogs } from "../app/organisms/Dialogs";
import type { Examples } from "./examples";
import styles from "./Gallery.module.css";

const THEMES = ["light", "dark"];
const CONTEXTS = ["home", "work", "both", "break"];
const files = import.meta.glob<Examples>("../{app,valley}/**/*.gallery.tsx", { eager: true, import: "default" });
const components = Object.entries(files).map(([path, examples]) => {
  const where = path.replace("../", "src/").replace(".gallery.tsx", "");
  const name = where.slice(where.lastIndexOf("/") + 1); // a component starts with a capital, and a plain function that builds a model doesn't
  return { where: `${where}.${/^[A-Z]/.test(name) ? "tsx" : "ts"}`, name, examples };
});

export function Gallery() {
  const [theme, setTheme] = useState("light");
  const [context, setContext] = useState("home");
  useEffect(() => {
    Object.assign(document.documentElement.dataset, { theme, context });
  }, [theme, context]);

  const pick = (choices: string[], now: string, set: (choice: string) => void) => choices.map((choice) => (
    <Button key={choice} kind={choice === now ? "tonal" : "outlined"} aria-pressed={choice === now} onClick={() => set(choice)}>
      {choice[0].toUpperCase() + choice.slice(1)}
    </Button>
  ));

  return (
    <main className={styles.page}>
      <h1>Stimworld components</h1>
      <div className={styles.switches}>
        {pick(THEMES, theme, setTheme)}
        {pick(CONTEXTS, context, setContext)}
      </div>
      {components.map(({ where, name, examples }) => (
        <section key={where} className={styles.component} data-component={name}>
          <h2>{name}</h2>
          <p className={styles.where}>{where}</p>
          <div className={styles.examples}>
            {Object.entries(examples).map(([example, shown]) => (
              <div key={example}>
                <p className={styles.name}>{example}</p>
                <div className={`${styles.example} ${where.startsWith("src/valley/") ? "valley" : ""}`} data-example={example}>{shown}</div>
              </div>
            ))}
          </div>
        </section>
      ))}
      <Dialogs />
    </main>
  );
}
