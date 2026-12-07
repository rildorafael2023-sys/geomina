'use strict';
// ==================================================================
//  Áudio sintetizado (WebAudio): efeitos, ambiente de caverna, música
// ==================================================================
(function () {
  const G = window.G;
  const A = (G.audio = { on: true, ctx: null, ready: false });
  let master, sfxBus, musBus, ambBus, noiseBuf, waterGain, waterFilter, reverb;

  A.init = function () {
    if (A.ready) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (A.ctx = new AC());
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    // "reverb" de caverna: atrasos realimentados
    reverb = ctx.createGain(); reverb.gain.value = 0.35;
    const d1 = ctx.createDelay(); d1.delayTime.value = 0.13;
    const d2 = ctx.createDelay(); d2.delayTime.value = 0.21;
    const fb = ctx.createGain(); fb.gain.value = 0.42;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    reverb.connect(d1); reverb.connect(d2); d1.connect(lp); d2.connect(lp); lp.connect(fb); fb.connect(d1); lp.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.7; sfxBus.connect(master); sfxBus.connect(reverb);
    musBus = ctx.createGain(); musBus.gain.value = 0.22; musBus.connect(master); musBus.connect(reverb);
    ambBus = ctx.createGain(); ambBus.gain.value = 0.5; ambBus.connect(master);
    // ruído
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // ambiente: vento grave da caverna
    const wn = ctx.createBufferSource(); wn.buffer = noiseBuf; wn.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 180;
    const wg = ctx.createGain(); wg.gain.value = 0.35;
    wn.connect(wf); wf.connect(wg); wg.connect(ambBus); wn.start();
    const drone = ctx.createOscillator(); drone.type = 'sine'; drone.frequency.value = 55;
    const dg = ctx.createGain(); dg.gain.value = 0.05; drone.connect(dg); dg.connect(ambBus); drone.start();
    // água (volume controlado pela distância das cachoeiras)
    const wa = ctx.createBufferSource(); wa.buffer = noiseBuf; wa.loop = true;
    waterFilter = ctx.createBiquadFilter(); waterFilter.type = 'bandpass'; waterFilter.frequency.value = 900; waterFilter.Q.value = 0.6;
    waterGain = ctx.createGain(); waterGain.gain.value = 0;
    wa.connect(waterFilter); waterFilter.connect(waterGain); waterGain.connect(ambBus); wa.start();
    A.ready = true;
    A.music();
  };
  A.toggle = function () {
    A.on = !A.on;
    if (master) master.gain.value = A.on ? 0.8 : 0;
  };
  A.water = function (v) { if (waterGain) waterGain.gain.setTargetAtTime(v * 0.6, A.ctx.currentTime, 0.3); };

  function env(g, t, a, dcy, peak) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy);
  }
  function tone(freq, dur, type, vol, bus, when, slide) {
    if (!A.ready || !A.on) return;
    const ctx = A.ctx, t = ctx.currentTime + (when || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    env(g, t, 0.005, dur, vol || 0.2);
    o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, freq, q, vol, when, type) {
    if (!A.ready || !A.on) return;
    const ctx = A.ctx, t = ctx.currentTime + (when || 0);
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    const g = ctx.createGain(); env(g, t, 0.003, dur, vol || 0.3);
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  A.sfx = function (k, p) {
    if (!A.ready || !A.on) return;
    switch (k) {
      case 'hit': // martelo na rocha: estalo + tinido metálico
        noise(0.08, 1800 + Math.random() * 800, 2, 0.35);
        tone(1400 + Math.random() * 300, 0.12, 'triangle', 0.08);
        break;
      case 'clank': tone(2200, 0.25, 'square', 0.06); tone(2900, 0.2, 'triangle', 0.06); noise(0.05, 3000, 4, 0.2); break;
      case 'break': noise(0.35, 500, 0.7, 0.5); noise(0.2, 1200, 1, 0.25, 0.03); tone(120, 0.2, 'sine', 0.2, null, 0, 60); break;
      case 'pickup': tone(880 + (p || 0) * 40, 0.08, 'square', 0.05); tone(1320 + (p || 0) * 40, 0.1, 'square', 0.04, null, 0.05); break;
      case 'discover':
        [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, null, i * 0.09));
        tone(262, 0.9, 'sine', 0.12, null, 0.1);
        break;
      case 'hurt': tone(300, 0.2, 'sawtooth', 0.12, null, 0, 120); noise(0.1, 600, 1, 0.2); break;
      case 'mobhit': tone(500, 0.08, 'square', 0.08, null, 0, 250); noise(0.06, 2000, 2, 0.2); break;
      case 'mobdie': tone(400, 0.3, 'square', 0.08, null, 0, 80); noise(0.25, 900, 0.8, 0.3); break;
      case 'torch': noise(0.3, 3000, 0.5, 0.2, 0, 'highpass'); tone(200, 0.15, 'sine', 0.1, null, 0, 400); break;
      case 'ping': {
        const s = p || 0.5;
        tone(600 + s * 900, 0.18, 'sine', 0.14); tone(600 + s * 900, 0.18, 'sine', 0.07, null, 0.22);
        break;
      }
      case 'splash': noise(0.3, 1400, 0.8, 0.25); break;
      case 'pan': noise(0.6, 2200, 3, 0.12); tone(1800, 0.05, 'triangle', 0.03, null, 0.3); break;
      case 'chest': tone(392, 0.12, 'square', 0.06); tone(523, 0.12, 'square', 0.06, null, 0.1); tone(784, 0.25, 'square', 0.06, null, 0.2); break;
      case 'craft': [392, 494, 587, 784].forEach((f, i) => tone(f, 0.2, 'triangle', 0.1, null, i * 0.07)); noise(0.1, 2500, 3, 0.2); break;
      case 'rumble': noise(1.6, 90, 0.5, 0.7, 0, 'lowpass'); tone(50, 1.5, 'sine', 0.3); break;
      case 'roar': tone(90, 1.2, 'sawtooth', 0.18, null, 0, 45); noise(1.0, 200, 0.6, 0.4, 0, 'lowpass'); break;
      case 'slam': noise(0.5, 120, 0.5, 0.8, 0, 'lowpass'); tone(60, 0.5, 'sine', 0.4, null, 0, 30); break;
      case 'ui': tone(1000, 0.05, 'square', 0.04); break;
      case 'fire': noise(0.5, 800, 0.4, 0.15, 0, 'lowpass'); break;
      case 'step': noise(0.04, 400 + Math.random() * 200, 1.5, 0.05); break;
      case 'rockfall': noise(0.25, 300, 0.6, 0.35); tone(90, 0.2, 'sine', 0.15); break;
      case 'win': [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, null, i * 0.14)); break;
    }
  };

  // música generativa: arpejos pentatônicos suaves, tom de "aventura"
  const scales = {
    calma: [220, 247, 294, 330, 392, 440, 494, 587, 659],
    tensa: [196, 207.6, 262, 277, 311, 392, 415, 523, 554],
  };
  A.mood = 'calma';
  A.music = function () {
    if (!A.ready) return;
    let step = 0;
    const tick = () => {
      const sc = scales[A.mood] || scales.calma;
      const fast = A.mood === 'tensa';
      if (A.on) {
        if (step % 8 === 0) tone(sc[0] / 2, fast ? 0.9 : 2.2, 'sine', 0.22, musBus);
        if (step % 16 === 8) tone(sc[2] / 2, 2, 'sine', 0.16, musBus);
        if (Math.random() < (fast ? 0.75 : 0.5)) {
          const n = sc[Math.floor(Math.random() * sc.length)];
          tone(n, fast ? 0.25 : 0.6, 'triangle', 0.09, musBus);
          if (Math.random() < 0.3) tone(n * 1.5, 0.5, 'sine', 0.05, musBus, 0.12);
        }
      }
      step++;
      setTimeout(tick, fast ? 180 : 360);
    };
    tick();
  };
})();
