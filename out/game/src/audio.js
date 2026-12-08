// Ember Derby — all sound is synthesised with WebAudio: no audio files,
// no network. A kick thump, a referee whistle, a goal cheer built from
// filtered noise and a little arpeggio, plus a quiet crowd bed under play.

export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
    this.crowdNodes = null;
  }

  ensure() {
    if (!this.context) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      this.context = new Ctor();
    }
    if (this.context.state === 'suspended') void this.context.resume();
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) this.stopCrowd();
    else if (this.context) this.startCrowd();
  }

  _tone({ type = 'sine', from = 440, to = 440, seconds = 0.15, gain = 0.2, when = 0 }) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    const amp = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(amp).connect(this.context.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  _noise({ seconds = 0.4, gain = 0.25, filterFreq = 1200, when = 0, type = 'bandpass' }) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime + when;
    const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.context.createBufferSource();
    src.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const amp = this.context.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    src.connect(filter).connect(amp).connect(this.context.destination);
    src.start(t0);
    src.stop(t0 + seconds + 0.02);
  }

  click() {
    this._tone({ type: 'triangle', from: 660, to: 520, seconds: 0.07, gain: 0.12 });
  }

  kick(power = 1) {
    this._tone({ type: 'sine', from: 150, to: 55, seconds: 0.12, gain: 0.3 * power });
    this._noise({ seconds: 0.06, gain: 0.1, filterFreq: 900 });
  }

  bounce() {
    this._tone({ type: 'sine', from: 220, to: 140, seconds: 0.06, gain: 0.08 });
  }

  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i++) {
      const when = i * 0.28;
      this._tone({ type: 'square', from: 2350, to: 2150, seconds: 0.22, gain: 0.06, when });
      this._tone({ type: 'square', from: 2450, to: 2350, seconds: 0.22, gain: 0.04, when });
    }
  }

  goalCheer() {
    this._noise({ seconds: 1.4, gain: 0.22, filterFreq: 1000 });
    this._noise({ seconds: 0.9, gain: 0.14, filterFreq: 2400, when: 0.1 });
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => this._tone({ type: 'triangle', from: freq, seconds: 0.22, gain: 0.14, when: 0.05 + i * 0.09 }));
  }

  saveCheer() {
    this._noise({ seconds: 0.5, gain: 0.14, filterFreq: 1600 });
    this._tone({ type: 'triangle', from: 784, to: 988, seconds: 0.16, gain: 0.12 });
  }

  startCrowd() {
    if (!this.context || this.muted || this.crowdNodes) return;
    const length = this.context.sampleRate * 2;
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.context.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const amp = this.context.createGain();
    amp.gain.value = 0.035;
    src.connect(filter).connect(amp).connect(this.context.destination);
    src.start();
    this.crowdNodes = { src, amp };
  }

  stopCrowd() {
    if (!this.crowdNodes) return;
    try {
      this.crowdNodes.src.stop();
    } catch {
      /* already stopped */
    }
    this.crowdNodes = null;
  }
}
