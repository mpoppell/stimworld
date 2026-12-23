// Finds names the old code uses but never imported, which nothing else notices until that code runs. Goes when old/ does.
import { spawnSync } from "node:child_process";

const { stdout } = spawnSync("npx", ["tsc", "--noEmit", "--allowJs", "--checkJs"], { encoding: "utf8", shell: process.platform === "win32", maxBuffer: 1 << 28 });
// not found, did you mean, not exported
const missing = stdout.split("\n").filter((line) => /error TS(2304|2552|2305|2614|2459|2724)\b/.test(line));
if (missing.length) {
  console.error(missing.join("\n"));
  process.exit(1);
}
