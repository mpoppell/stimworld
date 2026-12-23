// The rules for React components, and the map of what each one is for. The rules are explained in AGENTS.md.
//   node tools/components.mjs           check the rules, and that the map is up to date
//   node tools/components.mjs --write   write the map again
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_KB = 20;
const AREAS = { app: "The app", valley: "The Landfall valley" };
// Folder: what one thing in it is called, and its size. A file may use its own size or smaller.
const FOLDERS = {
  state: ["state", 0], world: ["world", 0],
  atoms: ["atom", 1], molecules: ["molecule", 2],
  organisms: ["organism", 3], land: ["land", 3], panels: ["panel", 3],
  pages: ["page", 4], tools: ["tool", 4],
};
const PALETTE = "valley/atoms/palette.ts"; // the one place for the valley's colours

const COLOUR_CODE = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i;
const COLOUR_NAME = new RegExp("(?<![\\w.-])(?:black|white|gr[ae]y|silver|red|green|blue|yellow|orange|purple|pink|brown|gold"
  + "|beige|cream|ivory|tan|teal|navy|maroon|olive|lime|aqua|cyan|magenta|fuchsia|violet|indigo|crimson|coral|salmon|tomato|khaki)(?![\\w.-])", "i");

/** Every source file under app/ and valley/, with what the rules need to know about it. */
function readFiles(root) {
  const files = new Map();
  for (const area of Object.keys(AREAS)) {
    if (!existsSync(join(root, area))) continue;
    for (const entry of readdirSync(join(root, area), { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !/\.(tsx?|css)$/.test(entry.name)) continue;
      const path = join(entry.parentPath, entry.name).slice(root.length + 1).replaceAll("\\", "/");
      const text = readFileSync(join(root, path), "utf8");
      const [kind, size] = FOLDERS[path.split("/")[1]] ?? [];
      files.set(path, {
        path, text, area, kind, size,
        type: /\.gallery\.tsx$/.test(path) ? "gallery" : path.endsWith(".css") ? "styles" : "code",
        name: basename(path).replace(/\..*$/, ""),
      });
    }
  }
  for (const file of files.values()) {
    file.uses = file.type === "styles" ? [] : [...file.text.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'](\.[^"']+)["']/g)]
      .map(([, to]) => posix.join(posix.dirname(file.path), to))
      .map((to) => files.get(to) ?? files.get(`${to}.tsx`) ?? files.get(`${to}.ts`))
      .filter((used) => used?.type === "code");
  }
  return [...files.values()].sort((a, b) => a.path.localeCompare(b.path, "en"));
}

/** The note at the top of a file: { title: "Dot (atom)", purpose: "a dot." }, or null. */
function readNote(text) {
  const note = text.match(/^\/\*\s*(.+?)\s*\n\s*For:\s*([\s\S]+?)\s*(?:\n\s*Remember:[\s\S]*?)?\*\//);
  return note && { title: note[1], purpose: note[2].replace(/\s+/g, " ") };
}

function findColour({ type, text }) {
  const live = text.replace(/\/\*[\s\S]*?\*\//g, "");
  if (type === "styles") {
    // only what comes after a property's name, without addresses and var(--names)
    const values = [...live.matchAll(/:([^;{}]*)(?=[;}])/g)].map(([, value]) => value.replace(/url\([^)]*\)|--[\w-]+/g, "")).join(";");
    return (values.match(COLOUR_CODE) ?? values.match(COLOUR_NAME))?.[0];
  }
  const strings = live.replace(/(^|\s)\/\/.*$/gm, "").match(/(["'`])(?:\\.|(?!\1)[\s\S])*\1/g) ?? [];
  return strings.join(";").match(COLOUR_CODE)?.[0];
}

/** What breaks the rules, one line each, starting with the file. Empty when all is well. */
export function checkComponents(root) {
  const files = readFiles(root), paths = new Set(files.map((file) => file.path)), problems = [];
  for (const file of files) {
    const problem = (what) => problems.push(`${file.path}: ${what}`);
    if (!file.kind) {
      problem(`isn't in a known folder. Use one of ${Object.keys(FOLDERS).join(", ")}.`);
      continue;
    }
    const size = Buffer.byteLength(file.text) / 1024;
    if (size > MAX_KB) problem(`is ${size.toFixed(1)} KB, over the ${MAX_KB} KB limit. Split it into smaller parts.`);
    const colour = file.path !== PALETTE && findColour(file);
    if (colour) problem(`has its own colour, ${colour}. Use one from the theme, such as var(--md-sys-color-primary)${file.area === "valley" ? `, or ${PALETTE}` : ""}.`);
    if (file.type !== "code") continue;

    for (const used of file.uses) {
      if (used.size > file.size) problem(`uses ${used.path}, which is bigger than it is. Take what it needs as an option instead.`);
    }
    const title = `${file.name} (${file.kind})`, note = readNote(file.text);
    if (note?.title !== title) problem(`needs a note at the very top: /* ${title}, then a "For:" line and a "Remember:" line.`);
    const example = file.path.replace(/\.tsx$/, ".gallery.tsx");
    if (file.size > 0 && file.path.endsWith(".tsx") && !paths.has(example)) problem(`isn't in the gallery. Add ${basename(example)} beside it.`);
  }
  return problems;
}

/** The map, as Markdown: one line for each file, saying what it's for, what it uses and what uses it. */
export function componentMap(root) {
  const files = readFiles(root).filter((file) => file.type === "code" && file.kind);
  const names = (list) => [...new Set(list.map((file) => file.name))].join(", ");
  const out = ["# Component map", "", "Written by `npm run map` in `stimworld/web`. Don't edit it by hand. Paths start from `stimworld/web/src/`."];
  for (const [area, title] of Object.entries(AREAS)) {
    for (const folder of Object.keys(FOLDERS)) {
      const here = files.filter((file) => file.path.startsWith(`${area}/${folder}/`));
      if (!here.length) continue;
      out.push("", `## ${title}: ${folder}`, "");
      for (const file of here) {
        const usedBy = files.filter((other) => other.uses.includes(file));
        out.push([`- **${file.name}** \`${file.path}\`: ${readNote(file.text)?.purpose ?? "(no note)"}`,
          file.uses.length ? `Uses ${names(file.uses)}.` : "", usedBy.length ? `Used by ${names(usedBy)}.` : ""].filter(Boolean).join(" "));
      }
    }
  }
  return `${out.join("\n")}\n`;
}

export function checkMap(root, file) {
  const same = existsSync(file) && readFileSync(file, "utf8").replaceAll("\r\n", "\n") === componentMap(root);
  return same ? [] : [`${basename(file)}: is out of date. Run npm run map in stimworld/web.`];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const web = dirname(dirname(fileURLToPath(import.meta.url)));
  const root = join(web, "src"), map = join(web, "../../docs/COMPONENTS.md");
  if (process.argv.includes("--write")) {
    writeFileSync(map, componentMap(root));
  } else {
    const problems = [...checkComponents(root), ...checkMap(root, map)];
    problems.forEach((problem) => console.error(problem));
    if (problems.length) process.exit(1);
    console.log("Every component follows the rules, and the map is up to date.");
  }
}
