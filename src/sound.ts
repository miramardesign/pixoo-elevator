// The elevator's sounds, made on the phone's speaker: the arrival
// "ding-dong" and a soft motor hum while the car moves.

let audio: AudioContext | null = null;

// Phones only allow sound after a tap, so call this from a button press.
export const unlockAudio = () => {
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
};

export const ding = () => {
  unlockAudio();
  const ctx = audio!;
  const now = ctx.currentTime;
  [
    [880, 0],
    [698, 0.35],
  ].forEach(([freq, delay]) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.3, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 1.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + 1.2);
  });
};

// How loud the hum gets, and how long it takes to fade in and out.
const MOTOR_VOLUME = 0.12;
const MOTOR_FADE_IN = 0.5;
const MOTOR_FADE_OUT = 0.8;

let motor: { gain: GainNode; sources: AudioScheduledSourceNode[] } | null = null;

// A low rumble (filtered noise) with a quiet motor tone underneath.
export const startMotor = () => {
  if (motor || !audio) return;
  const ctx = audio;
  const now = ctx.currentTime;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(MOTOR_VOLUME, now + MOTOR_FADE_IN);
  gain.connect(ctx.destination);

  // Two seconds of "brown" noise, looped: deep and soft, like air and cables.
  const noise = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  noise.buffer = buffer;
  noise.loop = true;
  const rumble = ctx.createBiquadFilter();
  rumble.type = "lowpass";
  rumble.frequency.value = 350;
  noise.connect(rumble).connect(gain);

  // The motor: a low tone that wobbles a little, so it sounds mechanical.
  const tone = ctx.createOscillator();
  tone.type = "triangle";
  tone.frequency.value = 70;
  const wobble = ctx.createOscillator();
  wobble.frequency.value = 3;
  const wobbleDepth = ctx.createGain();
  wobbleDepth.gain.value = 2;
  wobble.connect(wobbleDepth).connect(tone.frequency);
  const toneLevel = ctx.createGain();
  toneLevel.gain.value = 0.25;
  tone.connect(toneLevel).connect(gain);

  const sources = [noise, tone, wobble];
  sources.forEach((s) => s.start(now));
  motor = { gain, sources };
};

export const stopMotor = () => {
  if (!motor || !audio) return;
  const { gain, sources } = motor;
  motor = null;
  const now = audio.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + MOTOR_FADE_OUT);
  sources.forEach((s) => s.stop(now + MOTOR_FADE_OUT + 0.05));
};

// Footsteps: someone stepping in or out once the doors are open.
const STEPS = 4;
const STEP_START = 1.0; // seconds after arrival; the doors are open by then
const STEP_GAP = 0.6; // slow, deliberate steps
const STEP_VOLUME = 0.5;
// How much the steps echo, like walking down a stone hallway. 0 is no echo.
const HALL_ECHO = 0.45;
const HALL_SECONDS = 1.6;

let noiseBuffer: AudioBuffer | null = null;
let hall: { input: GainNode } | null = null;

// A stone hallway: the steps go out dry, plus through an echo made from a
// burst of noise that dies away (a made-up "room" for the sound to ring in).
const hallInput = (ctx: AudioContext) => {
  if (!hall) {
    const input = ctx.createGain();
    input.connect(ctx.destination);

    const length = Math.floor(ctx.sampleRate * HALL_SECONDS);
    const room = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = room.getChannelData(ch);
      for (let i = 0; i < length; i++)
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
    }
    const echo = ctx.createConvolver();
    echo.buffer = room;
    // Stone soaks up the highs, so the echo is darker than the step.
    const dark = ctx.createBiquadFilter();
    dark.type = "lowpass";
    dark.frequency.value = 1200;
    const echoLevel = ctx.createGain();
    echoLevel.gain.value = HALL_ECHO;
    input.connect(echo).connect(dark).connect(echoLevel).connect(ctx.destination);

    hall = { input };
  }
  return hall.input;
};

// Slow, heavy steps echoing down a stone hallway.
// A step is mostly a soft, deep thump (the heel landing), with a muffled
// scuff of shoe on floor under it. Phone speakers can't play very deep
// sounds, so the thump sits around 60-150 Hz where they still can.
export const footsteps = () => {
  if (!audio) return;
  const ctx = audio;
  const out = hallInput(ctx);
  noiseBuffer ??= (() => {
    const b = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  })();

  for (let n = 0; n < STEPS; n++) {
    // Steps aren't perfectly even, and left and right feet differ a little.
    const at = ctx.currentTime + STEP_START + n * STEP_GAP + Math.random() * 0.05;
    const level = STEP_VOLUME * (n % 2 ? 0.85 : 1) * (0.9 + Math.random() * 0.2);

    // The thump: a low tone that drops in pitch and dies away.
    const thump = ctx.createOscillator();
    thump.frequency.setValueAtTime(n % 2 ? 140 : 150, at);
    thump.frequency.exponentialRampToValueAtTime(55, at + 0.12);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.0001, at);
    thumpGain.gain.exponentialRampToValueAtTime(level, at + 0.015);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
    thump.connect(thumpGain).connect(out);
    thump.start(at);
    thump.stop(at + 0.25);

    // The scuff: noise with the highs cut off, so it's a muffled "fff", not a tap.
    const scuff = ctx.createBufferSource();
    scuff.buffer = noiseBuffer;
    const muffle = ctx.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = n % 2 ? 420 : 360;
    const scuffGain = ctx.createGain();
    scuffGain.gain.setValueAtTime(0.0001, at);
    scuffGain.gain.exponentialRampToValueAtTime(level * 0.5, at + 0.02);
    scuffGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
    scuff.connect(muffle).connect(scuffGain).connect(out);
    scuff.start(at);
    scuff.stop(at + 0.2);
  }
};
