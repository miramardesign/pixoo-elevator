# Pixoo Elevator

A React + Vite app that sends commands to a Divoom Pixoo 64 over your Wi-Fi, whick mocks an elevator for a 5 yr old. :)

## Run it

1. Set the Pixoo's IP in `vite.config.ts` (`PIXOO_IP`). You can find it in the Divoom app.
2. `npm install`
3. `npm run dev`, then open the address it prints. Your phone works too, if it's on the same Wi-Fi.

## How it talks to the Pixoo

The Pixoo accepts JSON commands at `http://<PIXOO_IP>/post`. Browsers won't post
straight to it, so the page posts to `/api/post` and the Vite dev server forwards
that to the Pixoo. This means the app only works while `npm run dev` is running.

All commands go through `sendToPixoo` in `src/pixoo.ts`, which turns failures
into readable messages that include the IP it tried.

Command reference: https://doc.divoom-gz.com/web/#/12?page_id=219

## The phone elevator (`remote/`)

`remote/` is the elevator itself, as an Android app for an old phone mounted
under the Pixoo. It's built from the cardboard mockup in `mock-ui/`:

- **On the phone:** the red floor buttons. The screen stays on while the app is
  open. A pressed floor lights up until the
  elevator gets there, and the phone plays a ding-dong when it arrives.
- **On the Pixoo:** the floor column with the car sliding up and down it, the
  floor spelled out in a box at the top right ("7 PISO", "PLANTA BAJA"...), the
  floor code in big red letters, an up/down arrow while it moves, and doors
  that slide open and closed when it arrives.
  `mock-ui/pixoo-screen-preview.png` shows some sample screens.

Floors, bottom to top: PB (planta baja), EP (entrepiso), 1P to 9P, AZ (azotea).
Names and button layout are in `remote/src/floors.ts`. The elevator logic is in
`elevator.ts`, the Pixoo picture in `frame.ts`.

The phone sends pictures straight to the Pixoo over Wi-Fi, so your computer
doesn't need to be on. The Pixoo's IP is set in `remote/vite.config.ts` and
built into the app: rebuild after changing it.

It uses Capacitor 7, which runs on Node 20. Capacitor 9 needs Node 24.

### Try it in a browser

```
cd remote
npm install
npm run dev
```

The browser version shows a copy of the Pixoo screen above the buttons, and
also drives the real Pixoo through the dev server.

### Put it on the phone

You need [Android Studio](https://developer.android.com/studio) once. It brings
the Android SDK and Java. The phone needs Android 6 or newer.

1. On the phone, turn on Developer options (tap *Build number* 7 times in
   *Settings → About phone*), then turn on *USB debugging*. Plug it in by USB.
2. `cd remote`, then `npm run android`. This builds the web app, copies it into
   `remote/android/`, and opens that project in Android Studio.
3. In Android Studio, pick the phone at the top and press the green ▶ Run button.

After changing the React code, run `npm run android` again (or
`npm run build && npx cap sync android`) and press Run.
