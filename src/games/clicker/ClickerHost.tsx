// מסך המנחה (המסך המשותף): עריכת חידונים, פתיחת משחק, הצגת שאלות, מי ענה ומה ענה, ולוח תוצאות.
// גישה רק למנהלות (התחברות Google). כל הנתונים ב-Firestore:
//   clicker_quizzes/{id}            — החידונים עם התשובות הנכונות (מנהלות בלבד)
//   clicker_games/{pin}             — מצב המשחק החי (קריא לכולם, בלי התשובה הנכונה עד החשיפה)
//   clicker_games/{pin}/players     — מי הצטרף
//   clicker_games/{pin}/answers     — תשובה אחת לכל משתתף לכל שאלה
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  collection, deleteDoc, doc, getDoc, getDocs, getDocsFromServer, onSnapshot,
  query, serverTimestamp, setDoc, updateDoc, where,
} from "firebase/firestore";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import QRCode from "qrcode";
import { auth, db } from "../../lib/firebase";
import { useAuth } from "../../lib/AuthContext";
import {
  ADMIN_EMAILS, Answer, applyNoIndex, CLICKER_PATH, CLICKER_PHONE, Game, OPTION_COLORS,
  pointsFor, Question, Quiz, rankList, ScoreEntry,
} from "./shared";

const HOST_PIN_KEY = "clicker:host-pin";

function emptyQuestion(): Question {
  return { text: "", options: ["", "", "", ""], correct: 0, seconds: 20 };
}

export default function ClickerHost() {
  const { user, loading } = useAuth();
  const isAdmin = !!user?.email && ADMIN_EMAILS.includes(user.email);
  const [pin, setPin] = useState<string | null>(() => {
    try { return localStorage.getItem(HOST_PIN_KEY); } catch { return null; }
  });

  useEffect(() => applyNoIndex("חידון קליקרים · מנחה"), []);

  const choosePin = (p: string | null) => {
    try { p ? localStorage.setItem(HOST_PIN_KEY, p) : localStorage.removeItem(HOST_PIN_KEY); } catch { /* ignore */ }
    setPin(p);
  };

  if (loading) return <Center>טוען…</Center>;
  if (!user) {
    return (
      <Center>
        <h1 className="text-3xl font-black mb-6">חידון קליקרים</h1>
        <button
          onClick={() => signInWithPopup(auth, new GoogleAuthProvider()).catch(() => {})}
          className="px-8 py-4 rounded-2xl bg-white text-indigo-900 font-bold text-xl"
        >
          התחברות עם Google
        </button>
      </Center>
    );
  }
  if (!isAdmin) {
    return (
      <Center>
        <p className="text-xl mb-4">{user.email} אינו מורשה</p>
        <button onClick={() => signOut(auth)} className="underline">התנתקות</button>
      </Center>
    );
  }

  return pin ? <LiveGame pin={pin} onExit={() => choosePin(null)} /> : <QuizManager onStart={choosePin} />;
}

function Center({ children }: { children: ReactNode }) {
  return (
    <div dir="rtl" className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-indigo-800 to-purple-900 text-white p-6" style={{ fontFamily: "Heebo, Assistant, sans-serif" }}>
      {children}
    </div>
  );
}

// ═══════════════════════════ ניהול חידונים ═══════════════════════════

function QuizManager({ onStart }: { onStart: (pin: string) => void }) {
  const [quizzes, setQuizzes] = useState<Quiz[] | null>(null);
  const [editing, setEditing] = useState<Quiz | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const snap = await getDocs(collection(db, "clicker_quizzes"));
    setQuizzes(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Quiz, "id">) })));
  }, []);
  useEffect(() => { load().catch(() => setQuizzes([])); }, [load]);

  const startGame = async (quiz: Quiz) => {
    const valid = quiz.questions.filter((q) => q.text.trim() && q.options.filter((o) => o.trim()).length >= 2);
    if (valid.length === 0) return alert("אין בחידון שאלות תקינות");
    setBusy(true);
    try {
      let p = "";
      for (let i = 0; i < 10; i++) {
        p = String(Math.floor(1000 + Math.random() * 9000));
        if (!(await getDoc(doc(db, "clicker_games", p))).exists()) break;
      }
      await setDoc(doc(db, "clicker_games", p), {
        quizId: quiz.id,
        quizTitle: quiz.title,
        status: "lobby",
        qIndex: -1,
        total: valid.length,
        current: null,
        correct: null,
        startedAt: null,
        scores: {},
        createdAt: serverTimestamp(),
      });
      onStart(p);
    } catch (e) {
      alert("פתיחת המשחק נכשלה");
      console.error(e);
    }
    setBusy(false);
  };

  if (editing) {
    return <QuizEditor quiz={editing} onClose={() => { setEditing(null); load(); }} />;
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-100 p-6" style={{ fontFamily: "Heebo, Assistant, sans-serif" }}>
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-black text-indigo-900">החידונים שלי</h1>
          <button
            onClick={() => setEditing({ id: doc(collection(db, "clicker_quizzes")).id, title: "", questions: [emptyQuestion()] })}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold"
          >
            + חידון חדש
          </button>
        </div>
        {quizzes === null && <p>טוען…</p>}
        {quizzes?.length === 0 && <p className="text-slate-500">עדיין אין חידונים. צרי את הראשון.</p>}
        {quizzes?.map((q) => (
          <div key={q.id} className="bg-white rounded-2xl shadow p-4 flex items-center gap-3">
            <div className="flex-1">
              <div className="font-bold text-lg">{q.title || "ללא שם"}</div>
              <div className="text-sm text-slate-500">{q.questions.length} שאלות</div>
            </div>
            <button onClick={() => setEditing(q)} className="px-4 py-2 rounded-lg bg-slate-200 font-semibold">עריכה</button>
            <button disabled={busy} onClick={() => startGame(q)} className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold disabled:opacity-50">
              ▶ הפעלה
            </button>
          </div>
        ))}
        <p className="text-xs text-slate-400 pt-6">קישור למשתתפים: {window.location.origin}{CLICKER_PATH}</p>
      </div>
    </div>
  );
}

function QuizEditor({ quiz, onClose }: { quiz: Quiz; onClose: () => void }) {
  const [title, setTitle] = useState(quiz.title);
  const [questions, setQuestions] = useState<Question[]>(quiz.questions.map((q) => ({ ...q, options: [...q.options] })));
  const [saving, setSaving] = useState(false);

  const upd = (i: number, patch: Partial<Question>) =>
    setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  const move = (i: number, d: number) =>
    setQuestions((qs) => {
      const j = i + d;
      if (j < 0 || j >= qs.length) return qs;
      const c = [...qs];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  const save = async () => {
    setSaving(true);
    // ניקוי: מורידים תשובות ריקות ומעדכנים את אינדקס התשובה הנכונה בהתאם
    const clean = questions
      .map((q) => {
        const kept = q.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o);
        const correct = Math.max(0, kept.findIndex((x) => x.i === q.correct));
        return { text: q.text.trim(), options: kept.map((x) => x.o), correct, seconds: q.seconds };
      })
      .filter((q) => q.text && q.options.length >= 2);
    try {
      await setDoc(doc(db, "clicker_quizzes", quiz.id), { title: title.trim() || "חידון", questions: clean, updatedAt: serverTimestamp() });
      onClose();
    } catch (e) {
      alert("השמירה נכשלה");
      console.error(e);
    }
    setSaving(false);
  };

  const remove = async () => {
    if (!confirm("למחוק את החידון?")) return;
    await deleteDoc(doc(db, "clicker_quizzes", quiz.id)).catch(() => {});
    onClose();
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-100 p-6 pb-32" style={{ fontFamily: "Heebo, Assistant, sans-serif" }}>
      <div className="max-w-3xl mx-auto space-y-4">
        <input
          value={title} onChange={(e) => setTitle(e.target.value)} placeholder="שם החידון"
          className="w-full text-3xl font-black bg-transparent border-b-2 border-indigo-300 outline-none py-2"
        />
        {questions.map((q, i) => (
          <div key={i} className="bg-white rounded-2xl shadow p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="font-black text-indigo-700">שאלה {i + 1}</span>
              <div className="flex-1" />
              <label className="text-sm text-slate-500">זמן:</label>
              <select value={q.seconds} onChange={(e) => upd(i, { seconds: Number(e.target.value) })} className="border rounded px-2 py-1">
                {[10, 15, 20, 30, 45, 60, 90].map((s) => <option key={s} value={s}>{s} שנ׳</option>)}
              </select>
              <button onClick={() => move(i, -1)} className="px-2">▲</button>
              <button onClick={() => move(i, 1)} className="px-2">▼</button>
              <button onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))} className="px-2 text-rose-600">✕</button>
            </div>
            <textarea
              value={q.text} onChange={(e) => upd(i, { text: e.target.value })} placeholder="נוסח השאלה" rows={2}
              className="w-full border rounded-xl p-3 text-lg"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[0, 1, 2, 3].map((k) => (
                <label key={k} className={`flex items-center gap-2 rounded-xl p-2 border-2 ${q.correct === k ? "border-emerald-500 bg-emerald-50" : "border-transparent bg-slate-50"}`}>
                  <span className={`${OPTION_COLORS[k].bg} text-white w-8 h-8 rounded-lg flex items-center justify-center font-black shrink-0`}>{k + 1}</span>
                  <input
                    value={q.options[k] ?? ""}
                    onChange={(e) => { const o = [...q.options]; o[k] = e.target.value; upd(i, { options: o }); }}
                    placeholder={k < 2 ? "תשובה" : "תשובה (לא חובה)"}
                    className="flex-1 bg-transparent outline-none min-w-0"
                  />
                  <input type="radio" checked={q.correct === k} onChange={() => upd(i, { correct: k })} title="תשובה נכונה" />
                </label>
              ))}
            </div>
            <p className="text-xs text-slate-400">סמני בעיגול את התשובה הנכונה</p>
          </div>
        ))}
        <button onClick={() => setQuestions((qs) => [...qs, emptyQuestion()])} className="w-full py-3 rounded-2xl border-2 border-dashed border-indigo-300 text-indigo-700 font-bold">
          + הוספת שאלה
        </button>
      </div>
      <div className="fixed bottom-0 inset-x-0 bg-white shadow-[0_-4px_20px_rgba(0,0,0,.08)] p-4 flex gap-3 justify-center">
        <button disabled={saving} onClick={save} className="px-8 py-3 rounded-xl bg-indigo-600 text-white font-bold disabled:opacity-50">{saving ? "שומרת…" : "שמירה"}</button>
        <button onClick={onClose} className="px-6 py-3 rounded-xl bg-slate-200 font-semibold">ביטול</button>
        {quiz.questions.length > 0 && quiz.title && <button onClick={remove} className="px-6 py-3 rounded-xl text-rose-600 font-semibold">מחיקה</button>}
      </div>
    </div>
  );
}

// ═══════════════════════════ משחק חי ═══════════════════════════

function LiveGame({ pin, onExit }: { pin: string; onExit: () => void }) {
  const [game, setGame] = useState<Game | null | undefined>(undefined);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [players, setPlayers] = useState<{ id: string; name: string; phone: boolean }[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [showBoard, setShowBoard] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [qr, setQr] = useState("");
  const revealing = useRef(false);

  const joinUrl = `${window.location.origin}${CLICKER_PATH}?pin=${pin}`;

  useEffect(() => {
    QRCode.toDataURL(joinUrl, { margin: 1, width: 600 }).then(setQr).catch(() => {});
  }, [joinUrl]);

  useEffect(() => {
    const unsubs = [
      onSnapshot(doc(db, "clicker_games", pin), (s) =>
        setGame(s.exists() ? (s.data({ serverTimestamps: "estimate" }) as Game) : null)),
      onSnapshot(collection(db, "clicker_games", pin, "players"), (s) =>
        setPlayers(s.docs.map((d) => ({ id: d.id, name: (d.data().name as string) ?? "", phone: d.id.startsWith("tel") })))),
      onSnapshot(collection(db, "clicker_games", pin, "answers"), (s) =>
        setAnswers(s.docs.map((d) => d.data({ serverTimestamps: "estimate" }) as Answer))),
    ];
    return () => unsubs.forEach((u) => u());
  }, [pin]);

  // החידון המלא (עם התשובות הנכונות) נקרא פעם אחת
  useEffect(() => {
    if (!game?.quizId || quiz) return;
    getDoc(doc(db, "clicker_quizzes", game.quizId)).then((s) => {
      if (!s.exists()) return;
      const data = s.data() as Omit<Quiz, "id">;
      setQuiz({
        id: s.id,
        ...data,
        questions: data.questions.filter((q) => q.text.trim() && q.options.filter((o) => o.trim()).length >= 2),
      });
    });
  }, [game?.quizId, quiz]);

  useEffect(() => {
    if (game?.status !== "question") return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [game?.status]);

  const qIndex = game?.qIndex ?? -1;
  const curAnswers = useMemo(() => answers.filter((a) => a.qIndex === qIndex), [answers, qIndex]);
  const question = quiz?.questions[qIndex];

  const startQuestion = async (i: number) => {
    const q = quiz?.questions[i];
    if (!q) return;
    setShowBoard(false);
    await updateDoc(doc(db, "clicker_games", pin), {
      status: "question",
      qIndex: i,
      current: { text: q.text, options: q.options, seconds: q.seconds },
      correct: null,
      startedAt: serverTimestamp(),
    });
  };

  const reveal = useCallback(async () => {
    if (!game || game.status !== "question" || !question || revealing.current) return;
    revealing.current = true;
    try {
      // קריאה אחרונה מהשרת כדי לא לפספס תשובה שהגיעה ברגע האחרון
      let list = curAnswers;
      try {
        const s = await getDocsFromServer(query(collection(db, "clicker_games", pin, "answers"), where("qIndex", "==", qIndex)));
        list = s.docs.map((d) => d.data() as Answer);
      } catch { /* נשתמש במה שכבר יש */ }
      const start = game.startedAt?.toMillis() ?? Date.now();
      const scores: Record<string, ScoreEntry> = {};
      for (const p of players) {
        const prev = game.scores?.[p.id];
        scores[p.id] = { name: p.name, score: prev?.score ?? 0, last: 0 };
      }
      for (const a of list) {
        const entry = scores[a.playerId] ?? { name: a.name, score: game.scores?.[a.playerId]?.score ?? 0, last: 0 };
        const pts = pointsFor(a.choice === question.correct, (a.at?.toMillis() ?? start) - start, question.seconds);
        scores[a.playerId] = { ...entry, score: entry.score + pts, last: pts };
      }
      await updateDoc(doc(db, "clicker_games", pin), { status: "reveal", correct: question.correct, scores });
    } finally {
      revealing.current = false;
    }
  }, [game, question, curAnswers, players, pin, qIndex]);

  const timeLeft = game?.status === "question" && game.startedAt && question
    ? Math.max(0, question.seconds - (now - game.startedAt.toMillis()) / 1000)
    : 0;

  // חשיפה אוטומטית כשהזמן נגמר או כשכולם ענו
  useEffect(() => {
    if (game?.status !== "question" || !game.startedAt || !question) return;
    const allIn = players.length > 0 && curAnswers.length >= players.length;
    if (allIn || timeLeft <= 0) reveal();
  }, [timeLeft, curAnswers.length, players.length, game?.status, game?.startedAt, question, reveal]);

  const playerName = (id: string, fallback: string) => players.find((p) => p.id === id)?.name ?? fallback;

  // שינוי שם (בעיקר למשתתפים טלפוניים); לטלפון — השם נשמר גם למשחקים הבאים
  const renamePlayer = async (id: string, current: string) => {
    const name = prompt("שם המשתתף:", current)?.trim().slice(0, 30);
    if (!name || name === current) return;
    await updateDoc(doc(db, "clicker_games", pin, "players", id), { name });
    if (id.startsWith("tel")) await setDoc(doc(db, "clicker_phone_names", id.slice(3)), { name });
  };

  const endGame = () => updateDoc(doc(db, "clicker_games", pin), { status: "ended" });

  const exit = async () => {
    if (!confirm("לסגור את המשחק?")) return;
    onExit();
  };

  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  if (game === undefined) return <Center>טוען…</Center>;
  if (game === null) {
    return <Center><p className="text-xl mb-4">המשחק לא נמצא</p><button className="underline" onClick={onExit}>חזרה</button></Center>;
  }

  const answeredIds = new Set(curAnswers.map((a) => a.playerId));
  const isLast = quiz ? qIndex >= quiz.questions.length - 1 : false;

  return (
    <div dir="rtl" className="min-h-screen bg-gradient-to-br from-indigo-800 via-purple-800 to-fuchsia-800 text-white flex flex-col" style={{ fontFamily: "Heebo, Assistant, sans-serif" }}>
      {/* סרגל עליון */}
      <div className="flex items-center gap-4 px-6 py-3 bg-black/20 text-lg">
        <span className="font-black">{game.quizTitle}</span>
        <span className="opacity-80">קוד: <b className="tracking-widest">{pin}</b></span>
        <span className="opacity-80">👥 {players.length}</span>
        {game.status !== "lobby" && game.status !== "ended" && <span className="opacity-80">שאלה {qIndex + 1}/{game.total}</span>}
        <div className="flex-1" />
        <button onClick={fullscreen} className="px-3 py-1 rounded-lg bg-white/15 text-sm">מסך מלא</button>
        <button onClick={exit} className="px-3 py-1 rounded-lg bg-white/15 text-sm">יציאה</button>
      </div>

      <div className="flex-1 flex flex-col p-6 gap-6">
        {/* ─── המתנה להצטרפות ─── */}
        {game.status === "lobby" && (
          <div className="flex-1 grid lg:grid-cols-[auto_1fr] gap-8 items-center">
            <div className="bg-white rounded-3xl p-5 text-indigo-900 text-center space-y-3 mx-auto">
              {qr && <img src={qr} alt="" className="w-72 h-72 xl:w-96 xl:h-96" />}
              <div className="text-lg">או היכנסו ל־<b dir="ltr">{window.location.host}{CLICKER_PATH}</b></div>
              <div className="text-2xl">קוד המשחק</div>
              <div className="text-7xl font-black tracking-[0.2em]">{pin}</div>
              {CLICKER_PHONE && (
                <div className="text-xl border-t pt-3">📞 מטלפון כשר: חייגו <b dir="ltr">{CLICKER_PHONE}</b> והקישו את הקוד</div>
              )}
            </div>
            <div className="space-y-5">
              <h2 className="text-5xl font-black">סרקו והצטרפו!</h2>
              <div className="text-2xl opacity-90">{players.length} משתתפים הצטרפו</div>
              <div className="flex flex-wrap gap-3 max-h-[45vh] overflow-auto">
                {players.map((p) => (
                  <button key={p.id} onClick={() => renamePlayer(p.id, p.name)} title="לחיצה לשינוי שם" className="px-4 py-2 rounded-full bg-white/20 hover:bg-white/30 text-xl font-bold">
                    {p.phone ? "📞 " : ""}{p.name}
                  </button>
                ))}
              </div>
              <button
                disabled={!quiz}
                onClick={() => startQuestion(0)}
                className="px-10 py-5 rounded-2xl bg-amber-400 text-indigo-950 text-3xl font-black shadow-xl disabled:opacity-50"
              >
                התחלת החידון ▶
              </button>
            </div>
          </div>
        )}

        {/* ─── שאלה / חשיפה ─── */}
        {(game.status === "question" || game.status === "reveal") && question && !showBoard && (
          <>
            <div className="flex items-start gap-6">
              <h2 className="flex-1 text-4xl xl:text-6xl font-black leading-tight bg-white text-indigo-950 rounded-3xl p-6 shadow-2xl">{question.text}</h2>
              {game.status === "question" && (
                <div className="shrink-0 w-32 h-32 rounded-full bg-white/15 flex items-center justify-center text-6xl font-black border-4 border-white/40">
                  {Math.ceil(timeLeft)}
                </div>
              )}
            </div>

            <div className={`grid gap-4 ${question.options.length > 2 ? "grid-cols-2" : "grid-cols-1"} flex-1`}>
              {question.options.map((opt, i) => {
                const who = curAnswers.filter((a) => a.choice === i);
                const isRight = game.status === "reveal" && i === question.correct;
                const dim = game.status === "reveal" && !isRight;
                const pct = curAnswers.length ? (who.length / curAnswers.length) * 100 : 0;
                return (
                  <div
                    key={i}
                    className={`${OPTION_COLORS[i].bg} rounded-3xl p-5 shadow-xl flex flex-col transition-all ${dim ? "opacity-40" : ""} ${isRight ? "ring-8 ring-white scale-[1.02]" : ""}`}
                  >
                    <div className="flex items-center gap-4">
                      <span className="w-20 h-20 shrink-0 rounded-2xl bg-white/25 flex items-center justify-center text-6xl font-black">{i + 1}</span>
                      <span className="text-3xl xl:text-4xl font-bold flex-1">{opt}</span>
                      {isRight && <span className="text-5xl">✔</span>}
                      {game.status === "reveal" && <span className="text-4xl font-black">{who.length}</span>}
                    </div>
                    {game.status === "reveal" && (
                      <>
                        <div className="mt-3 h-3 rounded-full bg-black/20 overflow-hidden">
                          <div className="h-full bg-white/80 transition-all duration-700" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {who.map((a) => <span key={a.playerId} className="px-3 py-1 rounded-full bg-black/20 text-lg">{playerName(a.playerId, a.name)}</span>)}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {/* מי ענה (בזמן השאלה — בלי לחשוף את הבחירה) */}
            {game.status === "question" && (
              <div className="space-y-2">
                <div className="text-2xl font-bold">ענו {curAnswers.length} מתוך {players.length}</div>
                <div className="flex flex-wrap gap-2">
                  {players.map((p) => (
                    <span key={p.id} className={`px-3 py-1 rounded-full text-lg font-bold transition ${answeredIds.has(p.id) ? "bg-emerald-400 text-emerald-950" : "bg-white/10 text-white/50"}`}>
                      {answeredIds.has(p.id) ? "✓ " : ""}{p.phone ? "📞 " : ""}{p.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-3 justify-end">
              {game.status === "question" && (
                <button onClick={reveal} className="px-6 py-3 rounded-xl bg-white/20 text-xl font-bold">חשיפת התשובה</button>
              )}
              {game.status === "reveal" && (
                <>
                  <button onClick={() => setShowBoard(true)} className="px-6 py-3 rounded-xl bg-white/20 text-xl font-bold">🏆 לוח תוצאות</button>
                  {isLast
                    ? <button onClick={endGame} className="px-8 py-3 rounded-xl bg-amber-400 text-indigo-950 text-xl font-black">סיום החידון</button>
                    : <button onClick={() => startQuestion(qIndex + 1)} className="px-8 py-3 rounded-xl bg-amber-400 text-indigo-950 text-xl font-black">השאלה הבאה ◀</button>}
                </>
              )}
            </div>
          </>
        )}

        {/* ─── לוח תוצאות ביניים ─── */}
        {game.status === "reveal" && showBoard && (
          <div className="flex-1 flex flex-col items-center gap-6">
            <h2 className="text-5xl font-black">לוח תוצאות</h2>
            <Leaderboard scores={game.scores} limit={10} />
            <div className="flex gap-3">
              <button onClick={() => setShowBoard(false)} className="px-6 py-3 rounded-xl bg-white/20 text-xl font-bold">חזרה לשאלה</button>
              {isLast
                ? <button onClick={endGame} className="px-8 py-3 rounded-xl bg-amber-400 text-indigo-950 text-xl font-black">סיום החידון</button>
                : <button onClick={() => startQuestion(qIndex + 1)} className="px-8 py-3 rounded-xl bg-amber-400 text-indigo-950 text-xl font-black">השאלה הבאה ◀</button>}
            </div>
          </div>
        )}

        {/* ─── סיום ─── */}
        {game.status === "ended" && (
          <div className="flex-1 flex flex-col items-center gap-8">
            <h2 className="text-6xl font-black">🏆 המנצחים 🏆</h2>
            <Podium scores={game.scores} />
            <Leaderboard scores={game.scores} limit={10} skip={3} />
            <button onClick={onExit} className="px-8 py-3 rounded-xl bg-white/20 text-xl font-bold">חזרה לחידונים</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Leaderboard({ scores, limit, skip = 0 }: { scores: Record<string, ScoreEntry>; limit: number; skip?: number }) {
  const rows = rankList(scores ?? {}).slice(skip, limit);
  if (rows.length === 0) return null;
  return (
    <div className="w-full max-w-3xl space-y-2">
      {rows.map((r, i) => (
        <div key={r.id} className="flex items-center gap-4 bg-white/15 rounded-2xl px-5 py-3 text-2xl">
          <span className="w-10 font-black opacity-70">{i + 1 + skip}</span>
          <span className="flex-1 font-bold">{r.name}</span>
          {r.last > 0 && <span className="text-lg text-emerald-300">+{r.last}</span>}
          <span className="font-black">{r.score}</span>
        </div>
      ))}
    </div>
  );
}

function Podium({ scores }: { scores: Record<string, ScoreEntry> }) {
  const top = rankList(scores ?? {}).slice(0, 3);
  const order = [1, 0, 2]; // שני, ראשון, שלישי
  const heights = ["h-56", "h-40", "h-28"];
  const medals = ["🥇", "🥈", "🥉"];
  return (
    <div className="flex items-end gap-4" dir="ltr">
      {order.map((idx) => {
        const r = top[idx];
        if (!r) return <div key={idx} className="w-48" />;
        return (
          <div key={idx} className="w-48 flex flex-col items-center gap-2">
            <div className="text-6xl">{medals[idx]}</div>
            <div className="text-2xl font-black text-center">{r.name}</div>
            <div className="text-xl">{r.score}</div>
            <div className={`w-full ${heights[idx]} rounded-t-2xl bg-white/25 flex items-start justify-center pt-3 text-5xl font-black`}>{idx + 1}</div>
          </div>
        );
      })}
    </div>
  );
}
