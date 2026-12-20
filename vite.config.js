import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { readFileSync } from "fs";

// App-Version aus package.json (volle Version, z. B. 1.0.0) – wird in der
// Fußzeile angezeigt. Bei jedem Release die letzte Stelle hochzählen.
const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url)));

// base wird im GitHub-Workflow automatisch auf /<repo-name>/ gesetzt (--base).
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["apple-touch-icon-v2.png", "favicon-v2.ico", "favicon-32-v2.png"],
      manifest: {
        name: "Kalender – Familie & Business",
        short_name: "Kalender",
        description: "Gemeinsamer Familien- und Business-Kalender mit Terminen und Aufgaben",
        theme_color: "#EEF2F8",
        background_color: "#EEF2F8",
        display: "standalone",
        orientation: "any",
        icons: [
          { src: "icon-192-v2.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512-v2.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512-v2.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
        ]
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,ico,svg,woff2}"],
        // PDF-Leser (Dienstplan-Import, ~1,8 MB) nicht bei jedem Update vorladen,
        // sondern beim ersten Import holen und dann zwischenspeichern.
        globIgnores: ["**/pdf-*.js", "**/pdf.worker*"],
        runtimeCaching: [{
          urlPattern: /\/assets\/pdf[-.][^/]*\.js$/,
          handler: "CacheFirst",
          options: { cacheName: "pdf-reader", expiration: { maxEntries: 6 } }
        }],
        navigateFallback: null
      }
    })
  ],
  build: {
    rollupOptions: {
      output: {
        // pdf.js-Worker als .js ausliefern (sicherer JS-MIME-Typ auf GitHub Pages)
        assetFileNames: (info) => (info.name && /\.mjs$/.test(info.name)
          ? "assets/[name]-[hash].js" : "assets/[name]-[hash][extname]")
      }
    }
  }
});
