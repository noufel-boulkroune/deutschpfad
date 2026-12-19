/**
 * A scripted stand-in for the browser's speech recogniser (webkitSpeechRecognition).
 *
 * A test sets window.__srScript = { sessions: Step[][] } before tapping the mic.
 * Each recognition session (start → end) plays its own step list; times are ms
 * after that session's start(). Steps:
 *   { at, type: "interim", text }        partial text (not final)
 *   { at, type: "final", text, alts? }   final text (+ other alternatives)
 *   { at, type: "error", code }          e.g. "no-speech"
 *   { at, type: "end" }                  the BROWSER ends the session by itself
 * cumulative: true makes every final repeat all earlier text (Android behaviour).
 * The fake logs to window.__sr: starts/stops/aborts timestamps and finals (time of each final).
 */
export function fakeSpeechInit() {
  type Step = { at: number; type: "interim" | "final" | "error" | "end"; text?: string; alts?: string[]; code?: string };
  type Win = Window & {
    __srScript?: { sessions: Step[][]; cumulative?: boolean };
    __sr: { starts: number[]; stops: number[]; aborts: number[]; finals: number[] };
    webkitSpeechRecognition?: unknown;
    SpeechRecognition?: unknown;
  };
  const w = window as unknown as Win;
  w.__sr = { starts: [], stops: [], aborts: [], finals: [] };
  let session = 0;
  let lastScript: unknown = null; // a new script starts again at its first session

  class FakeRecognition {
    lang = ""; interimResults = false; maxAlternatives = 1; continuous = false;
    onresult: ((e: unknown) => void) | null = null;
    onerror: ((e: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    private timers: number[] = [];
    private results: { alts: string[]; isFinal: boolean }[] = [];
    private ended = false;
    private said = "";

    start() {
      w.__sr.starts.push(performance.now());
      if (w.__srScript !== lastScript) { lastScript = w.__srScript; session = 0; }
      const steps = w.__srScript?.sessions[session++] ?? [];
      for (const s of steps) this.timers.push(window.setTimeout(() => this.step(s), s.at));
    }
    private emit(changedFrom: number) {
      const results = this.results.map((r) => Object.assign(r.alts.map((t) => ({ transcript: t, confidence: 0.9 })), { isFinal: r.isFinal }));
      this.onresult?.({ results, resultIndex: changedFrom });
    }
    private step(s: Step) {
      if (this.ended) return;
      const last = this.results[this.results.length - 1];
      if (s.type === "interim") {
        if (last && !last.isFinal) last.alts = [s.text!];
        else this.results.push({ alts: [s.text!], isFinal: false });
        this.emit(this.results.length - 1);
      } else if (s.type === "final") {
        const text = w.__srScript?.cumulative ? (this.said ? this.said + " " : "") + s.text : s.text!;
        this.said = text;
        const r = { alts: [text, ...(s.alts ?? [])], isFinal: true };
        if (last && !last.isFinal) this.results[this.results.length - 1] = r; else this.results.push(r);
        w.__sr.finals.push(performance.now());
        this.emit(this.results.length - 1);
      } else if (s.type === "error") {
        this.onerror?.({ error: s.code! });
      } else if (s.type === "end") {
        this.finishSoon();
      }
    }
    private finishSoon() {
      if (this.ended) return;
      this.ended = true;
      this.timers.forEach(clearTimeout);
      window.setTimeout(() => this.onend?.(), 30);
    }
    stop() {
      w.__sr.stops.push(performance.now());
      // Like Chrome: unfinished text becomes final, then the session ends.
      const last = this.results[this.results.length - 1];
      if (last && !last.isFinal) { last.isFinal = true; this.emit(this.results.length - 1); }
      this.finishSoon();
    }
    abort() {
      w.__sr.aborts.push(performance.now());
      if (this.ended) return;
      this.onerror?.({ error: "aborted" });
      this.finishSoon();
    }
  }
  w.webkitSpeechRecognition = FakeRecognition;
  w.SpeechRecognition = FakeRecognition;
}
