// צלילי המשחק – הכול נוצר בקוד (Web Audio), בלי קבצי שמע.
// מוזיקת רקע מקורית בלולאה + אפקטים: ירייה, מתנה נופלת, הצלחה, פספוס, סוף משחק.
window.Sound = (() => {
  const MUTE_KEY = 'hanukkahFairMuted';
  let ac = null, master, musicBus, sfxBus, noiseBuf;
  let muted = localStorage.getItem(MUTE_KEY) === '1';
  let musicOn = false, schedTimer = null, nextTime = 0, step = 0, bpm = 126;

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      comp.connect(ac.destination);
      master = ac.createGain(); master.gain.value = muted ? 0 : 1; master.connect(comp);
      musicBus = ac.createGain(); musicBus.gain.value = 0.5; musicBus.connect(master);
      sfxBus = ac.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) ac.suspend(); else if (!muted) ac.resume();
      });
    }
    if (ac.state === 'suspended' && !document.hidden) ac.resume();
    return true;
  }

  // צליל בודד עם מעטפת עוצמה
  function tone(freq, t, dur, o = {}) {
    const { type = 'triangle', vol = 0.2, attack = 0.005, slideTo, dest = sfxBus, vibrato } = o;
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    if (vibrato) {
      const lfo = ac.createOscillator(), lg = ac.createGain();
      lfo.frequency.value = vibrato; lg.gain.value = freq * 0.03;
      lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(dest);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  // רעש מסונן (מצלתיים, משב רוח, התזת מים)
  function noise(t, dur, o = {}) {
    const { vol = 0.1, type = 'highpass', freq = 6000, freqTo, q = 1, dest = sfxBus } = o;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t); src.stop(t + dur + 0.05);
  }

  // ---------- מוזיקת רקע ----------
  // מנגינה מקורית ברה מז'ור, 8 תיבות של שמיניות (0 = הפסקה)
  const MELODY = [
    69, 74, 74, 76, 78, 76, 74, 69,
    71, 74, 79, 78, 76, 74, 71, 0,
    73, 76, 76, 78, 79, 78, 76, 73,
    74, 0, 78, 0, 74, 0, 0, 0,
    71, 74, 78, 74, 71, 74, 78, 79,
    79, 78, 76, 74, 71, 74, 79, 0,
    76, 78, 79, 81, 79, 78, 76, 73,
    74, 78, 81, 78, 74, 0, 0, 0,
  ];
  // אקורד ובס לכל תיבה: D G A D Bm G A D
  const CHORDS = [[62, 66, 69], [62, 67, 71], [61, 64, 69], [62, 66, 69], [62, 66, 71], [62, 67, 71], [61, 64, 69], [62, 66, 69]];
  const BASS = [50, 43, 45, 50, 47, 43, 45, 50];

  function playStep(s, t) {
    const e = 60 / bpm / 2; // אורך שמינית
    const bar = Math.floor(s / 8) % 8, inBar = s % 8;
    const n = MELODY[s % MELODY.length];
    if (n) {
      tone(mtof(n), t, e * 1.6, { type: 'square', vol: 0.045, dest: musicBus });
      tone(mtof(n + 12), t, e * 0.9, { type: 'triangle', vol: 0.03, dest: musicBus });
    }
    // בס "אום" על 1 ו-3
    if (inBar === 0) tone(mtof(BASS[bar]), t, e * 1.8, { type: 'triangle', vol: 0.32, dest: musicBus });
    if (inBar === 4) tone(mtof(BASS[bar] + 7), t, e * 1.8, { type: 'triangle', vol: 0.28, dest: musicBus });
    // אקורד "פה" על הפעמות החלשות
    if (inBar === 2 || inBar === 6) for (const c of CHORDS[bar]) tone(mtof(c), t, e * 0.8, { type: 'triangle', vol: 0.05, dest: musicBus });
    // מצלתיים / שייקר
    noise(t, 0.035, { vol: inBar % 2 ? 0.05 : 0.025, freq: 7500, dest: musicBus });
    if (inBar === 2 || inBar === 6) noise(t, 0.09, { vol: 0.06, type: 'bandpass', freq: 2200, q: 0.8, dest: musicBus });
  }

  function scheduler() {
    while (nextTime < ac.currentTime + 0.15) {
      playStep(step, nextTime);
      nextTime += 60 / bpm / 2;
      step = (step + 1) % MELODY.length;
    }
  }

  function startMusic() {
    if (!init() || musicOn) return;
    musicOn = true; step = 0; bpm = 126;
    nextTime = ac.currentTime + 0.1;
    musicBus.gain.cancelScheduledValues(ac.currentTime);
    musicBus.gain.setValueAtTime(0.5, ac.currentTime);
    schedTimer = setInterval(scheduler, 30);
  }
  function stopMusic() {
    if (!ac || !musicOn) return;
    musicOn = false; clearInterval(schedTimer);
  }
  // 0..1 – ככל שהמשחק מתקדם המוזיקה מאיצה קצת
  function setIntensity(p) { bpm = 126 + Math.round(Math.max(0, Math.min(1, p)) * 22); }

  // ---------- אפקטים ----------
  const ready = () => ac && !muted;

  function shoot() {
    if (!ready()) return;
    const t = ac.currentTime, f = 820 + Math.random() * 120;
    tone(f, t, 0.07, { type: 'sine', vol: 0.05, slideTo: f * 0.55 });
  }

  function drop() {
    if (!ready()) return;
    const t = ac.currentTime;
    noise(t, 0.45, { vol: 0.09, type: 'bandpass', freq: 500, freqTo: 1800, q: 1.5 });
    tone(mtof(86), t + 0.05, 0.3, { type: 'sine', vol: 0.06 });
    tone(mtof(90), t + 0.13, 0.35, { type: 'sine', vol: 0.06 });
  }

  function success(combo = 1) {
    if (!ready()) return;
    const t = ac.currentTime, up = Math.min(combo - 1, 6) * 2;
    [74, 78, 81, 86].forEach((n, i) => {
      tone(mtof(n + up), t + i * 0.055, 0.22, { type: 'square', vol: 0.07 });
      tone(mtof(n + up + 12), t + i * 0.055, 0.18, { type: 'sine', vol: 0.05 });
    });
    tone(mtof(93 + up), t + 0.24, 0.6, { type: 'sine', vol: 0.08 }); // פעמון
    noise(t + 0.2, 0.35, { vol: 0.05, freq: 9000 });                // נצנוץ
  }

  function fail() {
    if (!ready()) return;
    const t = ac.currentTime;
    noise(t, 0.55, { vol: 0.16, type: 'lowpass', freq: 1400, freqTo: 250, q: 0.7 }); // שפלאש
    [67, 66, 65].forEach((n, i) => tone(mtof(n - 12), t + 0.1 + i * 0.2, 0.22, { type: 'sawtooth', vol: 0.06 }));
    tone(mtof(64 - 12), t + 0.7, 0.6, { type: 'sawtooth', vol: 0.06, vibrato: 7 });
  }

  function end(won) {
    if (!ready()) return;
    const t = ac.currentTime + 0.1;
    if (won) {
      [[74, 0], [74, 0.12], [74, 0.24], [78, 0.36], [81, 0.6]].forEach(([n, d]) => {
        tone(mtof(n), t + d, 0.25, { type: 'square', vol: 0.08 });
      });
      [74, 78, 81, 86].forEach(n => tone(mtof(n), t + 0.84, 1.1, { type: 'triangle', vol: 0.09 }));
      tone(mtof(50), t + 0.84, 1.1, { type: 'triangle', vol: 0.25 });
      noise(t + 0.84, 0.8, { vol: 0.07, freq: 8000 });
    } else {
      [71, 70, 69, 68].forEach((n, i) => tone(mtof(n - 12), t + i * 0.32, i === 3 ? 0.9 : 0.3, { type: 'sawtooth', vol: 0.06, vibrato: i === 3 ? 6 : 0 }));
    }
  }

  function click() {
    if (!ready()) return;
    tone(mtof(86), ac.currentTime, 0.08, { type: 'sine', vol: 0.08 });
  }

  function setMuted(m) {
    muted = m;
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
    if (ac) {
      master.gain.setTargetAtTime(m ? 0 : 1, ac.currentTime, 0.05);
      if (!m && ac.state === 'suspended') ac.resume();
    }
  }

  return { init, startMusic, stopMusic, setIntensity, shoot, drop, success, fail, end, click, setMuted, isMuted: () => muted };
})();
