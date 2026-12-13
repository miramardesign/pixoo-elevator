import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Used only if Divoom's lookup below fails (no internet, or the Pixoo is offline).
// You can find the IP in the Divoom app.
const FALLBACK_PIXOO_IP = "192.168.100.49";

type DivoomDevice = { DeviceName: string; DevicePrivateIP: string };

// Asks Divoom's servers which Pixoos are on this network. They match you to
// your Pixoo by your home's internet address, so no login is needed.
const findPixooIp = async (): Promise<string> => {
  try {
    const response = await fetch(
      "https://app.divoom-gz.com/Device/ReturnSameLANDevice",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(5000),
      }
    );
    const data = (await response.json()) as { DeviceList?: DivoomDevice[] };
    const devices = data.DeviceList ?? [];
    if (devices.length > 0) {
      const [first, ...others] = devices;
      console.log(
        `Pixoo: Divoom's lookup found ${first.DeviceName} at ${first.DevicePrivateIP}`
      );
      for (const other of others) {
        console.log(
          `Pixoo: also found ${other.DeviceName} at ${other.DevicePrivateIP} (not used)`
        );
      }
      return first.DevicePrivateIP;
    }
    console.warn(
      `Pixoo: Divoom's lookup found no devices on this network, using ${FALLBACK_PIXOO_IP}`
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(
      `Pixoo: Divoom's lookup failed (${reason}), using ${FALLBACK_PIXOO_IP}`
    );
  }
  return FALLBACK_PIXOO_IP;
};

// https://vite.dev/config/
export default defineConfig(async () => {
  const PIXOO_IP = await findPixooIp();

  return {
    plugins: [react()],
    define: {
      __PIXOO_IP__: JSON.stringify(PIXOO_IP),
    },
    server: {
      host: true, // reachable from your phone on the same Wi-Fi
      proxy: {
        // The browser can't post straight to the Pixoo, so /api/post is
        // forwarded to http://<PIXOO_IP>/post by the dev server.
        "/api": {
          target: `http://${PIXOO_IP}`,
          changeOrigin: true,
          rewrite: (path: string) => path.replace(/^\/api/, ""),
        },
      },
    },
  };
});
