import { useState } from "react";
import { PIXOO_IP, clearScreen, drawText, showClock } from "./pixoo";

type Status = { text: string; color: string } | null;

export default function App() {
  const [status, setStatus] = useState<Status>(null);
  const [sending, setSending] = useState(false);

  const run = async (label: string, action: () => Promise<unknown>) => {
    setSending(true);
    setStatus({ text: `Sending ${label}…`, color: "gold" });
    try {
      await action();
      setStatus({ text: `${label} sent`, color: "limegreen" });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      setStatus({ text: `${label} failed: ${reason}`, color: "tomato" });
    } finally {
      setSending(false);
    }
  };

  const sayHello = async () => {
    await clearScreen();
    await drawText("Hello World");
  };

  return (
    <main>
      <h1>Pixoo Elevator</h1>
      <p className="muted">Divoom at {PIXOO_IP}</p>

      <div className="buttons">
        <button disabled={sending} onClick={() => run("Hello World", sayHello)}>
          Say Hello World
        </button>
        <button disabled={sending} onClick={() => run("Clock", showClock)}>
          Back to clock
        </button>
      </div>

      {status && <p style={{ color: status.color }}>{status.text}</p>}
    </main>
  );
}
