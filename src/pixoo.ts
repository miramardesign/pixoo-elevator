import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { DIVOOM_LOOKUP_URL, pickPixooIp } from "./divoom";
import { SIZE } from "./frame";

const TIMEOUT_MS = 5000;

// The Pixoo's address. It starts as the one built into the app (set in
// vite.config.ts) and is replaced by what Divoom's lookup finds.
let pixooIp = __PIXOO_IP__;

// Look the Pixoo up again after a failed send, but not more often than this.
const RELOOKUP_MS = 30_000;
let lastLookup = 0;
let lookup: Promise<void> | null = null;

// On the phone, asks Divoom's lookup service where the Pixoo is. If that
// fails (no internet, Divoom down), keeps the address it already has.
// In a desktop browser the dev server does the lookup when it starts, so
// there's nothing to do here.
const findPixoo = () => {
  if (!Capacitor.isNativePlatform()) return Promise.resolve();
  lookup ??= (async () => {
    lastLookup = Date.now();
    try {
      const response = await CapacitorHttp.post({
        url: DIVOOM_LOOKUP_URL,
        headers: { "Content-Type": "application/json" },
        data: {},
        connectTimeout: TIMEOUT_MS,
        readTimeout: TIMEOUT_MS,
      });
      const answer = typeof response.data === "string" ? JSON.parse(response.data) : response.data;
      const found = pickPixooIp(answer);
      if (found) pixooIp = found;
      console.log(`Pixoo: ${found ? `Divoom's lookup found it at ${found}` : `not found by Divoom's lookup, using ${pixooIp}`}`);
    } catch (error) {
      console.warn(`Pixoo: Divoom's lookup failed (${error}), using ${pixooIp}`);
    } finally {
      lookup = null;
    }
  })();
  return lookup;
};

// Start looking as soon as the app opens.
const firstLookup = findPixoo();

type PixooCommand = { Command: string } & Record<string, unknown>;

// Sends one command to the Pixoo. On the phone it goes straight there over
// Wi-Fi (natively, so the browser's rules about other sites don't apply). In a
// desktop browser it goes through the dev server's /api proxy instead.
// Command reference: https://doc.divoom-gz.com/web/#/12?page_id=219
const sendToPixoo = async (payload: PixooCommand) => {
  let status: number;
  let data: unknown;
  try {
    if (Capacitor.isNativePlatform()) {
      const response = await CapacitorHttp.post({
        url: `http://${pixooIp}/post`,
        headers: { "Content-Type": "application/json" },
        data: payload,
        connectTimeout: TIMEOUT_MS,
        readTimeout: TIMEOUT_MS,
      });
      status = response.status;
      data = response.data;
    } else {
      const response = await fetch("/api/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      status = response.status;
      data = await response.text();
    }
  } catch {
    throw new Error(`Can't reach the Pixoo at ${pixooIp}. Is it on, and on the same Wi-Fi?`);
  }

  if (status !== 200) {
    throw new Error(`Can't reach the Pixoo at ${pixooIp} (error ${status}).`);
  }
  // The Pixoo answers {"error_code": 0} when a command works.
  if (typeof data === "string") data = JSON.parse(data || "null");
  const code = (data as { error_code?: unknown } | null)?.error_code;
  if (typeof code === "number" && code !== 0) {
    throw new Error(`The Pixoo rejected "${payload.Command}" (error_code ${code}).`);
  }
};

const toBase64 = (bytes: Uint8Array) => {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};

// The Pixoo ignores a picture whose PicID it has already seen, and gets slow
// if the IDs climb too high, so the counter is reset every so often.
const RESET_EVERY = 32;

// Shows pictures on the Pixoo, one at a time. If pictures arrive faster than
// the Pixoo takes them, only the newest waiting one is sent.
// Puts the Pixoo back on its normal clock face.
export const showClock = async () => {
  await firstLookup;
  await sendToPixoo({ Command: "Channel/SetIndex", SelectIndex: 0 });
};

export class PixooScreen {
  private waiting: Uint8Array | null = null;
  private busy = false;
  private picId = 0;

  private onResult: (error: string | null) => void;

  constructor(onResult: (error: string | null) => void) {
    this.onResult = onResult;
  }

  show(pixels: Uint8Array) {
    this.waiting = pixels;
    if (!this.busy) void this.drain();
  }

  private async drain() {
    this.busy = true;
    await firstLookup;
    while (this.waiting) {
      const pixels = this.waiting;
      this.waiting = null;
      try {
        if (this.picId === 0 || this.picId >= RESET_EVERY) {
          await sendToPixoo({ Command: "Draw/ResetHttpGifId" });
          this.picId = 0;
        }
        this.picId += 1;
        await sendToPixoo({
          Command: "Draw/SendHttpGif",
          PicNum: 1,
          PicWidth: SIZE,
          PicOffset: 0,
          PicID: this.picId,
          PicSpeed: 1000,
          PicData: toBase64(pixels),
        });
        this.onResult(null);
      } catch (error) {
        this.picId = 0;
        // The Pixoo may have a new address; look again (now and then).
        if (Date.now() - lastLookup > RELOOKUP_MS) await findPixoo();
        this.onResult(error instanceof Error ? error.message : String(error));
      }
    }
    this.busy = false;
  }
}
