import { defineConfig, mergeConfig, type Plugin } from "vite";
import shared from "./vite.config";

/** Puts the page's code and styles into the page itself, so the valley is one file that opens anywhere, such as in a Claude artifact. */
const oneFile: Plugin = {
  name: "one-file",
  enforce: "post",
  generateBundle(_, bundle) {
    for (const page of Object.values(bundle)) {
      if (page.type !== "asset" || !page.fileName.endsWith(".html")) continue;
      page.source = String(page.source)
        .replace(/<script type="module"[^>]* src="\.\/([^"]+)"><\/script>/, "")
        .replace(/<link rel="stylesheet"[^>]* href="\.\/([^"]+)">/g, (_tag, file) => {
          const styles = bundle[file]; delete bundle[file];
          return `<style>${styles.type === "asset" ? styles.source : ""}</style>`;
        });
      for (const [file, code] of Object.entries(bundle)) {
        if (code.type !== "chunk") continue;
        const script = code.code.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
        page.source = page.source.replace("</body>", () => `<script type="module">${script}</script>\n</body>`);
        delete bundle[file];
      }
    }
  },
};

const config = mergeConfig(shared, { plugins: [oneFile], build: { outDir: "single" } });
config.build.rollupOptions = { input: "landfall.html" }; // in place of the usual pages
export default defineConfig(config);
