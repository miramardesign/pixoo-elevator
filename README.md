# Pixoo Elevator

A mock elevator for a 5 yr old. :) An old Android phone mounted under a Divoom
Pixoo 64 is the button panel, and the Pixoo is the elevator's display. It's a
React + Vite app, wrapped as an Android app with [Capacitor](https://capacitorjs.com),
and built from the cardboard mockup in `mock-ui/`.

- **On the phone:** the red floor buttons. The app is fullscreen and the screen
  stays on while it is open. A pressed floor lights up until the elevator gets
  there. The phone hums softly while the car moves, plays a ding-dong when it
  arrives, then footsteps echo as someone steps out (sounds are in
  `src/sound.ts`).
- **On the Pixoo:** the floor column with the car sliding up and down it, the
  floor spelled out in a box at the top right ("7 PISO", "PLANTA BAJA"...), the
  floor code in big red letters, an up/down arrow while it moves, and doors
  that slide open and closed when it arrives. After 20 minutes with no button
  presses, it goes back to its normal clock; the next press brings the
  elevator back. `mock-ui/pixoo-screen-preview.png` shows some sample screens.

The app opens on a choice of **ES** or **EN** (Spanish starts by itself after 6
seconds), and runs the elevator in that language on both the phone and the Pixoo.
A third button, **Reloj · Clock**, puts the Pixoo back on its clock instead, and
stops the countdown so the elevator doesn't start over it.

- Spanish, bottom to top: PB (planta baja), EP (entrepiso), 1P to 9P, AZ (azotea).
- English, with American numbering where the ground floor is 1: 1, M
  (mezzanine, not counted), 2 to 10, R (roof). So 1P in Spanish is 2 in
  English, and 9P is 10.
  `mock-ui/pixoo-screen-preview-en.png` shows English and Spanish screens.

## Where things are

- `src/floors.ts`: floor names in both languages, and the button layout.
- `src/elevator.ts`: the elevator logic and timings.
- `src/frame.ts` and `src/font.ts`: the 64x64 Pixoo picture.
- `src/pixoo.ts`: sending pictures and commands to the Pixoo.
- `src/divoom.ts`: finding the Pixoo with Divoom's lookup service.
- `src/sound.ts`: the hum, ding-dong and footsteps.
- `android/`: the Android project Capacitor generated.

## How it finds and talks to the Pixoo

The Pixoo accepts JSON commands at `http://<Pixoo IP>/post`, with no password.
Command reference: https://doc.divoom-gz.com/web/#/12?page_id=219

No Pixoo address is written into the code. Each time the app starts, it asks
Divoom's lookup service where the Pixoo is (and asks again if the Pixoo stops
answering), so it follows the Pixoo if the router gives it a new address. The
last address found is remembered on the device. If the lookup fails and there's
no remembered address, the app asks for it, with directions for finding it.
**Change the Pixoo's address** on the settings page opens the same screen.

## Settings

Hold **⚙ Hold for settings · Ajustes** at the bottom of the screen for 2
seconds (a quick tap does nothing, so small fingers don't open it). The
settings page has:

- **Language:** switch between Spanish and English. The elevator keeps running
  underneath, so the car stays where it is.
- **Pixoo:** its current address, and a button to change it.
- **Phone** (phone app only): **Exit to the phone's home screen** and **Change
  the home app**.

On the phone, the app sends pictures straight to the Pixoo over Wi-Fi, so your
computer doesn't need to be on.

In a desktop browser, the page can't post to the Pixoo or to Divoom itself, so
the Vite dev server forwards those requests (`/api/pixoo/<ip>` and
`/api/divoom-lookup`, see `vite.config.ts`). It only forwards to home-network
addresses like 192.168.x.x.

It uses Capacitor 7, which runs on Node 20. Capacitor 9 needs Node 24.

## Try it in a browser

```
npm install
npm run dev
```

The browser version shows a copy of the Pixoo screen above the buttons, and
also drives the real Pixoo through the dev server.

## Put it on the phone

You need [Android Studio](https://developer.android.com/studio) once. It brings
the Android SDK and Java. The phone needs Android 6 or newer.

1. On the phone, turn on Developer options (tap *Build number* 7 times in
   *Settings → About phone*), then turn on *USB debugging*. Plug it in by USB.
2. `npm run android`. This builds the web app, copies it into `android/`, and
   opens that project in Android Studio.
3. In Android Studio, pick the phone at the top and press the green ▶ Run button.

After changing the React code, run `npm run android` again (or
`npm run build && npx cap sync android`) and press Run.

## Make it the phone's home screen

On the phone mounted under the Pixoo, you can make the elevator the home
screen, so the phone starts in it after booting and the Home button comes
back to it.

- **To turn it on:** in the app's settings, tap **Change the home app** (or go
  to *Settings → Apps → Default apps → Home app* on the phone), and pick
  **Elevator Remote**.
- **To get out:** in the app's settings, tap **Exit to the phone's home
  screen**. Pressing Home goes back to the elevator.
- **To turn it off:** tap **Change the home app** and pick the phone's normal
  home screen (for example *One UI Home* on Samsung).

The settings button must be held, so a quick tap doesn't leave the elevator.
The native side is `android/app/src/main/java/com/pixooelevator/remote/HomeScreenPlugin.java`.
