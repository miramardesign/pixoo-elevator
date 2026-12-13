import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { DIVOOM_LOOKUP_URL, pickPixooIp } from "./src/divoom";

// The Divoom Pixoo's address on your Wi-Fi, used if Divoom's lookup can't find
// it. It's built into the phone app as the backup address. The phone app also
// does its own lookup every time it starts, so it follows address changes.
// You can find the IP in the Divoom app.
const FALLBACK_PIXOO_IP = "192.168.100.49";

// For the dev server's /api proxy: asks Divoom's lookup once at startup.
const findPixooIp = async () => {
  try {
    const response = await fetch(DIVOOM_LOOKUP_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(5000),
    });
    const found = pickPixooIp(await response.json());
    if (found) {
      console.log(`Pixoo: Divoom's lookup found it at ${found}`);
      return found;
    }
    console.warn(`Pixoo: Divoom's lookup found no Pixoo, using ${FALLBACK_PIXOO_IP}`);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`Pixoo: Divoom's lookup failed (${reason}), using ${FALLBACK_PIXOO_IP}`);
  }
  return FALLBACK_PIXOO_IP;
};

// https://vite.dev/config/
export default defineConfig(async ({ command }) => {
  // The phone app gets the fixed backup address; only the dev server looks up.
  const proxyIp = command === "serve" ? await findPixooIp() : FALLBACK_PIXOO_IP;

  return {
    plugins: [react()],
    // Relative asset paths, so the built files load inside the Android app.
    base: "./",
    define: {
      __PIXOO_IP__: JSON.stringify(FALLBACK_PIXOO_IP),
    },
    server: {
      host: true,
      proxy: {
        // In a desktop browser, /api/post is forwarded to http://<Pixoo>/post.
        // (The phone app posts to the Pixoo directly.)
        "/api": {
          target: `http://${proxyIp}`,
          changeOrigin: true,
          rewrite: (path: string) => path.replace(/^\/api/, ""),
        },
      },
    },
  };
});
