export const PIXOO_IP = __PIXOO_IP__;

const apiPost = "/api/post";

// The Pixoo normally answers in well under a second; without a limit the
// dev server's proxy waits ~21s before giving up on an unreachable one.
const TIMEOUT_MS = 8000;

export class PixooError extends Error {}

export type PixooCommand = { Command: string } & Record<string, unknown>;

// Sends one command to the Pixoo through the dev server's /api proxy.
// Throws a PixooError with a readable message if it doesn't get through.
// Command reference: https://doc.divoom-gz.com/web/#/12?page_id=219
export const sendToPixoo = async (payload: PixooCommand) => {
  let response: Response;
  try {
    response = await fetch(apiPost, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new PixooError(
        `The Divoom at ${PIXOO_IP} didn't answer within ${TIMEOUT_MS / 1000} seconds. Check it's switched on and on the same Wi-Fi. If its IP changed, restart "npm run dev" to look it up again.`
      );
    }
    throw new PixooError(
      `Can't reach the app's dev server, so nothing was sent to the Divoom at ${PIXOO_IP}. Is "npm run dev" still running?`
    );
  }

  if (!response.ok) {
    throw new PixooError(
      `Can't reach the Divoom at ${PIXOO_IP} (error ${response.status}). Check it's switched on and on the same Wi-Fi. If its IP changed, restart "npm run dev" to look it up again.`
    );
  }

  // The Pixoo answers {"error_code": 0} when a command works.
  const data = await response.json().catch(() => null);
  if (data && typeof data.error_code === "number" && data.error_code !== 0) {
    throw new PixooError(
      `The Divoom at ${PIXOO_IP} rejected "${payload.Command}" (error_code ${data.error_code}).`
    );
  }
  return data;
};

// 64x64 pixels x 3 bytes (RGB), all zero = black, as base64.
const BLACK_64 = "A".repeat((64 * 64 * 3 * 4) / 3);

// Clears the screen to black so text can be drawn on top.
export const clearScreen = async () => {
  // Pictures with a repeated PicID are ignored, so reset the counter first.
  await sendToPixoo({ Command: "Draw/ResetHttpGifId" });
  await sendToPixoo({
    Command: "Draw/SendHttpGif",
    PicNum: 1,
    PicWidth: 64,
    PicOffset: 0,
    PicID: 0,
    PicSpeed: 100,
    PicData: BLACK_64,
  });
};

export const drawText = (
  text: string,
  { color = "#FFFF00", y = 24, id = 0 }: { color?: string; y?: number; id?: number } = {}
) =>
  sendToPixoo({
    Command: "Draw/SendHttpText",
    TextId: id,
    x: 0,
    y,
    dir: 0,
    font: 4,
    TextWidth: 64,
    speed: 10,
    TextString: text,
    color,
    align: 2, // centred
  });

// Back to the Pixoo's normal clock face.
export const showClock = () =>
  sendToPixoo({ Command: "Channel/SetIndex", SelectIndex: 0 });
