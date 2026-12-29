// The rules for React components, and the map of what each one is for. The rules are explained in AGENTS.md.
//   node tools/components.mjs           check the rules, and that the map is up to date
//   node tools/components.mjs --write   write the map again
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { COLOUR_NAMES } from "./colour-names.mjs";

const MAX_KB = 20;
const AREAS = { app: "The app", valley: "The Landfall valley" };
// Folder: what one thing in it is called, and its size. A file may use its own size or smaller.
const FOLDERS = {
  state: ["state", 0], world: ["world", 0],
  atoms: ["atom", 1], molecules: ["molecule", 2],
  organisms: ["organism", 3], land: ["land", 3], panels: ["panel", 3],
  pages: ["page", 4], tools: ["tool", 4],
};
const ONLY_IN = { state: "app", pages: "app", world: "valley", land: "valley", panels: "valley", tools: "valley" };
const NOT_COMPONENTS = ["gallery", "styles", "main.tsx", "landfall.tsx", "for-tests.ts"]; // the gallery page, the shared styles, the start of the app and of the valley, and what the browser tests call
const SEEN_WHOLE = ["page", "tool"]; // seen in the app or the valley itself, so they need no gallery file
const PALETTE = "valley/atoms/palette.ts"; // the one place for the valley's colours
const SCHEME = "app/state/scheme.ts"; // the one place for the app's source colours, which theme.css and your own colours are built from

const COLOUR_CODE = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i;
const NAMES = `(?:${COLOUR_NAMES.join("|")})(?![\\w.-])`;
const COLOUR_NAME = new RegExp(`(?<![\\w.-])${NAMES}`, "i"); // anywhere in a CSS value
const COLOUR_SET = new RegExp(`(?:colou?r|background|fill|stroke)["']?\\s*[:=]\\s*\\{?\\s*["'\`](${NAMES})`, "i"); // color: "white"

/** The folder a path is in, as { kind, size }, or {} when it isn't one of the known folders. */
function place(path) {
  const [area, folder] = path.split("/");
  const known = area in AREAS && folder in FOLDERS && (ONLY_IN[folder] ?? area) === area;
  return known ? { kind: FOLDERS[folder][0], size: FOLDERS[folder][1] } : {};
}

/** Every source file for components, with what the rules need to know about it. */
function readFiles(root) {
  const files = new Map();
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.([cm]?[jt]sx?|css)$/.test(entry.name) || /\.(d|test)\.tsx?$/.test(entry.name)) continue;
    const path = join(entry.parentPath, entry.name).slice(root.length + 1).replaceAll("\\", "/");
    if (NOT_COMPONENTS.includes(path.split("/")[0])) continue;
    files.set(path, {
      path, text: readFileSync(join(root, path), "utf8"), area: path.split("/")[0], ...place(path),
      type: path.endsWith(".gallery.tsx") ? "gallery" : path.endsWith(".css") ? "styles" : "code",
      name: basename(path).replace(/\..*$/, ""),
    });
  }
  for (const file of files.values()) {
    file.imports = file.type === "styles" ? [] : [...file.text.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'](\.[^"']+)["']/g)]
      .map(([, to]) => posix.join(posix.dirname(file.path), to));
    file.uses = file.imports
      .map((to) => to.replace(/\.[jt]sx?$/, ""))
      .map((to) => [`${to}.tsx`, `${to}.ts`, `${to}/index.ts`, `${to}/index.tsx`].map((path) => files.get(path)).find(Boolean))
      .filter(Boolean);
  }
  return [...files.values()].sort((a, b) => a.path.localeCompare(b.path, "en"));
}

/** The note at the top of a file: { title: "Dot (atom)", purpose: "a dot." }, or null. */
function readNote(text) {
  const note = text.match(/^\/\*\s*(.+?)\s*\n\s*For:\s*([\s\S]+?)\s*(?:\n\s*Remember:[\s\S]*?)?\*\//);
  return note && { title: note[1], purpose: note[2].replace(/\s+/g, " ") };
}

function findColour({ type, text }) {
  if (type === "gallery") return undefined; // made-up data, where "Bug #123" is only a name
  const live = text.replace(/\/\*[\s\S]*?\*\//g, "");
  if (type === "styles") {
    // only what comes after a property's name, without addresses and var(--names)
    const values = [...live.matchAll(/:([^;{}]*)(?=[;}])/g)].map(([, value]) => value.replace(/url\([^)]*\)|--[\w-]+/g, "")).join(";");
    return (values.match(COLOUR_CODE) ?? values.match(COLOUR_NAME))?.[0];
  }
  const code = live.replace(/(^|\s)\/\/.*$/gm, "").replace(/\bhref=(["'])#.*?\1/g, "");
  const strings = code.match(/(["'`])(?:\\.|(?!\1)[\s\S])*\1/g) ?? [];
  return strings.join(";").match(COLOUR_CODE)?.[0] ?? code.match(/\b0x[\da-f]{6}\b/i)?.[0] ?? code.match(COLOUR_SET)?.[1];
}

const WIDTHS = { max: [599, 839, 1179, 1499], min: [600, 840, 1180, 1500] }; // the only screen widths (styles/tokens.css)
const SPACING = /^(?:padding|margin|gap|row-gap|column-gap|inset)(?:-[a-z]+)*$/;
const INLINE = { padding: "spacing", margin: "spacing", gap: "spacing", fontSize: "text", lineHeight: "text", borderRadius: "corner", zIndex: "layer" };
const USE = {
  text: "a text style, such as var(--type-body-md)", spacing: "a space, such as var(--sp-8)", corner: "a corner, such as var(--md-shape-sm)",
  layer: "a layer, such as var(--layer-menu)", speed: "a speed, such as var(--dur-short)", width: "max-width 599px, 839px, 1179px or 1499px (min-width 600px, 840px, 1180px or 1500px)",
};
const big = (px) => Math.abs(parseFloat(px)) > 3; // hairlines of 3px and less stay as they are

/** A size a file writes for itself instead of taking it from styles/tokens.css: "own spacing, 6px. Use …", or null. */
function findSize({ type, text }) {
  if (type === "gallery") return null;
  const say = (kind, value) => `own ${{ width: "screen width", text: "text size" }[kind] ?? kind}, ${value}. Use ${USE[kind]}`;
  const live = text.replace(/\/\*[\s\S]*?\*\//g, "");
  if (type === "styles") {
    for (const [, kind, px] of live.matchAll(/@media[^{]*?\((max|min)-width:\s*(\d+)px\)/g))
      if (!WIDTHS[kind].includes(Number(px))) return say("width", `${px}px`);
    for (const [, prop, value] of live.matchAll(/([a-z-]+)\s*:([^;{}]*)(?=[;}])/g)) {
      const px = [...value.replace(/var\([^)]*\)/g, "").matchAll(/-?\d*\.?\d+px/g)].map(([v]) => v);
      if ((prop === "font" || prop === "font-size" || prop === "line-height") && px.length) return say("text", px[0]);
      if (SPACING.test(prop) && px.some(big)) return say("spacing", px.find(big));
      if (/^border(?:-[a-z]+)*-radius$/.test(prop) && px.some(big)) return say("corner", px.find(big));
      if (prop === "z-index" && /^\s*[1-9]\d*\s*$/.test(value)) return say("layer", value.trim());
      if (/^transition(?:-duration|-delay)?$/.test(prop)) {
        const time = value.replace(/var\([^)]*\)/g, "").match(/\b\d*\.?\d+m?s\b/);
        if (time) return say("speed", time[0]);
      }
    }
    return null;
  }
  for (const [, inside] of live.matchAll(/style=\{\{([\s\S]*?)\}\}/g)) {
    for (const [, key, , value] of inside.matchAll(/\b([a-zA-Z]+)\s*:\s*(["'`]?)(-?[\d.]+)(?:px)?\2(?=\s*[,}]|\s*$)/g)) {
      const kind = Object.entries(INLINE).find(([name]) => key.startsWith(name))?.[1];
      if (kind && (kind === "layer" ? Number(value) > 0 : kind === "text" || big(value))) return say(kind, value);
    }
  }
  return null;
}

/** What breaks the rules, one line each, starting with the file. Empty when all is well. */
export function checkComponents(root) {
  const files = readFiles(root), paths = new Set(files.map((file) => file.path)), problems = [];
  for (const file of files) {
    const problem = (what) => problems.push(`${file.path}: ${what}`);
    if (!file.kind) {
      const folders = (area) => Object.keys(FOLDERS).filter((folder) => (ONLY_IN[folder] ?? area) === area).join(", ");
      problem(`isn't in a known folder. Use app/ with ${folders("app")}, or valley/ with ${folders("valley")}.`);
      continue;
    }
    if (/js|mjs|cjs/.test(file.path.split(".").pop())) {
      problem("is JavaScript. Make it .tsx, or .ts if it shows nothing.");
      continue;
    }
    const size = Buffer.byteLength(file.text) / 1024;
    if (size > MAX_KB) problem(`is ${size.toFixed(1)} KB, over the ${MAX_KB} KB limit. Split it into smaller parts.`);
    const colour = file.path !== PALETTE && file.path !== SCHEME && findColour(file);
    if (colour) problem(`has its own colour, ${colour}. Use one from the theme, such as var(--md-sys-color-primary)${file.area === "valley" ? `, or ${PALETTE}` : ""}.`);
    const own = findSize(file);
    if (own) problem(`has its ${own}, from styles/tokens.css.`);
    if (file.type !== "code") continue;

    for (const used of file.imports) {
      if (place(used).size > file.size) problem(`uses ${used}, which is bigger than it is. Take what it needs as an option instead.`);
    }
    const title = `${file.name} (${file.kind})`, note = readNote(file.text);
    if (note?.title !== title) problem(`needs a note at the very top: /* ${title}, then a "For:" line and a "Remember:" line.`);
    const example = file.path.replace(/\.tsx$/, ".gallery.tsx");
    if (file.size > 0 && !SEEN_WHOLE.includes(file.kind) && file.path.endsWith(".tsx") && !paths.has(example)) problem(`isn't in the gallery. Add ${basename(example)} beside it.`);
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
