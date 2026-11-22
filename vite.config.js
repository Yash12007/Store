import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Static integration data is mirrored here without changing its source of
  // truth in the project-root Apps/ and contents/ folders.
  publicDir: "public",
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
