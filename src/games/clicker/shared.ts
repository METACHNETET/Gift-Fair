// משחק קליקרים — חידון קבוצתי: מסך משותף (מנחה) + טלפונים (משתתפים).
// הנתיב נסתר בכוונה: אין אליו קישור מהאתר. להחלפת הקישור — לשנות כאן בלבד.
export const CLICKER_PATH = "/quiz-k7m2x9";

// מספר הטלפון של שלוחת ימות המשיח (לטלפונים כשרים). ריק = לא מוצג במסך.
export const CLICKER_PHONE = "";

export const ADMIN_EMAILS = ["d0527181611@gmail.com", "dvoraz@schoolframe.net"];

export type Question = {
  text: string;
  options: string[]; // 2–4 תשובות
  correct: number; // אינדקס התשובה הנכונה
  seconds: number; // זמן לשאלה
};

export type Quiz = {
  id: string;
  title: string;
  questions: Question[];
  updatedAt?: unknown;
};

export type GameStatus = "lobby" | "question" | "reveal" | "ended";

export type ScoreEntry = { name: string; score: number; last: number };

// clicker_games/{pin} — קריא לכולם, לכן בלי התשובה הנכונה עד החשיפה
export type Game = {
  quizId: string;
  quizTitle: string;
  status: GameStatus;
  qIndex: number;
  total: number;
  current: { text: string; options: string[]; seconds: number } | null;
  correct: number | null;
  startedAt: { toMillis(): number } | null;
  scores: Record<string, ScoreEntry>;
};

export type Answer = {
  playerId: string;
  name: string;
  qIndex: number;
  choice: number;
  at: { toMillis(): number } | null;
};

export const OPTION_COLORS = [
  { bg: "bg-rose-500", ring: "ring-rose-300", hex: "#f43f5e" },
  { bg: "bg-sky-500", ring: "ring-sky-300", hex: "#0ea5e9" },
  { bg: "bg-amber-500", ring: "ring-amber-300", hex: "#f59e0b" },
  { bg: "bg-emerald-500", ring: "ring-emerald-300", hex: "#10b981" },
];

// ניקוד: תשובה נכונה = 500 + עד 500 לפי מהירות
export function pointsFor(correct: boolean, elapsedMs: number, seconds: number) {
  if (!correct) return 0;
  const frac = Math.min(1, Math.max(0, elapsedMs / (seconds * 1000)));
  return Math.round(500 + 500 * (1 - frac));
}

export function rankList(scores: Record<string, ScoreEntry>) {
  return Object.entries(scores)
    .map(([id, s]) => ({ id, ...s }))
    .sort((a, b) => b.score - a.score);
}

export function applyNoIndex(title: string) {
  if (typeof document === "undefined") return;
  document.title = title;
  if (!document.querySelector('meta[name="robots"]')) {
    const m = document.createElement("meta");
    m.name = "robots";
    m.content = "noindex, nofollow";
    document.head.appendChild(m);
  }
}
