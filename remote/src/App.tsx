import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Elevator, type ElevatorView } from "./elevator";
import { BUTTON_ROWS, FLOORS, GROUND_FLOOR, type Lang } from "./floors";
import { SIZE, renderFrame } from "./frame";
import { PixooScreen } from "./pixoo";
import { ding, footsteps, startMotor, stopMotor, unlockAudio } from "./sound";

const TICK_MS = 50;
// The tap that picks a language can land on the floor button that appears
// under the finger, so the panel ignores taps this soon after it shows up.
const IGNORE_TAPS_MS = 500;

// On the phone the Pixoo is the screen. In a desktop browser, show a copy
// of its picture too, to try things without looking up at the Pixoo.
const SHOW_PREVIEW = !Capacitor.isNativePlatform();

// The app opens on the language choice, then runs the elevator in it.
export default function App() {
  const [lang, setLang] = useState<Lang | null>(null);
  return lang ? <ElevatorPanel lang={lang} /> : <LanguagePicker onPick={setLang} />;
}

function LanguagePicker({ onPick }: { onPick: (lang: Lang) => void }) {
  const pick = (lang: Lang) => {
    unlockAudio(); // a tap is what lets the phone play sounds later
    onPick(lang);
  };
  return (
    <main>
      <div className="languages">
        <button onClick={() => pick("es")}>
          ES<small>Español</small>
        </button>
        <button onClick={() => pick("en")}>
          EN<small>English</small>
        </button>
      </div>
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
  useEffect(() => {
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
    </main>
  );
}
