// The rules for components (AGENTS.md), each broken on purpose in a small made-up project.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkComponents, checkMap, componentMap } from "./components.mjs";

const note = (name, kind, purpose = "testing.") => `/* ${name} (${kind})\n   For: ${purpose}\n   Remember: nothing. */\n`;
const GOOD = {
  "app/atoms/Dot.tsx": note("Dot", "atom", "a dot.") + 'import styles from "./Dot.module.css";\nexport const Dot = () => <i className={styles.dot} />;\n',
  "app/atoms/Dot.module.css": ".dot { color: var(--md-sys-color-primary); }\n",
  "app/atoms/Dot.gallery.tsx": 'import { Dot } from "./Dot";\nexport default { Normal: <Dot /> };\n',
  "app/molecules/Row.tsx": note("Row", "molecule", "a row\n   of dots.") + 'import { Dot } from "../atoms/Dot";\nexport const Row = () => <Dot />;\n',
  "app/molecules/Row.gallery.tsx": 'import { Row } from "./Row";\nexport default { Normal: <Row /> };\n',
  "app/state/dates.ts": note("dates", "state", "working out days.") + "export const day = 1;\n",
};

function project(t, changes = {}) {
  const root = mkdtempSync(join(tmpdir(), "components-"));
  t.after(() => rmSync(root, { recursive: true }));
  for (const [path, text] of Object.entries({ ...GOOD, ...changes })) {
    if (text === null) continue;
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** Breaks one thing and expects one problem that names the file and says what's wrong. */
function broken(name, changes, file, says) {
  test(name, (t) => {
    const problems = checkComponents(project(t, changes));
    assert.equal(problems.length, 1, problems.join("\n"));
    assert.ok(problems[0].startsWith(`${file}: `) && says.test(problems[0]), problems[0]);
  });
}

const dot = GOOD["app/atoms/Dot.tsx"];

test("a project that follows the rules has no problems", (t) => assert.deepEqual(checkComponents(project(t)), []));

broken("a small part can't use a bigger one", { "app/atoms/Dot.tsx": dot + 'import { Row } from "../molecules/Row";\n' },
  "app/atoms/Dot.tsx", /molecules\/Row/);
broken("not even spread over several lines", { "app/atoms/Dot.tsx": dot + 'export {\n  Row,\n} from "../molecules/Row";\n' },
  "app/atoms/Dot.tsx", /molecules\/Row/);
broken("shared data can't use a component", { "app/state/dates.ts": GOOD["app/state/dates.ts"] + 'import { Dot } from "../atoms/Dot";\n' },
  "app/state/dates.ts", /atoms\/Dot/);
broken("a file can't pass 20 KB", { "app/atoms/Dot.tsx": dot + "// " + "x".repeat(20 * 1024) },
  "app/atoms/Dot.tsx", /20 KB/);
broken("styles can't pass 20 KB either", { "app/atoms/Dot.module.css": `/* ${"x".repeat(20 * 1024)} */` },
  "app/atoms/Dot.module.css", /20 KB/);
broken("every file needs its note", { "app/atoms/Dot.tsx": dot.slice(dot.indexOf("import")) },
  "app/atoms/Dot.tsx", /note/);
broken("a note copied from another component is found", { "app/atoms/Dot.tsx": dot.replace("Dot (atom)", "Icon (atom)") },
  "app/atoms/Dot.tsx", /Dot \(atom\)/);
broken("every component is in the gallery", { "app/atoms/Dot.gallery.tsx": null },
  "app/atoms/Dot.tsx", /Dot\.gallery\.tsx/);
test("but a whole page needn't be, because it's seen in the app", (t) =>
  assert.deepEqual(checkComponents(project(t, { "app/pages/Day.tsx": note("Day", "page") })), []));
test("nor need the valley's tools, because they only work with the whole valley built", (t) =>
  assert.deepEqual(checkComponents(project(t, { "valley/tools/Editor.tsx": note("Editor", "tool") })), []));
broken("styles can't hold a colour code", { "app/atoms/Dot.module.css": ".dot { color: #fff; }" },
  "app/atoms/Dot.module.css", /#fff/);
broken("or a colour written another way", { "app/atoms/Dot.module.css": ".dot { color: rgb(1 2 3 / 0.5); }" },
  "app/atoms/Dot.module.css", /rgb\(/);
broken("or a colour by name", { "app/atoms/Dot.module.css": ".dot { border: 1px solid white; }" },
  "app/atoms/Dot.module.css", /white/);
broken("a component can't hold a colour code", { "app/atoms/Dot.tsx": dot + 'const c = "#a1b2c3";\n' },
  "app/atoms/Dot.tsx", /#a1b2c3/);
broken("a file has to be in one of the known folders", { "app/things/Odd.tsx": note("Odd", "thing") },
  "app/things/Odd.tsx", /folder/);

broken("a bigger part can't be reached through its folder", { "app/atoms/Dot.tsx": dot + 'import { Row } from "../molecules";\n' },
  "app/atoms/Dot.tsx", /app\/molecules/);
broken("or by its full file name", { "app/atoms/Dot.tsx": dot + 'import { Row } from "../molecules/Row.js";\n' },
  "app/atoms/Dot.tsx", /molecules\/Row/);
broken("folders belong to one half of the project", { "app/panels/Odd.ts": note("Odd", "panel") }, "app/panels/Odd.ts", /folder/);
broken("nothing sits outside the app and the valley", { "components/Odd.tsx": note("Odd", "atom") }, "components/Odd.tsx", /folder/);
broken("only TypeScript", { "app/atoms/Odd.jsx": note("Odd", "atom") }, "app/atoms/Odd.jsx", /\.tsx/);
broken("a model can't hold a colour the three.js way", { "app/atoms/Dot.tsx": dot + "const c = 0xe1b463;\n" }, "app/atoms/Dot.tsx", /0xe1b463/);
broken("a component can't style with a colour's name", { "app/atoms/Dot.tsx": dot + 'const s = { backgroundColor: "white" };\n' },
  "app/atoms/Dot.tsx", /white/);
broken("styles can't use a rarer colour name", { "app/atoms/Dot.module.css": ".dot { color: whitesmoke; }" },
  "app/atoms/Dot.module.css", /whitesmoke/);

test("the valley's palette is the one place for its colours", (t) => {
  const root = project(t, { "valley/atoms/palette.ts": note("palette", "atom") + 'export const roof = "#a1b2c3";\n' });
  assert.deepEqual(checkComponents(root), []);
});

test("words that look like colours are fine in comments, class names and addresses", (t) => {
  const root = project(t, {
    "app/atoms/Dot.module.css": "/* was #fff, or white */\n.white, .tan:hover { color: var(--red); background: url(red.png); }\n",
    "app/atoms/Dot.tsx": dot + '// once "#fff"\nconst id = "#edBack";\nconst link = <a href="#add">white</a>;\n',
    "app/atoms/Dot.gallery.tsx": 'import { Dot } from "./Dot";\nexport default { "Bug #123": <Dot /> };\n',
  });
  assert.deepEqual(checkComponents(root), []);
});

test("the map has a line for each component, with what it uses and what uses it", (t) => {
  const map = componentMap(project(t));
  assert.match(map, /\*\*Dot\*\* .*a dot\. Used by Row\./);
  assert.match(map, /\*\*Row\*\* .*a row of dots\. Uses Dot\./);
  assert.match(map, /\*\*dates\*\* .*working out days\./);
});

test("an old map is a problem, a current one isn't", (t) => {
  const root = project(t), file = join(root, "MAP.md");
  assert.equal(checkMap(root, file).length, 1);
  writeFileSync(file, componentMap(root));
  assert.deepEqual(checkMap(root, file), []);
  writeFileSync(join(root, "app/atoms/Dot.tsx"), dot.replace("a dot.", "a big dot."));
  assert.match(checkMap(root, file)[0], /npm run map/);
});
