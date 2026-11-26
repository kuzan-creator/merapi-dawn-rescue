// Merapi Dawn Rescue — all sound is synthesised in code with WebAudio:
// engine drone, wind, ring chime, touchdown thud, crash, pickup and win.
export function makeSound() {
  const s = {
    ctx: null, master: null, engineOsc: null, engineGain: null,
    windSrc: null, windGain: null, windFilter: null, muted: false,
  };

  function ensure() {
    if (s.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      s.ctx = new AC();
      s.master = s.ctx.createGain();
      s.master.gain.value = 0.5;
      s.master.connect(s.ctx.destination);
      // Engine: two detuned saws through a low-pass.
      s.engineOsc = s.ctx.createOscillator();
      s.engineOsc.type = 'sawtooth';
      s.engineOsc.frequency.value = 62;
      const osc2 = s.ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.value = 93;
      const lp = s.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      s.engineGain = s.ctx.createGain();
      s.engineGain.gain.value = 0;
      s.engineOsc.connect(lp);
      osc2.connect(lp);
      lp.connect(s.engineGain);
      s.engineGain.connect(s.master);
      s.engineOsc.start();
      osc2.start();
      s.engineOsc2 = osc2;
      // Wind: looped noise through a band-pass.
      const len = s.ctx.sampleRate * 2;
      const buf = s.ctx.createBuffer(1, len, s.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      s.windSrc = s.ctx.createBufferSource();
      s.windSrc.buffer = buf;
      s.windSrc.loop = true;
      s.windFilter = s.ctx.createBiquadFilter();
      s.windFilter.type = 'bandpass';
      s.windFilter.frequency.value = 700;
      s.windFilter.Q.value = 0.6;
      s.windGain = s.ctx.createGain();
      s.windGain.gain.value = 0;
      s.windSrc.connect(s.windFilter);
      s.windFilter.connect(s.windGain);
      s.windGain.connect(s.master);
      s.windSrc.start();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    if (!s.ctx) return;
    const t = s.ctx.currentTime + when;
    const o = s.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = s.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(s.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noiseBurst(dur, vol, freq) {
    if (!s.ctx) return;
    const t = s.ctx.currentTime;
    const len = Math.floor(s.ctx.sampleRate * dur);
    const buf = s.ctx.createBuffer(1, len, s.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = s.ctx.createBufferSource();
    src.buffer = buf;
    const f = s.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = s.ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(s.master);
    src.start(t);
  }

  return {
    unlock() { if (ensure() && s.ctx.state === 'suspended') s.ctx.resume(); },
    setMuted(m) {
      s.muted = m;
      if (s.master) s.master.gain.value = m ? 0 : 0.5;
    },
    update(throttle, speed, onGround) {
      if (!s.ctx || s.muted) return;
      const t = s.ctx.currentTime;
      const rpm = 55 + throttle * 75 + (onGround ? 0 : 8);
      s.engineOsc.frequency.setTargetAtTime(rpm, t, 0.1);
      s.engineOsc2.frequency.setTargetAtTime(rpm * 1.5, t, 0.1);
      s.engineGain.gain.setTargetAtTime(0.05 + throttle * 0.075, t, 0.15);
      const wind = Math.max(0, (speed - 18) / 70) * 0.16;
      s.windGain.gain.setTargetAtTime(wind, t, 0.2);
      s.windFilter.frequency.setTargetAtTime(500 + speed * 9, t, 0.2);
    },
    ring() { tone(880, 0.35, 'sine', 0.22); tone(1318, 0.5, 'sine', 0.18, 0.08); },
    touchdown() { tone(90, 0.25, 'sine', 0.4, 0, 45); noiseBurst(0.18, 0.25, 500); },
    crash() { noiseBurst(0.7, 0.5, 900); tone(70, 0.6, 'sine', 0.4, 0, 30); },
    pickup() { tone(523, 0.16, 'triangle', 0.2); tone(659, 0.16, 'triangle', 0.2, 0.12); tone(784, 0.3, 'triangle', 0.22, 0.24); },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.22, i * 0.14));
      tone(1318, 0.7, 'sine', 0.16, 0.6);
    },
    stall() { tone(440, 0.12, 'square', 0.08); tone(440, 0.12, 'square', 0.08, 0.18); },
    click() { tone(660, 0.07, 'sine', 0.15); },
  };
}
