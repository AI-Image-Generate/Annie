import { defineConfig } from "vite";

// Relative base so the built site works from any GitHub Pages path.
export default defineConfig({
  base: "./",
  build: { target: "es2022", sourcemap: false },
});
