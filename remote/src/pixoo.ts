import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { SIZE } from "./frame";

export const PIXOO_IP = __PIXOO_IP__;

const TIMEOUT_MS = 5000;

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
        url: `http://${PIXOO_IP}/post`,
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
    throw new Error(`Can't reach the Pixoo at ${PIXOO_IP}. Is it on, and on the same Wi-Fi?`);
  }

  if (status !== 200) {
    throw new Error(`Can't reach the Pixoo at ${PIXOO_IP} (error ${status}).`);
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
        this.onResult(error instanceof Error ? error.message : String(error));
      }
    }
    this.busy = false;
  }
}
