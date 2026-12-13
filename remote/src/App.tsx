import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { ding } from "./ding";
import { Elevator, type ElevatorView } from "./elevator";
import { BUTTON_ROWS, floorIndex } from "./floors";
import { SIZE, renderFrame } from "./frame";
import { PixooScreen } from "./pixoo";

const START_FLOOR = floorIndex("PB");
const TICK_MS = 50;

// On the phone the Pixoo is the screen. In a desktop browser, show a copy
// of its picture too, to try things without looking up at the Pixoo.
const SHOW_PREVIEW = !Capacitor.isNativePlatform();

export default function App() {
  const elevator = useRef<Elevator>(null);
  elevator.current ??= new Elevator(START_FLOOR, ding);

  const [view, setView] = useState<ElevatorView>(() => elevator.current!.view());
  const [pixooError, setPixooError] = useState<string | null>(null);
  const screen = useRef<PixooScreen>(null);
  screen.current ??= new PixooScreen(setPixooError);
  const preview = useRef<HTMLCanvasElement>(null);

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

  // Redraw the Pixoo whenever its picture changes.
  const frame = renderFrame(view);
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

  const press = (code: string) => {
    elevator.current!.press(floorIndex(code));
    setView(elevator.current!.view());
  };

  return (
    <main>
      {SHOW_PREVIEW && <canvas ref={preview} width={SIZE} height={SIZE} className="preview" />}

      <div className="panel">
        {BUTTON_ROWS.flat().map((code, i) =>
          code ? (
            <button
              key={code}
              className={view.requests.includes(floorIndex(code)) ? "lit" : ""}
              onPointerDown={() => press(code)}
            >
              {code}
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
