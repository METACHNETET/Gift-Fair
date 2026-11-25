// מסך הטלפון של המשתתף: הצטרפות עם קוד + שם, ואז כפתורי תשובה גדולים עם מספרים.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { applyNoIndex, Game, OPTION_COLORS, rankList } from "./shared";

function lsGet(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function lsSet(key: string, val: string) {
  try { localStorage.setItem(key, val); } catch { /* ignore */ }
}
function newId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export default function ClickerPlay() {
  const params = new URLSearchParams(window.location.search);
  const [pin, setPin] = useState(params.get("pin") ?? "");
  const [name, setName] = useState(lsGet("clicker:name") ?? "");
  const [joined, setJoined] = useState<{ pin: string; pid: string; name: string } | null>(null);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [sending, setSending] = useState(false);
  const [late, setLate] = useState<Record<number, boolean>>({});

  useEffect(() => applyNoIndex("חידון"), []);

  // חזרה אוטומטית למשחק אחרי רענון
  useEffect(() => {
    const p = params.get("pin");
    if (!p) return;
    const saved = lsGet(`clicker:${p}`);
    if (saved) {
      try {
        const s = JSON.parse(saved);
        setJoined({ pin: p, pid: s.pid, name: s.name });
        setAnswers(s.answers ?? {});
      } catch { /* ignore */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!joined) return;
    return onSnapshot(
      doc(db, "clicker_games", joined.pin),
      (snap) => setGame(snap.exists() ? (snap.data() as Game) : null),
      () => setError("החיבור למשחק נכשל"),
    );
  }, [joined]);

  const persist = (j: { pin: string; pid: string; name: string }, a: Record<number, number>) =>
    lsSet(`clicker:${j.pin}`, JSON.stringify({ pid: j.pid, name: j.name, answers: a }));

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    const p = pin.trim();
    const n = name.trim().slice(0, 30);
    if (!/^\d{4,6}$/.test(p)) return setError("קוד המשחק הוא 4–6 ספרות");
    if (n.length < 2) return setError("נא לכתוב שם");
    setError(null);
    setJoining(true);
    const saved = lsGet(`clicker:${p}`);
    let j: { pin: string; pid: string; name: string };
    let a: Record<number, number> = {};
    try {
      if (saved) {
        const s = JSON.parse(saved);
        j = { pin: p, pid: s.pid, name: s.name };
        a = s.answers ?? {};
      } else {
        j = { pin: p, pid: newId(), name: n };
        await setDoc(doc(db, "clicker_games", p, "players", j.pid), { name: n, joinedAt: serverTimestamp() });
      }
      lsSet("clicker:name", n);
      persist(j, a);
      setAnswers(a);
      setJoined(j);
      const url = new URL(window.location.href);
      url.searchParams.set("pin", p);
      window.history.replaceState(null, "", url.toString());
    } catch {
      setError("לא הצלחנו להצטרף. בדקו את הקוד ונסו שוב");
    }
    setJoining(false);
  };

  const sendAnswer = async (choice: number) => {
    if (!joined || !game || game.status !== "question" || sending) return;
    const q = game.qIndex;
    if (answers[q] !== undefined) return;
    setSending(true);
    const next = { ...answers, [q]: choice };
    setAnswers(next); // תגובה מיידית
    try {
      await setDoc(doc(db, "clicker_games", joined.pin, "answers", `${q}_${joined.pid}`), {
        playerId: joined.pid,
        name: joined.name,
        qIndex: q,
        choice,
        at: serverTimestamp(),
      });
      persist(joined, next);
    } catch {
      // נדחה — הזמן נגמר או שכבר ענו
      const { [q]: _, ...rest } = next;
      setAnswers(rest);
      setLate((l) => ({ ...l, [q]: true }));
    }
    setSending(false);
  };

  const shell = (children: ReactNode) => (
    <div dir="rtl" className="min-h-[100dvh] bg-gradient-to-b from-indigo-700 to-purple-800 text-white flex flex-col" style={{ fontFamily: "Heebo, Assistant, sans-serif" }}>
      {joined && (
        <div className="flex justify-between items-center px-4 py-3 text-sm bg-black/20">
          <span className="font-bold">{joined.name}</span>
          {game && <span>ניקוד: <b>{game.scores?.[joined.pid]?.score ?? 0}</b></span>}
        </div>
      )}
      <div className="flex-1 flex flex-col items-center justify-center p-4 w-full max-w-md mx-auto">{children}</div>
    </div>
  );

  // ─── הצטרפות ───
  if (!joined) {
    return shell(
      <form onSubmit={handleJoin} className="w-full space-y-4 bg-white/10 rounded-3xl p-6 backdrop-blur">
        <h1 className="text-3xl font-black text-center" style={{ fontFamily: "Heebo" }}>הצטרפות לחידון</h1>
        <input
          inputMode="numeric" placeholder="קוד משחק" value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          className="w-full text-center text-3xl font-black tracking-widest rounded-2xl py-4 text-indigo-900 bg-white outline-none"
        />
        <input
          placeholder="השם שלך" value={name} maxLength={30}
          onChange={(e) => setName(e.target.value)}
          className="w-full text-center text-xl rounded-2xl py-4 text-indigo-900 bg-white outline-none"
        />
        {error && <p className="text-center text-rose-200 font-bold">{error}</p>}
        <button disabled={joining} className="w-full py-4 rounded-2xl bg-amber-400 text-indigo-950 text-2xl font-black active:scale-95 transition disabled:opacity-60">
          {joining ? "מצטרפים…" : "כניסה"}
        </button>
      </form>,
    );
  }

  if (error && !game) return shell(<p className="text-xl font-bold">{error}</p>);
  if (!game) return shell(<p className="text-xl animate-pulse">מתחברים…</p>);

  const myScore = game.scores?.[joined.pid];

  if (game.status === "lobby") {
    return shell(
      <div className="text-center space-y-4">
        <div className="text-6xl">✋</div>
        <h2 className="text-3xl font-black">נכנסת!</h2>
        <p className="text-lg opacity-90">שימו עין על המסך הגדול — החידון יתחיל עוד רגע</p>
      </div>,
    );
  }

  if (game.status === "ended") {
    const ranks = rankList(game.scores ?? {});
    const place = ranks.findIndex((r) => r.id === joined.pid) + 1;
    return shell(
      <div className="text-center space-y-3">
        <div className="text-7xl">{place === 1 ? "🏆" : place === 2 ? "🥈" : place === 3 ? "🥉" : "🎉"}</div>
        <h2 className="text-3xl font-black">החידון הסתיים</h2>
        {place > 0 && <p className="text-2xl">מקום <b>{place}</b> מתוך {ranks.length}</p>}
        <p className="text-xl">ניקוד סופי: <b>{myScore?.score ?? 0}</b></p>
      </div>,
    );
  }

  const q = game.qIndex;
  const mine = answers[q];
  const options = game.current?.options ?? [];

  if (game.status === "reveal") {
    const right = mine !== undefined && mine === game.correct;
    return shell(
      <div className={`w-full text-center rounded-3xl p-8 space-y-3 ${mine === undefined ? "bg-white/10" : right ? "bg-emerald-500" : "bg-rose-500"}`}>
        <div className="text-7xl">{mine === undefined ? "⏰" : right ? "✅" : "❌"}</div>
        <h2 className="text-3xl font-black">{mine === undefined ? "לא נשלחה תשובה" : right ? "נכון!" : "לא נכון"}</h2>
        {right && <p className="text-2xl">+{myScore?.last ?? 0} נקודות</p>}
        {!right && game.correct !== null && (
          <p className="text-lg">התשובה הנכונה: {game.correct + 1}</p>
        )}
      </div>,
    );
  }

  // status === "question"
  if (mine !== undefined) {
    const c = OPTION_COLORS[mine];
    return shell(
      <div className="text-center space-y-5">
        <div className={`mx-auto w-40 h-40 rounded-3xl ${c.bg} flex items-center justify-center text-8xl font-black shadow-2xl`}>{mine + 1}</div>
        <h2 className="text-2xl font-black">התשובה נקלטה</h2>
        <p className="opacity-80">מחכים לשאר המשתתפים…</p>
      </div>,
    );
  }

  if (late[q]) {
    return shell(<div className="text-center space-y-3"><div className="text-7xl">⏰</div><h2 className="text-2xl font-black">הזמן נגמר</h2></div>);
  }

  return shell(
    <div className="w-full flex-1 flex flex-col gap-3">
      <p className="text-center text-sm opacity-80">שאלה {q + 1} מתוך {game.total}</p>
      <div className={`flex-1 grid gap-3 ${options.length > 2 ? "grid-cols-2" : "grid-cols-1"}`}>
        {options.map((opt, i) => (
          <button
            key={i}
            onClick={() => sendAnswer(i)}
            disabled={sending}
            className={`${OPTION_COLORS[i].bg} rounded-3xl shadow-xl active:scale-95 transition flex flex-col items-center justify-center p-3 min-h-[28dvh]`}
          >
            <span className="text-7xl font-black leading-none">{i + 1}</span>
            <span className="mt-2 text-base font-semibold line-clamp-3">{opt}</span>
          </button>
        ))}
      </div>
    </div>,
  );
}
