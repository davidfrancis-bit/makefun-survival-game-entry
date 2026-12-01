// Every sound is synthesized with WebAudio: short oscillator blips, no audio files.
// Created lazily on the first user gesture so browsers allow it; a failed context is
// silently ignored and the game stays quiet.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }
  function blip(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      g.gain.setValueAtTime(gain, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Sound is garnish; never let it break the game.
    }
  }
  return {
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    chop() {
      blip(190, 0.09, 'square', 0.12, 90);
    },
    pickup() {
      blip(660, 0.08, 'sine', 0.14, 990);
    },
    hit() {
      blip(140, 0.12, 'sawtooth', 0.16, 70);
    },
    hurt() {
      blip(220, 0.2, 'sawtooth', 0.18, 90);
    },
    build() {
      blip(330, 0.12, 'triangle', 0.16, 520);
    },
    eat() {
      blip(520, 0.1, 'sine', 0.14, 700);
    },
    night() {
      blip(98, 0.5, 'sine', 0.14, 65);
    },
    dawn() {
      blip(392, 0.3, 'sine', 0.12, 587);
    },
    gameOver() {
      blip(220, 0.7, 'triangle', 0.16, 55);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
