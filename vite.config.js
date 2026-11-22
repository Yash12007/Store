import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Keep Apps/ and contents/ as project-root paths; they are served as-is and
  // are deliberately excluded from the generated dist/ deployment bundle.
  publicDir: false,
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
