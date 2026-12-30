import { defineConfig } from "vitest/config";

// Tests run in plain Node, without the Cloudflare plugin from vite.config.ts.
export default defineConfig({ resolve: { tsconfigPaths: true } });
