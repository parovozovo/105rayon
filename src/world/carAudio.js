/**
 * Pure Web Audio API 90 BPM rap beat synthesizer for the white 2010 Mitsubishi ASX
 * parked outside "Полісся-Продукт". Distance-attenuated with lowpass muffling when far away.
 */
export function createProximityRapAudio(carPosition) {
  let ctx = null;
  let masterGain = null;
  let lowpass = null;
  let noiseBuffer = null;
  let schedulerId = null;
  let nextNoteTime = 0;
  let currentStep = 0;
  let lastKickTime = -10;
  let started = false;

  const BPM = 90;
  const STEP_SEC = 60 / BPM / 4; // 16th-note step (~0.1667s)

  // 16-step hip-hop pattern
  const KICK_STEPS = new Set([0, 3, 6, 10, 12]);
  const SNARE_STEPS = new Set([4, 12]);
  const HAT_STEPS = new Set([0, 2, 4, 6, 8, 10, 12, 13, 14, 15]);
  // Moody minor-key trap/rap bass & synth stab notes (Hz)
  const BASS_NOTES = {
    0: 46.25,  // F#1
    3: 46.25,
    6: 55.0,   // A1
    10: 51.91, // G#1
    12: 41.2,  // E1
  };
  const STAB_STEPS = new Set([0, 7, 10]);

  function makeNoiseBuffer(audioCtx) {
    const length = audioCtx.sampleRate * 0.25;
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function triggerKick(time) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.14);

    gain.gain.setValueAtTime(0.95, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.34);

    osc.connect(gain);
    gain.connect(lowpass);
    osc.start(time);
    osc.stop(time + 0.36);
    lastKickTime = time;
  }

  function triggerBass(time, freq) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.55, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.32);

    osc.connect(gain);
    gain.connect(lowpass);
    osc.start(time);
    osc.stop(time + 0.34);
  }

  function triggerSnare(time) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, time);
    bp.Q.value = 0.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(lowpass);
    src.start(time);
    src.stop(time + 0.17);
  }

  function triggerHat(time, accent = false) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6800, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(accent ? 0.18 : 0.1, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(lowpass);
    src.start(time);
    src.stop(time + 0.05);
  }

  function triggerStab(time) {
    const freqs = [220, 261.63, 329.63]; // A minor chord stab
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      gain.gain.setValueAtTime(0.08, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
      osc.connect(gain);
      gain.connect(lowpass);
      osc.start(time);
      osc.stop(time + 0.2);
    }
  }

  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    while (nextNoteTime < ctx.currentTime + 0.14) {
      const step = currentStep % 16;
      if (KICK_STEPS.has(step)) triggerKick(nextNoteTime);
      if (BASS_NOTES[step]) triggerBass(nextNoteTime, BASS_NOTES[step]);
      if (SNARE_STEPS.has(step)) triggerSnare(nextNoteTime);
      if (HAT_STEPS.has(step)) triggerHat(nextNoteTime, step % 4 === 2);
      if (STAB_STEPS.has(step)) triggerStab(nextNoteTime);

      nextNoteTime += STEP_SEC;
      currentStep = (currentStep + 1) % 16;
    }
  }

  function resume() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      noiseBuffer = makeNoiseBuffer(ctx);

      lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 600;

      masterGain = ctx.createGain();
      masterGain.gain.value = 0;

      lowpass.connect(masterGain);
      masterGain.connect(ctx.destination);
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (!started) {
      started = true;
      nextNoteTime = ctx.currentTime + 0.05;
      schedulerId = window.setInterval(schedule, 45);
    }
  }

  function update(listenerPos) {
    if (!ctx || !masterGain || !lowpass) return 0;

    const dist = listenerPos.distanceTo(carPosition);
    const maxDist = 42;
    const minDist = 4;
    let targetGain = 0;
    let targetCutoff = 320;

    if (dist < maxDist) {
      const norm = 1 - Math.max(0, dist - minDist) / (maxDist - minDist);
      const curved = norm * norm;
      targetGain = curved * 0.58;
      targetCutoff = 320 + curved * 9200;
    }

    masterGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.08);
    lowpass.frequency.setTargetAtTime(targetCutoff, ctx.currentTime, 0.08);

    const sinceKick = ctx.currentTime - lastKickTime;
    if (dist < maxDist && sinceKick >= 0 && sinceKick < 0.22) {
      return (1 - sinceKick / 0.22) * (targetGain / 0.58);
    }
    return 0;
  }

  function dispose() {
    if (schedulerId !== null) clearInterval(schedulerId);
    if (ctx) ctx.close().catch(() => {});
  }

  return { resume, update, dispose };
}
