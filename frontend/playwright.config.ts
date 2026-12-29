import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  // software rendering is slow, and the first start also bundles Cesium
  timeout: 90_000,
  use: { baseURL: "http://localhost:5173", channel: "chrome" },
  webServer: {
    command: "pnpm dev --strictPort",
    url: "http://localhost:5173",
    reuseExistingServer: true,
  },
})
