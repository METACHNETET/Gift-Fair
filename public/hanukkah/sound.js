// צלילי המשחק – הכול נוצר בקוד (Web Audio), בלי קבצי שמע.
// מוזיקת רקע: שירי חנוכה לילדים בלולאה + אפקטים: ירייה, מתנה נופלת, הצלחה, פספוס, סוף משחק.
window.Sound = (() => {
  const MUTE_KEY = 'hanukkahFairMuted';
  let ac = null, master, musicBus, sfxBus, noiseBuf;
  let muted = localStorage.getItem(MUTE_KEY) === '1';
  let musicOn = false, schedTimer = null, nextTime = 0, step = 0;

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

  // ---------- מוזיקת רקע: שירי חנוכה לילדים ----------
  // מנגינות עממיות (נחלת הכלל), בסגנון קופסת נגינה עם ליווי "אום-פה" עליז.
  // melody: [תו MIDI, פעמה, אורך בפעמות] · chords: [פעמה, תו בס, שם האקורד] (כל 2 פעמות)
  const SONGS = [
    {"title":"סביבון סוב סוב סוב","bpm":120,"start":0,"end":32,"melody":[[74,0,0.5],[74,0.5,0.5],[76,1,1],[77,2,0.5],[77,2.5,0.5],[76,3,1],[81,4,0.5],[81,4.5,0.5],[79,5,0.25],[77,5.25,0.25],[76,5.5,0.25],[74,5.75,0.25],[77,6,0.5],[77,6.5,0.5],[76,7,1],[74,8,0.5],[74,8.5,0.5],[76,9,1],[77,10,0.5],[77,10.5,0.5],[79,11,1],[81,12,0.5],[81,12.5,0.5],[81,13,0.5],[69,13.5,0.5],[74,14,0.5],[74,14.5,0.5],[74,15,1],[79,16,0.5],[79,16.5,0.5],[79,17,0.5],[82,17.5,0.5],[81,18,0.5],[81,18.5,0.5],[77,19,0.25],[76,19.25,0.25],[74,19.5,0.5],[73,20,0.5],[73,20.5,0.5],[69,21,0.5],[73,21.5,0.5],[74,22,0.75],[76,22.75,0.25],[77,23,0.25],[76,23.25,0.25],[74,23.5,0.5],[79,24,0.5],[79,24.5,0.5],[79,25,0.5],[82,25.5,0.5],[81,26,1],[77,27,0.25],[76,27.25,0.25],[74,27.5,0.5],[73,28,0.5],[73,28.5,0.5],[69,29,0.5],[73,29.5,0.5],[74,30,0.5],[74,30.5,0.5],[74,31,1]],"chords":[[0,38,"Dm"],[2,38,"Dm"],[4,38,"Dm"],[6,38,"Dm"],[8,38,"Dm"],[10,38,"Dm"],[12,38,"Dm"],[14,38,"Dm"],[16,43,"Gm"],[18,38,"Dm"],[20,45,"A"],[22,38,"Dm"],[24,43,"Gm"],[26,38,"Dm"],[28,45,"A"],[30,38,"Dm"]]},
    {"title":"חנוכה אוי חנוכה","bpm":144,"start":3.5,"end":84,"melody":[[64,3.5,0.5],[71,4,0.5],[71,4.5,0.5],[71,5,0.5],[71,5.5,0.5],[76,6,0.5],[76,6.5,0.5],[71,7,0.5],[71,7.5,0.5],[71,8,1],[69,9,0.5],[67,9.5,0.5],[69,10,1],[67,11,1],[71,12,1],[71,13,0.5],[71,13.5,0.5],[76,14,1],[71,15,0.5],[71,15.5,0.5],[71,16,1],[69,17,0.5],[67,17.5,0.5],[69,18,1],[67,19,1],[67,20,0.5],[69,20.5,0.5],[71,21,0.5],[69,21.5,0.5],[67,22,1],[67,23,0.5],[67,23.5,0.5],[69,24,1],[67,25,0.5],[66,25.5,0.5],[67,26,2],[67,28,0.5],[69,28.5,0.5],[71,29,0.5],[69,29.5,0.5],[67,30,1],[67,31,0.5],[67,31.5,0.5],[69,32,1],[67,33,0.5],[66,33.5,0.5],[64,34,1],[64,35,1],[71,36,1],[71,37,2],[64,39,1],[71,40,1],[71,41,2],[64,43,1],[71,44,1],[71,45,0.5],[71,45.5,0.5],[72,46,1],[71,47,0.5],[69,47.5,0.5],[71,48,2],[71,52,1],[71,53,0.5],[71,53.5,0.5],[72,54,1],[71,55,0.5],[69,55.5,0.5],[71,56,1],[71,57,0.5],[71,57.5,0.5],[72,58,1],[71,59,0.5],[69,59.5,0.5],[67,60,1],[67,61,0.5],[67,61.5,0.5],[69,62,1],[67,63,0.5],[69,63.5,0.5],[71,64,3],[71,68,1],[71,69,0.5],[71,69.5,0.5],[72,70,1],[71,71,0.5],[69,71.5,0.5],[71,72,1],[71,73,0.5],[71,73.5,0.5],[72,74,1],[71,75,0.5],[69,75.5,0.5],[67,76,1],[67,77,0.5],[67,77.5,0.5],[69,78,1],[67,79,0.5],[66,79.5,0.5],[64,80,3]],"chords":[[0,40,"Em"],[2,40,"Em"],[4,40,"Em"],[6,40,"Em"],[8,40,"Em"],[10,45,"Am"],[12,40,"Em"],[14,40,"Em"],[16,40,"Em"],[18,45,"Am"],[20,40,"Em"],[22,40,"Em"],[24,38,"D"],[26,40,"Em"],[28,40,"Em"],[30,40,"Em"],[32,38,"D"],[34,40,"Em"],[36,40,"Em"],[38,40,"Em"],[40,40,"Em"],[42,40,"Em"],[44,40,"Em"],[46,45,"Am"],[48,40,"Em"],[50,40,"Em"],[52,40,"Em"],[54,45,"Am"],[56,40,"Em"],[58,45,"Am"],[60,40,"Em"],[62,45,"Am"],[64,40,"Em"],[66,40,"Em"],[68,40,"Em"],[70,45,"Am"],[72,40,"Em"],[74,45,"Am"],[76,40,"Em"],[78,38,"D"],[80,40,"Em"],[82,40,"Em"]]},
    {"title":"מעוז צור","bpm":116,"start":0,"end":80,"melody":[[74,0,1],[69,1,1],[74,2,1],[79,3,1],[78,4,1],[76,5,1],[74,6,2],[81,8,1],[83,9,1],[76,10,1],[78,11,0.5],[79,11.5,0.5],[78,12,1],[76,13,1],[74,14,2],[74,16,1],[69,17,1],[49,17.5,0.5],[74,18,1],[79,19,1],[78,20,1],[76,21,1],[74,22,2],[81,24,1],[83,25,1],[76,26,1],[78,27,0.5],[79,27.5,0.5],[78,28,1],[76,29,1],[55,29.5,0.5],[74,30,2],[81,32,1.5],[81,33.5,0.5],[83,34,1],[85,35,1],[86,36,2],[81,38,2],[86,40,1],[85,41,1],[83,42,1],[81,43,1],[81,44,0.5],[79,44.5,0.5],[78,45,0.5],[79,45.5,0.5],[76,46,2],[57,47,1],[78,48,1.5],[79,49.5,0.5],[81,50,2],[57,51,1],[76,52,1.5],[55,53,0.5],[78,53.5,0.5],[79,54,1.5],[50,55,0.5],[79,55.5,0.5],[78,56,1],[73,57,1],[74,58,1],[79,59,1],[40,59.5,0.5],[78,60,1],[79,61,1],[81,62,2],[57,63,0.5],[55,63.5,0.5],[78,64,1.5],[79,65.5,0.5],[81,66,2],[57,67,1],[76,68,1.5],[55,69,0.5],[78,69.5,0.5],[79,70,1.5],[50,71,0.5],[79,71.5,0.5],[78,72,1],[73,73,1],[74,74,1],[79,75,1],[40,75.5,0.5],[78,76,1],[76,77,1],[74,78,2]],"chords":[[0,38,"D"],[2,43,"G"],[4,38,"D"],[6,38,"D"],[8,38,"D"],[10,40,"Em"],[12,38,"D"],[14,38,"D"],[16,38,"D"],[18,43,"G"],[20,38,"D"],[22,38,"D"],[24,38,"D"],[26,40,"Em"],[28,38,"D"],[30,38,"D"],[32,38,"D"],[34,43,"G"],[36,38,"D"],[38,38,"D"],[40,38,"D"],[42,43,"G"],[44,38,"D"],[46,45,"A"],[48,38,"D"],[50,38,"D"],[52,40,"Em"],[54,43,"G"],[56,42,"F#m"],[58,43,"G"],[60,38,"D"],[62,38,"D"],[64,38,"D"],[66,38,"D"],[68,40,"Em"],[70,43,"G"],[72,42,"F#m"],[74,43,"G"],[76,38,"D"],[78,38,"D"]]}
  ];
  const CHORD_TONES = {
    Dm: [0, 3, 7], Gm: [0, 3, 7], Em: [0, 3, 7], Am: [0, 3, 7], Bm: [0, 3, 7], 'F#m': [0, 3, 7],
    A: [0, 4, 7], F: [0, 4, 7], C: [0, 4, 7], Bb: [0, 4, 7], B: [0, 4, 7], G: [0, 4, 7], D: [0, 4, 7],
  };
  const BASE_SPEED = 1;
  let songIdx = 0, beat = 0, speed = BASE_SPEED;
  const TICK = 0.5; // שמינית

  function songChordAt(song, b) {
    let c = song.chords[0];
    for (const x of song.chords) { if (x[0] <= b + 1e-6) c = x; else break; }
    return c;
  }

  // קופסת נגינה: צליל פעמון רך עם הד קטן
  function musicBox(n, t, dur) {
    const f = mtof(n);
    tone(f, t, Math.max(0.35, dur), { type: 'sine', vol: 0.13, dest: musicBus });
    tone(f * 2, t, Math.max(0.2, dur * 0.6), { type: 'sine', vol: 0.035, dest: musicBus });
    tone(f * 3, t, 0.12, { type: 'triangle', vol: 0.02, dest: musicBus });
  }

  function playTick(song, b, t, spb) {
    // מנגינה
    for (const [n, s, l] of song.melody) {
      if (s >= b - 1e-6 && s < b + TICK - 1e-6) musicBox(n, t + (s - b) * spb, l * spb * 1.15);
    }
    // ליווי: בס – אקורד – בס (קווינטה) – אקורד
    const [cs, root, name] = songChordAt(song, b);
    const pos = Math.round((b - cs) / TICK) % 4;
    const bassRoot = root < 43 ? root + 12 : root;
    if (pos === 0) tone(mtof(bassRoot), t, spb * 0.9, { type: 'triangle', vol: 0.26, dest: musicBus });
    if (pos === 2) tone(mtof(bassRoot + 7 > 57 ? bassRoot - 5 : bassRoot + 7), t, spb * 0.9, { type: 'triangle', vol: 0.22, dest: musicBus });
    if (pos === 1 || pos === 3) {
      for (const iv of CHORD_TONES[name] || [0, 4, 7]) tone(mtof(root + 24 + iv), t, spb * 0.35, { type: 'triangle', vol: 0.035, dest: musicBus });
    }
    // שייקר עדין
    noise(t, 0.03, { vol: pos % 2 ? 0.035 : 0.018, freq: 8000, dest: musicBus });
  }

  function scheduler() {
    while (nextTime < ac.currentTime + 0.15) {
      const song = SONGS[songIdx];
      const spb = 60 / (song.bpm * speed);
      if (beat >= song.end - 1e-6) {
        // סוף השיר: הפסקה קטנה ועוברים לשיר הבא
        songIdx = (songIdx + 1) % SONGS.length;
        beat = Math.floor(SONGS[songIdx].start / TICK) * TICK;
        nextTime += spb * 1.5;
        continue;
      }
      playTick(song, beat, nextTime, spb);
      beat += TICK;
      nextTime += spb * TICK;
    }
  }

  function startMusic() {
    if (!init() || musicOn) return;
    musicOn = true; speed = BASE_SPEED;
    // כל משחק מתחיל בשיר אחר
    songIdx = (songIdx + (step++ > 0 ? 1 : 0)) % SONGS.length;
    beat = Math.floor(SONGS[songIdx].start / TICK) * TICK;
    nextTime = ac.currentTime + 0.1;
    schedTimer = setInterval(scheduler, 30);
  }
  function stopMusic() {
    if (!ac || !musicOn) return;
    musicOn = false; clearInterval(schedTimer);
  }
  // 0..1 – ככל שהמשחק מתקדם המוזיקה מאיצה קצת
  function setIntensity(p) { speed = BASE_SPEED + Math.max(0, Math.min(1, p)) * 0.15; }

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

  // המתנה נוחתת על הרפסודה: חבטה רכה וצלצול מטבעות
  function land() {
    if (!ready()) return;
    const t = ac.currentTime;
    tone(150, t, 0.16, { type: 'sine', vol: 0.22, slideTo: 60 });
    [0, 0.05, 0.11].forEach((d, i) => tone(mtof(95 + i * 4), t + 0.03 + d, 0.16, { type: 'sine', vol: 0.06 }));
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

  return { init, startMusic, stopMusic, setIntensity, shoot, drop, success, land, fail, end, click, setMuted, isMuted: () => muted };
})();
