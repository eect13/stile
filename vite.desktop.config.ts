import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const root = path.dirname(fileURLToPath(import.meta.url));

/** `desktop/index.html` loads `../src/desktop.tsx`, which the browser requests as `/src/desktop.tsx`. Vite's root is `desktop/`, so that URL 404s in dev. The production build still resolves the relative path from the HTML file and is left alone. */
function serveProjectSrc(): Plugin {
  return {
    name: "serve-project-src",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const raw = req.url;
        if (!raw) return next();
        const [pathname, query] = raw.split("?", 2);
        if (pathname === "/src" || pathname.startsWith("/src/")) {
          req.url = `/@fs${path.join(root, pathname)}${query ? `?${query}` : ""}`;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  root: path.join(root, "desktop"),
  base: "./",
  plugins: [serveProjectSrc(), react(), tailwindcss()],
  resolve: {
    alias: { "@": path.join(root, "src") },
  },
  server: {
    host: "127.0.0.1",
    port: 1420,
    strictPort: true,
    fs: { allow: [root] },
  },
  build: {
    outDir: path.join(root, "dist-desktop"),
    emptyOutDir: true,
  },
});
