import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Every address in the build is relative, because Home Assistant serves Stimworld under a long path of its own.
export default defineConfig({
  base: "./",
  plugins: [react()],
  // the parts the valley shares too: icons, colours and fonts
  resolve: { alias: { "@static": fileURLToPath(new URL("../app/static", import.meta.url)) } },
  build: {
    outDir: "../app/static/dist",
    emptyOutDir: true,
    target: "es2022",
    rollupOptions: { input: { index: "index.html", gallery: "gallery.html", landfall: "landfall.html" } },
  },
  // the code at the end keeps two files with the same name apart
  // the colour library imports its own files without ".js", which only a bundler follows, so the tests bundle it too
  test: { include: ["src/**/*.test.{ts,tsx}"], server: { deps: { inline: ["@material/material-color-utilities"] } } },
  css: { modules: { generateScopedName: "[name]_[local]_[hash:base64:5]" } },
});
