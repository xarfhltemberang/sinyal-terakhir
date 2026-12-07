// Sound only, through WebAudio: short oscillator beeps for clicks, denials,
// pickups, power-on and the low-battery warning, plus a small victory arpeggio.
// No audio files are shipped; nothing plays before the player's first click,
// so autoplay policy is never fought. A `muted` flag silences everything.
export function createAudio() {
  let context = null;
  let muted = false;
  function ensure() {
    if (context === null) {
      try {
        const Ctor = window.AudioContext ?? window.webkitAudioContext;
        context = Ctor ? new Ctor() : null;
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }
  function beep(freq, seconds, type, gain) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type ?? 'sine';
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(gain ?? 0.08, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // Audio is decoration: a failure here never breaks the game.
    }
  }
  return {
    unlock() {
      ensure();
    },
    click() {
      beep(660, 0.06, 'sine', 0.05);
    },
    pickup() {
      beep(880, 0.08, 'sine', 0.06);
      setTimeout(() => beep(1174, 0.1, 'sine', 0.06), 70);
    },
    deny() {
      beep(180, 0.16, 'square', 0.04);
    },
    power() {
      beep(220, 0.12, 'triangle', 0.07);
      setTimeout(() => beep(440, 0.14, 'triangle', 0.07), 110);
    },
    lowBattery() {
      beep(980, 0.09, 'square', 0.05);
    },
    victory() {
      [523, 659, 784, 1046].forEach((freq, i) => setTimeout(() => beep(freq, 0.22, 'sine', 0.07), i * 130));
    },
    setMuted(value) {
      muted = value === true;
    },
    isMuted() {
      return muted;
    },
  };
}
