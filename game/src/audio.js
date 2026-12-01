// Synthesised sound effects (WebAudio, no assets, no network): short oscillator blips shaped by
// a gain envelope. The audio context is created lazily on the first user gesture, so the page
// never complains about autoplay, and every call is guarded so a missing AudioContext is silent.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      context = null;
    }
    return context;
  }

  /** Unlock audio from a user gesture (call on confirm / pointerdown). */
  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') {
      try {
        void ctx.resume();
      } catch {
        // Audio stays off; the game plays fine without it.
      }
    }
  }

  function tone(freqStart, freqEnd, duration, type, volume) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // A failed blip is never worth breaking the frame.
    }
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      tone(880, 220, 0.09, 'square', 0.05);
    },
    explosion(big) {
      tone(big ? 160 : 240, 40, big ? 0.5 : 0.28, 'sawtooth', big ? 0.22 : 0.14);
      tone(90, 30, 0.35, 'triangle', 0.18);
    },
    hit() {
      tone(320, 60, 0.3, 'sawtooth', 0.2);
    },
    pickup() {
      tone(660, 1320, 0.16, 'sine', 0.12);
    },
    dash() {
      tone(300, 900, 0.12, 'sine', 0.08);
    },
    waveClear() {
      tone(523, 523, 0.1, 'triangle', 0.1);
      tone(659, 659, 0.1, 'triangle', 0.1);
      tone(784, 784, 0.18, 'triangle', 0.12);
    },
    gameOver() {
      tone(392, 392, 0.22, 'triangle', 0.12);
      tone(311, 311, 0.22, 'triangle', 0.12);
      tone(233, 110, 0.5, 'triangle', 0.14);
    },
  };
}
