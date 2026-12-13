import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The Divoom Pixoo's address on your Wi-Fi. Find it in the Divoom app if it
// changes. It's built into the phone app, so rebuild after changing it.
const PIXOO_IP = "192.168.100.49";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative asset paths, so the built files load inside the Android app.
  base: "./",
  define: {
    __PIXOO_IP__: JSON.stringify(PIXOO_IP),
  },
  server: {
    host: true,
    proxy: {
      // In a desktop browser, /api/post is forwarded to http://<PIXOO_IP>/post.
      // (The phone app posts to the Pixoo directly.)
      "/api": {
        target: `http://${PIXOO_IP}`,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
