/** Record the learner's voice so they can compare it with the model audio. */
export const recordingSupported = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";

export interface Recording {
  /** Resolves when recording stops: an object URL to play it back, and the raw recording. */
  result: Promise<{ url: string; blob: Blob }>;
  stop(): void;
}

export async function startRecording(maxMs = 8000): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mr = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  mr.ondataavailable = (e) => chunks.push(e.data);
  const result = new Promise<{ url: string; blob: Blob }>((resolve) => {
    mr.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
      resolve({ url: URL.createObjectURL(blob), blob });
    };
  });
  mr.start();
  const timer = setTimeout(() => mr.state === "recording" && mr.stop(), maxMs);
  return { result, stop: () => { clearTimeout(timer); if (mr.state === "recording") mr.stop(); } };
}
