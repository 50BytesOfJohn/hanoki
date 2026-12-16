import { defineConfig } from "vite";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  root: path.resolve(import.meta.dirname, "src/renderer"),
  plugins: [
    TanStackRouterVite({
      target: "react",
      routesDirectory: path.resolve(import.meta.dirname, "src/renderer/routes"),
      generatedRouteTree: path.resolve(import.meta.dirname, "src/renderer/routeTree.gen.ts"),
      autoCodeSplitting: true,
      quoteStyle: "double",
    }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src/renderer"),
      "@shared": path.resolve(import.meta.dirname, "src/shared"),
      // The design system's source, by its real path. Through the workspace link Vite served a
      // second copy under node_modules that edits to packages/ui never refreshed.
      "@hanoki/ui/styles.css": path.resolve(
        import.meta.dirname,
        "packages/ui/src/styles/index.css",
      ),
      "@hanoki/ui/components": path.resolve(import.meta.dirname, "packages/ui/src/components"),
      "@hanoki/ui/primitives": path.resolve(import.meta.dirname, "packages/ui/src/primitives"),
      "@hanoki/ui/lib": path.resolve(import.meta.dirname, "packages/ui/src/lib"),
    },
  },
  build: {
    emptyOutDir: true,
    outDir: path.resolve(import.meta.dirname, ".vite/renderer/main_window"),
    // xterm 6 uses logical assignment in its mode-query parser. Targeting ES2021 keeps Vite's
    // esbuild pass from downleveling that code into the broken form tracked in xterm.js#5800.
    target: "es2021",
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
