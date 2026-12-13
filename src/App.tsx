import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Elevator, type ElevatorView } from "./elevator";
import { CAN_EXIT, HomeScreen } from "./homeScreen";
import { BUTTON_ROWS, FLOORS, GROUND_FLOOR, type Lang } from "./floors";
import { SIZE, renderFrame } from "./frame";
import { PixooScreen, findPixoo, getPixooIp, savePixooIp, showClock, startupLookup, testPixooAt } from "./pixoo";
import { ding, footsteps, startMotor, stopMotor, unlockAudio } from "./sound";

const TICK_MS = 50;
// The tap that picks a language can land on the floor button that appears
// under the finger, so the panel ignores taps this soon after it shows up.
const IGNORE_TAPS_MS = 500;
// If nobody picks a language, the elevator starts in this one after a while.
const DEFAULT_LANG: Lang = "es";
const DEFAULT_AFTER_MS = 6000;
// With no button presses for this long (and the elevator standing still),
// the Pixoo goes back to its clock. The next press brings the elevator back.
const IDLE_TO_CLOCK_MS = 20 * 60 * 1000;
// The exit buttons have to be held this long, so a quick tap doesn't leave.
const HOLD_TO_EXIT_MS = 2000;
// While asking for the Pixoo's address, keep trying Divoom's lookup this often.
const SETUP_RETRY_MS = 10_000;

// On the phone the Pixoo is the screen. In a desktop browser, show a copy
// of its picture too, to try things without looking up at the Pixoo.
const SHOW_PREVIEW = !Capacitor.isNativePlatform();

// The app opens on the language choice, then runs the elevator in it.
// If it can't find the Pixoo by itself, it asks for its address first.
export default function App() {
  const [lang, setLang] = useState<Lang | null>(null);
  const [pixoo, setPixoo] = useState<"looking" | "found" | "ask">("looking");
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    void startupLookup.then((ip) => setPixoo(ip ? "found" : "ask"));
  }, []);

  if (pixoo === "ask" || changing) {
    return (
      <PixooSetup
        onDone={() => {
          setPixoo("found");
          setChanging(false);
        }}
        onCancel={changing && getPixooIp() ? () => setChanging(false) : undefined}
        keepLooking={pixoo === "ask"}
      />
    );
  }
  return lang ? (
    <ElevatorPanel lang={lang} />
  ) : (
    <LanguagePicker onPick={setLang} onChangePixoo={() => setChanging(true)} />
  );
}

// Asks for the Pixoo's address, with directions for finding it, and checks
// there's a Pixoo answering there before saving it.
function PixooSetup({
  onDone,
  onCancel,
  keepLooking,
}: {
  onDone: () => void;
  onCancel?: () => void;
  keepLooking: boolean;
}) {
  const [ip, setIp] = useState(getPixooIp() ?? "");
  const [status, setStatus] = useState<"idle" | "testing" | string>("idle");
  const failed = !["idle", "testing"].includes(status);

  // Divoom's lookup may just have hiccuped: keep trying it in the background,
  // and carry on by ourselves if it finds the Pixoo.
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!keepLooking) return;
    let stopped = false;
    const timer = setInterval(() => {
      void findPixoo().then((found) => {
        if (found && !stopped) done.current();
      });
    }, SETUP_RETRY_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [keepLooking]);

  const save = async (skipTest = false) => {
    const address = ip.trim();
    if (!skipTest) {
      setStatus("testing");
      try {
        await testPixooAt(address);
      } catch (error) {
        setStatus(error instanceof Error ? error.message : String(error));
        return;
      }
    }
    savePixooIp(address);
    onDone();
  };

  return (
    <main>
      <form
        className="setup"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <h1>Where's the Pixoo?</h1>
        <p>
          The app couldn't find the Pixoo by itself. Type in its address on your
          Wi-Fi. It looks like <b>192.168.1.23</b>.
        </p>
        <ol>
          <li>Open the <b>Divoom</b> app on a phone.</li>
          <li>Tap your Pixoo, then its <b>settings</b> (⚙).</li>
          <li>Look for the device information or Wi-Fi section, which shows the <b>IP address</b>.</li>
        </ol>
        <p className="muted">
          Can't find it there? Your Wi-Fi router's list of connected devices
          shows it too: look for "Pixoo".
        </p>
        <input
          value={ip}
          onChange={(e) => {
            setIp(e.target.value);
            setStatus("idle");
          }}
          inputMode="decimal"
          placeholder="192.168.1.23"
          autoFocus
        />
        <button type="submit" disabled={status === "testing" || !ip.trim()}>
          {status === "testing" ? "Checking…" : "Save"}
        </button>
        {failed && (
          <>
            <p className="error">{status}</p>
            <button type="button" className="secondary" onClick={() => void save(true)}>
              Use it anyway
            </button>
          </>
        )}
        {onCancel && (
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </form>
    </main>
  );
}

// A button that only acts once it's been held down for a while. A bar fills
// up while it's held; letting go early cancels it.
function HoldButton({ label, onHeld }: { label: string; onHeld: () => void }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(null);
  const start = () => {
    setHolding(true);
    timer.current = setTimeout(() => {
      setHolding(false);
      onHeld();
    }, HOLD_TO_EXIT_MS);
  };
  const stop = () => {
    setHolding(false);
    if (timer.current) clearTimeout(timer.current);
  };
  return (
    <button
      className={`hold${holding ? " holding" : ""}`}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="fill" style={{ transitionDuration: holding ? `${HOLD_TO_EXIT_MS}ms` : "0ms" }} />
      {label}
    </button>
  );
}

// The way out of the elevator when it's the phone's home screen.
function ExitBar() {
  if (!CAN_EXIT) return null;
  return (
    <footer className="exit-bar">
      <span>Hold to:</span>
      <HoldButton label="Exit to phone" onHeld={() => void HomeScreen.exitToPhone()} />
      <HoldButton label="Change home app" onHeld={() => void HomeScreen.openHomeSettings()} />
    </footer>
  );
}

function LanguagePicker({
  onPick,
  onChangePixoo,
}: {
  onPick: (lang: Lang) => void;
  onChangePixoo: () => void;
}) {
  const pick = (lang: Lang) => {
    unlockAudio(); // a tap is what lets the phone play sounds later
    onPick(lang);
  };

  // "Clock" puts the Pixoo back on its clock and stays here, so the elevator
  // doesn't start by itself and cover the clock again.
  const [clock, setClock] = useState<"off" | "sending" | "shown" | string>("off");
  const backToClock = async () => {
    setClock("sending");
    try {
      await showClock();
      setClock("shown");
    } catch (error) {
      setClock(error instanceof Error ? error.message : String(error));
    }
  };
  const waitingForDefault = clock === "off";

  // No tap? Start in the default language. (Sound then starts working with
  // the first floor button press.)
  useEffect(() => {
    if (!waitingForDefault) return;
    const timer = setTimeout(() => onPick(DEFAULT_LANG), DEFAULT_AFTER_MS);
    return () => clearTimeout(timer);
  }, [onPick, waitingForDefault]);

  return (
    <main>
      <div className="languages">
        {(["es", "en"] as const).map((lang) => (
          <button key={lang} onClick={() => pick(lang)}>
            {lang.toUpperCase()}
            <small>{lang === "es" ? "Español" : "English"}</small>
            {lang === DEFAULT_LANG && waitingForDefault && (
              // Fills up until the default language starts by itself.
              <span
                className="countdown"
                style={{ animationDuration: `${DEFAULT_AFTER_MS}ms` }}
              />
            )}
          </button>
        ))}
        <button className="clock" onClick={backToClock}>
          🕒<small>Reloj · Clock</small>
        </button>
      </div>
      {clock === "sending" && <p className="muted">…</p>}
      {clock === "shown" && <p className="muted">🕒 ✓</p>}
      {!["off", "sending", "shown"].includes(clock) && <p className="error">{clock}</p>}
      <button className="pixoo-address" onClick={onChangePixoo}>
        Pixoo: {getPixooIp() ?? "looking…"} · change
      </button>
      <ExitBar />
    </main>
  );
}

function ElevatorPanel({ lang }: { lang: Lang }) {
  const floors = FLOORS[lang];

  const elevator = useRef<Elevator>(null);
  // On arrival: ding-dong, then footsteps once the doors are open.
  elevator.current ??= new Elevator(GROUND_FLOOR, () => {
    ding();
    footsteps();
  });

  const [view, setView] = useState<ElevatorView>(() => elevator.current!.view());
  const [pixooError, setPixooError] = useState<string | null>(null);
  const screen = useRef<PixooScreen>(null);
  screen.current ??= new PixooScreen(setPixooError);
  const preview = useRef<HTMLCanvasElement>(null);
  const shownAt = useRef(performance.now());
  const lastPress = useRef(performance.now());
  const showingClock = useRef(false);
  const latestFrame = useRef<Uint8Array>(null);
  const latestView = useRef(view);
  latestView.current = view;

  // Back to the clock when nobody has played for a while.
  useEffect(() => {
    const timer = setInterval(() => {
      const { phase, requests } = latestView.current;
      const idle = phase === "idle" && requests.length === 0;
      if (showingClock.current || !idle) return;
      if (performance.now() - lastPress.current < IDLE_TO_CLOCK_MS) return;
      showingClock.current = true;
      showClock().catch((error) => setPixooError(String(error)));
    }, 15_000);
    return () => clearInterval(timer);
  }, []);

  // Run the elevator.
  useEffect(() => {
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      elevator.current!.tick((now - last) / 1000);
      last = now;
      setView(elevator.current!.view());
    }, TICK_MS);
    return () => clearInterval(timer);
  }, []);

  // Hum while the car is moving.
  const moving = view.phase === "moving";
  useEffect(() => {
    if (moving) startMotor();
    else stopMotor();
  }, [moving]);

  // Redraw the Pixoo whenever its picture changes.
  const frame = renderFrame(view, floors);
  const frameKey = frame.join(",");
  latestFrame.current = frame;
  useEffect(() => {
    if (showingClock.current) return;
    screen.current!.show(frame);
    const canvas = preview.current?.getContext("2d");
    if (canvas) {
      const image = canvas.createImageData(SIZE, SIZE);
      for (let i = 0; i < SIZE * SIZE; i++) {
        image.data.set(frame.subarray(i * 3, i * 3 + 3), i * 4);
        image.data[i * 4 + 3] = 255;
      }
      canvas.putImageData(image, 0, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frameKey]);

  const press = (floor: number) => {
    if (performance.now() - shownAt.current < IGNORE_TAPS_MS) return;
    unlockAudio();
    lastPress.current = performance.now();
    if (showingClock.current) {
      // Waking up from the clock: put the elevator back on the Pixoo.
      showingClock.current = false;
      screen.current!.redraw(latestFrame.current!);
    }
    elevator.current!.press(floor);
    setView(elevator.current!.view());
  };

  return (
    <main>
      {SHOW_PREVIEW && <canvas ref={preview} width={SIZE} height={SIZE} className="preview" />}

      <div className="panel">
        {BUTTON_ROWS.flat().map((floor, i) =>
          floor !== null ? (
            <button
              key={floor}
              className={view.requests.includes(floor) ? "lit" : ""}
              onPointerDown={() => press(floor)}
            >
              {floors[floor].code}
            </button>
          ) : (
            <span key={`gap-${i}`} />
          )
        )}
      </div>

      {pixooError && <p className="error">{pixooError}</p>}
      <ExitBar />
    </main>
  );
}
