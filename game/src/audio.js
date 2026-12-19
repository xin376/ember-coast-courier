// Ember Coast Courier — procedural Web Audio engine drone, slipstream wind, chimes, and alerts.
(function (root) {
  root.ECC = root.ECC || {};
})(window);

function createFlightAudio() {
  const state = {
    ctx: null,
    engineOscA: null,
    engineOscB: null,
    engineGain: null,
    engineFilter: null,
    windGain: null,
    windFilter: null,
    muted: false,
    unlocked: false,
    stallTimer: 0,
  };

  function unlock() {
    if (state.unlocked) {
      if (state.ctx && state.ctx.state === 'suspended') {
        state.ctx.resume().catch(function () {});
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = new AC();
      state.ctx = ctx;

      const engOscA = ctx.createOscillator();
      const engOscB = ctx.createOscillator();
      const engFilter = ctx.createBiquadFilter();
      const engGain = ctx.createGain();
      engOscA.type = 'sawtooth';
      engOscB.type = 'triangle';
      engOscA.frequency.value = 54;
      engOscB.frequency.value = 108;
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 240;
      engGain.gain.value = 0.0;
      engOscA.connect(engFilter);
      engOscB.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(ctx.destination);
      engOscA.start();
      engOscB.start();

      // Slipstream noise buffer.
      const len = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 500;
      windFilter.Q.value = 0.9;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.0;
      noiseSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(ctx.destination);
      noiseSrc.start();

      state.engineOscA = engOscA;
      state.engineOscB = engOscB;
      state.engineFilter = engFilter;
      state.engineGain = engGain;
      state.windFilter = windFilter;
      state.windGain = windGain;
      state.unlocked = true;
    } catch (_err) {
      state.unlocked = false;
    }
  }

  function update(aircraft, active, dt) {
    if (!state.unlocked || !state.ctx) return;
    const now = state.ctx.currentTime;
    if (!active || state.muted || aircraft.crashed) {
      state.engineGain.gain.setTargetAtTime(0, now, 0.08);
      state.windGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const power = aircraft.engineOut ? 0 : 0.25 + aircraft.throttle * 0.75;
    state.engineOscA.frequency.setTargetAtTime(48 + power * 52, now, 0.08);
    state.engineOscB.frequency.setTargetAtTime(96 + power * 104, now, 0.08);
    state.engineFilter.frequency.setTargetAtTime(190 + power * 420, now, 0.08);
    state.engineGain.gain.setTargetAtTime(aircraft.engineOut ? 0 : 0.035 + aircraft.throttle * 0.045, now, 0.08);

    const speedFrac = clamp(aircraft.speed / 90, 0, 1);
    state.windFilter.frequency.setTargetAtTime(280 + speedFrac * 1200, now, 0.1);
    state.windGain.gain.setTargetAtTime(0.012 + speedFrac * 0.042, now, 0.1);

    if (aircraft.stalling) {
      state.stallTimer -= dt;
      if (state.stallTimer <= 0) {
        playTone(620, 0.11, 'square', 0.04);
        state.stallTimer = 0.34;
      }
    }
  }

  function playTone(freq, dur, type, vol, delay) {
    if (!state.unlocked || !state.ctx || state.muted) return;
    const t0 = state.ctx.currentTime + (delay || 0);
    const osc = state.ctx.createOscillator();
    const g = state.ctx.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol || 0.08, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(state.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function playRing(bullseye) {
    playTone(523.25, 0.22, 'triangle', 0.09, 0);
    playTone(659.25, 0.24, 'triangle', 0.09, 0.07);
    if (bullseye) playTone(783.99, 0.35, 'sine', 0.10, 0.14);
  }

  function playToggle() {
    playTone(320, 0.10, 'sine', 0.05, 0);
    playTone(420, 0.09, 'sine', 0.04, 0.05);
  }

  function playTouchdown() {
    playTone(135, 0.14, 'sawtooth', 0.08, 0);
    playTone(95, 0.18, 'triangle', 0.07, 0.04);
  }

  function playFanfare() {
    playTone(392.0, 0.25, 'triangle', 0.08, 0);
    playTone(493.88, 0.25, 'triangle', 0.08, 0.12);
    playTone(587.33, 0.32, 'triangle', 0.08, 0.24);
    playTone(783.99, 0.55, 'sine', 0.09, 0.38);
  }

  function playCrash() {
    playTone(110, 0.55, 'sawtooth', 0.14, 0);
    playTone(68, 0.65, 'square', 0.10, 0.06);
  }

  return {
    unlock: unlock,
    update: update,
    playRing: playRing,
    playToggle: playToggle,
    playTouchdown: playTouchdown,
    playFanfare: playFanfare,
    playCrash: playCrash,
  };
}

window.ECC.createFlightAudio = createFlightAudio;
