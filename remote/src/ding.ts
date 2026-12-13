// The elevator's arrival "ding-dong", played on the phone's speaker.
let audio: AudioContext | null = null;

export const ding = () => {
  audio ??= new AudioContext();
  const now = audio.currentTime;
  [
    [880, 0],
    [698, 0.35],
  ].forEach(([freq, delay]) => {
    const osc = audio!.createOscillator();
    const gain = audio!.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.3, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 1.2);
    osc.connect(gain).connect(audio!.destination);
    osc.start(now + delay);
    osc.stop(now + delay + 1.2);
  });
};
