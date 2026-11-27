import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";
var stdin_default = defineConfig(() => {
  const springTarget = process.env.VITE_BACKEND_URL || "http://localhost:8080";
  const proxyConfig = {
    "/api": {
      target: springTarget,
      changeOrigin: true,
      configure: (proxy) => {
        proxy.on("error", (_err, _req, res) => {
          if (res && "writeHead" in res && !res.headersSent) {
            res.writeHead(503, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                error: `Spring Boot backend is not running at ${springTarget}. Run "cd backend-spring-boot && mvn spring-boot:run".`
              })
            );
          }
        });
      }
    },
    "/ws": {
      target: springTarget.replace(/^http/, "ws"),
      ws: true
    }
  };
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, ".")
      }
    },
    server: {
      hmr: process.env.DISABLE_HMR !== "true",
      watch: process.env.DISABLE_HMR === "true" ? null : {},
      proxy: proxyConfig
    },
    preview: {
      proxy: proxyConfig
    }
  };
});
export {
  stdin_default as default
};
