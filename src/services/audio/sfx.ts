/**
 * Tiny answer sounds (right / wrong), synthesised so there are no files to load.
 * Turned off in Settings → Sound effects.
 */
let ctx: AudioContext | null = null;
let enabled = true;
export const setSfx = (on: boolean) => { enabled = on; };

function tone(freqs: number[], dur: number, type: OscillatorType, gain: number) {
  if (!enabled || typeof AudioContext === "undefined") return;
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const t0 = ctx.currentTime;
    freqs.forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.type = type;
      o.frequency.value = f;
      const start = t0 + i * dur * 0.8;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(gain, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(g).connect(ctx!.destination);
      o.start(start);
      o.stop(start + dur + 0.02);
    });
  } catch {
    /* sound effects are optional */
  }
}

export const sfx = {
  /** "Your turn": played just before the microphone opens by itself. */
  ready: () => tone([940], 0.09, "sine", 0.08),
  right: () => tone([660, 880], 0.14, "sine", 0.12),
  wrong: () => tone([220, 180], 0.18, "triangle", 0.1),
};
