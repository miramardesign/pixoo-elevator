// Divoom's lookup service: it lists the Divoom devices on the same home
// network as whoever asks (matched by the home's internet address), so the
// app can find the Pixoo even if the router gives it a new address.
// Used by the phone app at startup and by vite.config.ts for the dev server.

export const DIVOOM_LOOKUP_URL = "https://app.divoom-gz.com/Device/ReturnSameLANDevice";

type DivoomDevice = { DeviceName?: string; Hardware?: unknown; DevicePrivateIP?: string };

const looksLikeIp = (ip: unknown): ip is string =>
  typeof ip === "string" && /^\d{1,3}(\.\d{1,3}){3}$/.test(ip);

// Picks the Pixoo's address out of Divoom's answer, or null if there isn't one.
// Prefers a device named "Pixoo", in case there are other Divoom gadgets.
export const pickPixooIp = (answer: unknown): string | null => {
  const list = (answer as { DeviceList?: DivoomDevice[] } | null)?.DeviceList;
  if (!Array.isArray(list)) return null;
  const usable = list.filter((d) => looksLikeIp(d.DevicePrivateIP));
  const pixoo = usable.find((d) => /pixoo/i.test(d.DeviceName ?? "")) ?? usable[0];
  return pixoo?.DevicePrivateIP ?? null;
};
