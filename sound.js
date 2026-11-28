/* The sound stage: narration clips plus a room, footsteps and impacts synthesized live. No sound files except the voice. */
window.SceneSound = function (voiceUrls) {
  let ctx = null, master, voiceBus, sfx, roomGain, padGain, buffers = [], sources = [], enabled = true;
  let engine = null, panner = null, level = 1; const out = () => panner || sfx;
  function noiseBuf(sec, brown) {
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  }
  async function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    voiceBus = ctx.createGain(); voiceBus.connect(master);
    sfx = ctx.createGain(); sfx.connect(master);
    // a simple stone room: a few short decaying echoes
    const delays = [[0.031, 0.32], [0.057, 0.26], [0.089, 0.2], [0.143, 0.15], [0.21, 0.09]];
    delays.forEach(([t, g]) => { const d = ctx.createDelay(1); d.delayTime.value = t; const gg = ctx.createGain(); gg.gain.value = g; sfx.connect(d); d.connect(gg); gg.connect(master); });
    // the hum of a big room at night
    const room = ctx.createBufferSource(); room.buffer = noiseBuf(4, true); room.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340;
    roomGain = ctx.createGain(); roomGain.gain.value = 0;
    room.connect(lp); lp.connect(roomGain); roomGain.connect(master); room.start();
    // a low, slow chord under everything
    padGain = ctx.createGain(); padGain.gain.value = 0;
    const padLp = ctx.createBiquadFilter(); padLp.type = 'lowpass'; padLp.frequency.value = 520; padLp.Q.value = 0.4;
    [73.42, 110, 146.83, 174.61, 220].forEach((f, i) => {
      [-3, 3].forEach(det => { const o = ctx.createOscillator(); o.type = i < 2 ? 'sawtooth' : 'triangle'; o.frequency.value = f; o.detune.value = det + i; const g = ctx.createGain(); g.gain.value = i < 2 ? 0.02 : 0.03; o.connect(g); g.connect(padLp); o.start(); });
    });
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 150; lfo.connect(lg); lg.connect(padLp.frequency); lfo.start();
    padLp.connect(padGain); padGain.connect(master);
    buffers = await Promise.all(voiceUrls.map(async u => { const r = await fetch(u); return ctx.decodeAudioData(await r.arrayBuffer()); }));
  }
  function burst(freq, q, dur, gain, brown, delay) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(Math.max(dur, 0.2), brown);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); const t = ctx.currentTime + (delay || 0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * level, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(out()); s.start(t); s.stop(t + dur + 0.05);
  }
  function tone(f0, f1, dur, gain) {
    const o = ctx.createOscillator(); o.type = 'sine'; const g = ctx.createGain(), t = ctx.currentTime;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(gain * level, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(out()); o.start(t); o.stop(t + dur + 0.05);
  }
  // A rising or falling rush of air, with its own filter sweep.
  function rush(f0, f1, dur, gain, delay) { const s = ctx.createBufferSource(); s.buffer = noiseBuf(dur + .1); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1; const g = ctx.createGain(), t = ctx.currentTime + (delay || 0); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain * level, t + dur * .55); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(g); g.connect(out()); s.start(t); s.stop(t + dur + .05); }
  function note(fr, dur, gain, delay, type) { const o = ctx.createOscillator(); o.type = type || 'sine'; const g = ctx.createGain(), t = ctx.currentTime + (delay || 0); o.frequency.setValueAtTime(fr, t); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain * level, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(out()); o.start(t); o.stop(t + dur + .05); }
  const FX = {
    whoosh() { rush(300, 2400, .55, .5); },
    pass() { rush(1700, 380, .36, .36); },
    launch() { rush(180, 1500, .8, .5); tone(70, 180, .7, .3); },
    swell() { rush(160, 900, 2.2, .3); },
    door() { burst(420, .8, .22, .55, true); tone(170, 62, .34, .5); burst(2300, 1.4, .04, .22, false, .02); },
    click() { burst(3800, 1.6, .025, .3); burst(2400, 1.4, .02, .22, false, .09); burst(3100, 1.6, .02, .2, false, .17); },
    chime() { note(880, .5, .24); note(1318.5, .7, .2, .1); },
    buzz() { for (let i = 0; i < 3; i++) note(148, .13, .34, i * .2, 'square'); },
    meow() { const o = ctx.createOscillator(); o.type = 'sawtooth'; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 2.4; const g = ctx.createGain(), t = ctx.currentTime; o.frequency.setValueAtTime(540, t); o.frequency.linearRampToValueAtTime(880, t + .13); o.frequency.exponentialRampToValueAtTime(430, t + .42); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18 * level, t + .08); g.gain.exponentialRampToValueAtTime(.001, t + .45); o.connect(f); f.connect(g); g.connect(out()); o.start(t); o.stop(t + .5); },
    bark() { burst(1100, 1.6, .09, .55); tone(320, 150, .1, .4); burst(1100, 1.6, .08, .45, false, .19); },
    chirp() { for (let i = 0; i < 3; i++) note(2800 + i * 300, .06, .13, i * .1); },
    tick() { burst(4200, 2, .02, .24); burst(3200, 2, .02, .18, false, .5); },
    drip() { tone(900, 1800, .1, .3); },
    crackle() { for (let i = 0; i < 6; i++) burst(3000, 1, .03, .13, false, i * .09 + Math.random() * .05); },
    paper() { rush(1800, 4200, .22, .16); },
    thunk() { tone(140, 70, .22, .55); burst(800, .6, .08, .3, true); },
    engine() { burst(300, .6, 1.1, .38, true); tone(70, 110, .9, .3); },
    siren() { note(740, .36, .1, 0, 'triangle'); note(990, .36, .1, .36, 'triangle'); },
    chop() { for (let i = 0; i < 7; i++) burst(500, .6, .06, .3, true, i * .09); },
    step(e) { const a = e.a || 1; burst(1400, 0.5, 0.11, 0.55 * a); tone(95, 50, 0.16, 0.5 * a); },
    thud() { tone(120, 34, 0.75, 1.0); burst(900, 0.3, 0.32, 1.0, true); burst(3400, 0.5, 0.06, 0.3); },
    'silence-hit'() { /* no air, so no sound. The voice carries on, because the narrator is not in the room. */ },
    grind(e) {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf(e.d + 0.3, true); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 240; f.Q.value = 1.1;
      const g = ctx.createGain(), t = ctx.currentTime; g.gain.setValueAtTime(0, t);
      const sw = [0.1, 0.8, 0.36, 0.72, 0.42, 0.6, 0.1, 0];
      sw.forEach((v, i) => g.gain.linearRampToValueAtTime(v * 1.8, t + (i + 1) * e.d / sw.length));
      s.connect(f); f.connect(g); g.connect(sfx); s.start(t); s.stop(t + e.d + 0.2);
    },
    rewind(e) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 3;
      const t = ctx.currentTime; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(600, t + e.d);
      g.gain.setValueAtTime(0.11, t); g.gain.linearRampToValueAtTime(0.0008, t + e.d);
      o.connect(f); f.connect(g); g.connect(sfx); o.start(t); o.stop(t + e.d + 0.05);
    },
    'air-off'() { const t = ctx.currentTime; roomGain.gain.cancelScheduledValues(t); padGain.gain.cancelScheduledValues(t); roomGain.gain.setTargetAtTime(0, t, 0.12); padGain.gain.setTargetAtTime(0, t, 0.12); burst(2600, 0.7, 0.55, 0.2); },
    'air-on'() { const t = ctx.currentTime; roomGain.gain.setTargetAtTime(0.5, t, 0.5); padGain.gain.setTargetAtTime(0.62, t, 0.7); burst(1500, 0.6, 1.5, 0.45); }
  };
  return {
    init,
    get ready() { return !!ctx; },
    get now() { return ctx ? ctx.currentTime : 0; },
    resume() { return ctx && ctx.resume(); },
    suspend() { return ctx && ctx.suspend(); },
    setAmbience(air, inFilm) { if (!ctx) return; const t = ctx.currentTime; roomGain.gain.setTargetAtTime(inFilm ? air * 0.5 : 0, t, 0.3); padGain.gain.setTargetAtTime(inFilm ? air * 0.62 : 0, t, 0.5); },
    setEnabled(on) { enabled = on; if (master) master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.04); },
    fire(e) { if (!ctx || !FX[e.k]) return; level = e.a === undefined ? 1 : e.a; if (e.pan && ctx.createStereoPanner) { panner = ctx.createStereoPanner(); panner.pan.value = e.pan; panner.connect(sfx); } FX[e.k](e); panner = null; level = 1; },
    // A running engine that can rise and fall with the thing making it. Level 0 is off.
    setEngine(lev, pitch, pan) { if (!ctx) return; if (!engine) { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; o.type = 'sawtooth'; o2.type = 'triangle'; s.buffer = noiseBuf(2, true); s.loop = true; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0; o.connect(f); o2.connect(f); s.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(sfx); } else g.connect(sfx); o.start(); o2.start(); s.start(); engine = { o, o2, f, g, p }; } const t = ctx.currentTime; engine.g.gain.setTargetAtTime(lev * .16, t, .08); engine.o.frequency.setTargetAtTime(52 * pitch, t, .08); engine.o2.frequency.setTargetAtTime(104 * pitch, t, .08); engine.f.frequency.setTargetAtTime(280 + 520 * pitch, t, .1); if (engine.p && pan !== undefined) engine.p.pan.setTargetAtTime(pan, t, .08); },
    playVoice(i, offset) { if (!ctx || !buffers[i]) return; const s = ctx.createBufferSource(); s.buffer = buffers[i]; s.connect(voiceBus); s.start(0, Math.max(0, offset)); sources.push(s); s.onended = () => { sources = sources.filter(x => x !== s); }; },
    stopVoice() { sources.forEach(s => { try { s.stop(); } catch (e) {} }); sources = []; }
  };
};
