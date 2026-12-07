// Sound for Garuda Strikers, synthesized live with WebAudio — no audio files.
// One job: kick thumps, the referee's whistle, and a crowd that roars on goals.

export function createAudio() {
  const audio = { ctx: null, muted: false, crowdGain: null };

  function ensure() {
    if (audio.ctx) return audio.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
    return audio.ctx;
  }

  /** Short filtered-noise burst, the crowd's bed of sound. Loops quietly. */
  function startCrowdBed() {
    const ctx = ensure();
    if (!ctx || audio.crowdGain) return;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.6;
    audio.crowdGain = ctx.createGain();
    audio.crowdGain.gain.value = 0.015;
    noise.connect(filter).connect(audio.crowdGain).connect(ctx.destination);
    noise.start();
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    const ctx = ensure();
    if (!ctx || audio.muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
      startCrowdBed();
    },
    kick(power = 1) {
      tone(140, 0.09, 'sine', 0.35 * power, 0, 60);
    },
    pass() {
      tone(520, 0.06, 'triangle', 0.18, 0, 760);
    },
    whistle(kind) {
      // kind: 'start' (one blast), 'goal' (two blasts), 'fulltime' (three).
      const blasts = kind === 'fulltime' ? [0, 0.35, 0.7] : kind === 'goal' ? [0, 0.3] : [0];
      for (const at of blasts) {
        tone(2350, 0.28, 'square', 0.07, at);
        tone(2480, 0.28, 'square', 0.05, at);
      }
    },
    cheer() {
      const ctx = ensure();
      if (!ctx || audio.muted) return;
      if (audio.crowdGain) {
        audio.crowdGain.gain.cancelScheduledValues(ctx.currentTime);
        audio.crowdGain.gain.setValueAtTime(0.16, ctx.currentTime);
        audio.crowdGain.gain.exponentialRampToValueAtTime(0.03, ctx.currentTime + 2.4);
      }
      // A little goal jingle over the roar.
      tone(523, 0.16, 'triangle', 0.22, 0);
      tone(659, 0.16, 'triangle', 0.22, 0.14);
      tone(784, 0.3, 'triangle', 0.26, 0.28);
    },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.crowdGain) audio.crowdGain.gain.value = audio.muted ? 0 : 0.015;
      return audio.muted;
    },
  };
}
