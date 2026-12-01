// STARLIGHT SALVAGE — sound.
//
// All sound is synthesized with WebAudio: short oscillator blips and a
// filtered noise burst, no audio files. The context is created lazily on
// the first user gesture (browsers block autoplay), and every call is
// wrapped so a missing or blocked audio API can never break the game.

export function makeAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      // A context created before a gesture starts suspended; resume it
      // whenever sound is asked for so the first pickup is heard.
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
    } catch (err) {
      ctx = null;
      return false;
    }
    return true;
  }

  function tone(freqFrom, freqTo, duration, type, when = 0) {
    if (muted || !ensure()) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqFrom, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + duration);
      gain.gain.setValueAtTime(0.9, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch (err) {
      /* sound is decoration; a failure here must never stop the game */
    }
  }

  function noise(duration, filterFreq) {
    if (muted || !ensure()) return;
    try {
      const t0 = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.8, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    } catch (err) {
      /* sound is decoration; a failure here must never stop the game */
    }
  }

  return {
    // Call from the first user gesture so the context is allowed to start.
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    pickup() {
      tone(880, 1320, 0.09, 'sine');
    },
    deliver(combo) {
      // A little rising arpeggio; higher combos climb higher.
      const base = 523 * (1 + 0.06 * Math.min(combo, 5));
      tone(base, base, 0.1, 'triangle');
      tone(base * 1.25, base * 1.25, 0.1, 'triangle', 0.07);
      tone(base * 1.5, base * 1.5, 0.16, 'triangle', 0.14);
    },
    smash() {
      noise(0.18, 1800);
      tone(220, 60, 0.16, 'square');
    },
    crash() {
      noise(0.35, 700);
      tone(160, 40, 0.3, 'sawtooth');
    },
    dash() {
      noise(0.16, 3200);
      tone(300, 900, 0.14, 'sine');
    },
    wave() {
      tone(392, 392, 0.12, 'triangle');
      tone(587, 587, 0.18, 'triangle', 0.1);
    },
    click() {
      tone(660, 660, 0.05, 'sine');
    },
  };
}
