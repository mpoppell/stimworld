import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Every address in the build is relative, because Home Assistant serves Stimworld under a long path of its own.
export default defineConfig({
  base: "./",
  plugins: [react()],
  // the parts the old screens still share: icons, colours and fonts
  resolve: { alias: { "@static": fileURLToPath(new URL("../app/static", import.meta.url)) } },
  build: {
    outDir: "../app/static/dist",
    emptyOutDir: true,
    target: "es2022",
    rollupOptions: { input: { gallery: "gallery.html" } },
  },
  css: { modules: { generateScopedName: "[name]_[local]" } },
});
