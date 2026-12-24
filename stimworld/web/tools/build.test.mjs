// The build itself: what vite.config.ts has to get right for components to stay apart.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "vite";

test("two components with the same file name keep their own styles", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "build-"));
  t.after(() => rmSync(root, { recursive: true }));
  for (const [folder, width] of [["pages", 1], ["panels", 2]]) {
    mkdirSync(join(root, folder));
    writeFileSync(join(root, folder, "Settings.module.css"), `.box { width: ${width}px; }`);
  }
  writeFileSync(join(root, "index.html"), "");
  writeFileSync(join(root, "landfall.html"), "");
  writeFileSync(join(root, "gallery.html"), '<script type="module" src="./main.js"></script>');
  writeFileSync(join(root, "main.js"), ["pages", "panels"].map((folder, i) =>
    `import s${i} from "./${folder}/Settings.module.css"; console.log(s${i}.box);`).join("\n"));
  const { output } = await build({
    root, logLevel: "silent", build: { write: false },
    configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)),
  });
  const css = String(output.find((file) => file.fileName.endsWith(".css")).source);
  const classes = [...css.matchAll(/\.([\w-]+)\s*\{/g)].map(([, name]) => name);
  assert.equal(new Set(classes).size, 2, css);
});

test("the valley also builds into one file that needs no other", async () => {
  const { output } = await build({
    root: fileURLToPath(new URL("..", import.meta.url)), logLevel: "silent", build: { write: false },
    configFile: fileURLToPath(new URL("../vite.single.config.ts", import.meta.url)),
  });
  assert.deepEqual(output.map((file) => file.fileName), ["landfall.html"]);
  const page = String(output[0].source);
  assert.doesNotMatch(page, /(?:src|href)="\.\//);
  assert.equal(page.match(/<\/script>/g).length, 1, "code that says </script> would end the page's own script early");
});
