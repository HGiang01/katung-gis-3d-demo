import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { viteStaticCopy } from "vite-plugin-static-copy"

// https://vite.dev/config/
export default defineConfig({
  // where Cesium looks for its workers and images at runtime
  define: { CESIUM_BASE_URL: JSON.stringify("/cesium/") },
  plugins: [
    react(),
    tailwindcss(),
    viteStaticCopy({
      targets: [
        {
          src: "node_modules/cesium/Build/Cesium/{Assets,ThirdParty,Widgets,Workers}/**/*",
          dest: "cesium",
          // drops node_modules/cesium/Build/Cesium
          rename: { stripBase: 4 },
        },
      ],
    }),
  ],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    // tiles and the api come from nginx on the same origin in production; its local certificate is self-signed
    proxy: Object.fromEntries(
      ["/tiles", "/api"].map((path) => [
        path,
        { target: "https://localhost", secure: false },
      ])
    ),
  },
})
