// The elevator itself: where the car is, which buttons are lit, and where it
// goes next. It goes like a real one: it keeps going the same way while there
// are calls ahead, then turns around.

export const SECONDS_PER_FLOOR = 1.5;
export const DOOR_SECONDS = 3;
// Of the time at a floor, this long is spent opening and this long closing.
export const DOOR_SLIDE_SECONDS = 0.7;
// After closing, the doors stay on screen this long, unless the car leaves.
export const DOOR_LINGER_SECONDS = 5;

export type Phase = "idle" | "moving" | "doors";

export type ElevatorView = {
  position: number; // floor index; fractional between floors
  direction: -1 | 0 | 1; // 0 unless moving
  phase: Phase;
  requests: number[]; // lit buttons, as floor indexes
  doorOpen: number; // 0 closed to 1 fully open
  showDoors: boolean; // at a floor, or just left it closed
};

export class Elevator {
  private position: number;
  private direction: -1 | 0 | 1 = 0;
  private phase: Phase = "idle";
  private requests = new Set<number>();
  private next = 0;
  private doorTimer = 0;
  private lingerTimer = 0;

  private onArrive: (floor: number) => void;

  constructor(startFloor: number, onArrive: (floor: number) => void) {
    this.position = startFloor;
    this.onArrive = onArrive;
  }

  press(floor: number) {
    if (this.phase !== "moving" && floor === this.position) {
      this.openDoors();
      return;
    }
    this.requests.add(floor);
  }

  // Advances the elevator by dt seconds.
  tick(dt: number) {
    if (this.phase === "idle") this.lingerTimer = Math.max(0, this.lingerTimer - dt);
    if (this.phase === "doors") {
      this.doorTimer -= dt;
      if (this.doorTimer > 0) return;
      this.phase = "idle";
      this.lingerTimer = DOOR_LINGER_SECONDS;
    }
    if (this.phase === "idle" && !this.start()) return;

    const step = dt / SECONDS_PER_FLOOR;
    if (Math.abs(this.next - this.position) > step) {
      this.position += this.direction * step;
      return;
    }

    this.position = this.next;
    if (this.requests.has(this.next)) {
      this.requests.delete(this.next);
      this.openDoors();
    } else if (this.hasRequestsAhead(this.direction)) {
      this.next += this.direction;
    } else {
      this.phase = "idle";
    }
  }

  view(): ElevatorView {
    return {
      position: this.position,
      direction: this.phase === "moving" ? this.direction : 0,
      phase: this.phase,
      requests: [...this.requests].sort((a, b) => a - b),
      doorOpen: this.phase === "doors" ? this.doorOpenAmount() : 0,
      showDoors: this.phase === "doors" || (this.phase === "idle" && this.lingerTimer > 0),
    };
  }

  // Opens, stays open, then closes, over the time spent at a floor.
  private doorOpenAmount() {
    const elapsed = DOOR_SECONDS - this.doorTimer;
    return Math.max(0, Math.min(1, elapsed / DOOR_SLIDE_SECONDS, this.doorTimer / DOOR_SLIDE_SECONDS));
  }

  // Sets off toward the next call. Returns false if it isn't moving.
  private start() {
    const here = this.position;
    if (this.requests.has(here)) {
      this.requests.delete(here);
      this.openDoors();
      return false;
    }
    if (this.requests.size === 0) {
      this.direction = 0;
      return false;
    }

    let direction = this.direction;
    if (direction === 0 || !this.hasRequestsAhead(direction)) {
      if (direction !== 0 && this.hasRequestsAhead(-direction as -1 | 1)) {
        direction = -direction as -1 | 1;
      } else {
        const nearest = [...this.requests].reduce((a, b) =>
          Math.abs(b - here) < Math.abs(a - here) ? b : a
        );
        direction = nearest > here ? 1 : -1;
      }
    }

    this.direction = direction;
    this.next = here + direction;
    this.phase = "moving";
    return true;
  }

  private hasRequestsAhead(direction: -1 | 0 | 1) {
    return [...this.requests].some((f) => (f - this.position) * direction > 0);
  }

  private openDoors() {
    this.phase = "doors";
    this.doorTimer = DOOR_SECONDS;
    this.onArrive(this.position);
  }
}
