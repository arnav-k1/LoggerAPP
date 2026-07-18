// Minimal MediaRecorder wrapper so app.js can do:
//   const rec = new MicRecorder();
//   await rec.start(); ... await rec.stop() -> File
// Browsers without mic support (or denied permission) just won't offer the
// record button; file upload always works as a fallback.
class MicRecorder {
  constructor() {
    this.mediaRecorder = null;
    this.chunks = [];
    this.stream = null;
  }

  static isSupported() {
    return !!(navigator.mediaDevices && window.MediaRecorder);
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.mediaRecorder = new MediaRecorder(this.stream);
    this.chunks = [];
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.mediaRecorder.start();
  }

  // Resolves with a File once the recorder has flushed its last chunk.
  stop() {
    return new Promise((resolve) => {
      this.mediaRecorder.onstop = () => {
        this.stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(this.chunks, { type: "audio/webm" });
        resolve(new File([blob], `recording-${Date.now()}.webm`, { type: "audio/webm" }));
      };
      this.mediaRecorder.stop();
    });
  }
}
