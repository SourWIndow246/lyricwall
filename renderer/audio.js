// System-audio analysis (WASAPI loopback via getDisplayMedia, granted by the main process).
// Exposes a per-frame snapshot: { level, bass, mid, high, beat, pulse, active }.

export class Audio {
  constructor() {
    this.snap = { level: 0, bass: 0, mid: 0, high: 0, beat: false, pulse: 0, active: false, bpmPhase: 0 };
    this.prevBass = 0;
    this.fluxHist = [];
    this.lastBeat = 0;
    this.maxBass = 0.2;
    this.maxLevel = 0.1;
  }

  async start() {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: { width: 2, height: 2, frameRate: 1 }, audio: true });
      stream.getVideoTracks().forEach(t => t.stop());
      if (!stream.getAudioTracks().length) return false;
      this.ctx = new AudioContext();
      const src = this.ctx.createMediaStreamSource(stream);
      this.an = this.ctx.createAnalyser();
      this.an.fftSize = 2048;
      this.an.smoothingTimeConstant = 0.55;
      src.connect(this.an);
      this.freq = new Uint8Array(this.an.frequencyBinCount);
      this.time = new Uint8Array(this.an.fftSize);
      this.snap.active = true;
      return true;
    } catch (e) {
      console.warn('audio capture unavailable', e);
      return false;
    }
  }

  band(lo, hi) {
    const hz = this.ctx.sampleRate / this.an.fftSize;
    const a = Math.max(1, Math.floor(lo / hz)), b = Math.min(this.freq.length - 1, Math.ceil(hi / hz));
    let s = 0;
    for (let i = a; i <= b; i++) s += this.freq[i];
    return s / ((b - a + 1) * 255);
  }

  update(dt) {
    const s = this.snap;
    s.beat = false;
    if (!this.an) { s.pulse = Math.max(0, s.pulse - dt * 3); return s; }
    this.an.getByteFrequencyData(this.freq);
    this.an.getByteTimeDomainData(this.time);
    let sum = 0;
    for (let i = 0; i < this.time.length; i++) { const v = (this.time[i] - 128) / 128; sum += v * v; }
    const rms = Math.sqrt(sum / this.time.length);
    this.maxLevel = Math.max(this.maxLevel * 0.9995, rms, 0.02);
    const bass = this.band(30, 150), mid = this.band(300, 2000), high = this.band(4000, 12000);
    this.maxBass = Math.max(this.maxBass * 0.9993, bass, 0.05);
    s.level += ((rms / this.maxLevel) - s.level) * Math.min(1, dt * 12);
    s.bass += ((bass / this.maxBass) - s.bass) * Math.min(1, dt * 18);
    s.mid += (mid - s.mid) * Math.min(1, dt * 10);
    s.high += (high - s.high) * Math.min(1, dt * 10);

    // onset detection on the bass band (spectral flux with adaptive threshold)
    const flux = Math.max(0, bass - this.prevBass);
    this.prevBass = bass;
    this.fluxHist.push(flux);
    if (this.fluxHist.length > 43) this.fluxHist.shift();
    const mean = this.fluxHist.reduce((a, b) => a + b, 0) / this.fluxHist.length;
    const sd = Math.sqrt(this.fluxHist.reduce((a, b) => a + (b - mean) ** 2, 0) / this.fluxHist.length);
    const now = performance.now();
    if (flux > mean + 1.6 * sd && flux > 0.012 && now - this.lastBeat > 230 && rms > 0.01) {
      s.beat = true;
      s.pulse = 1;
      this.lastBeat = now;
    } else {
      s.pulse = Math.max(0, s.pulse - dt * 4);
    }
    return s;
  }
}
