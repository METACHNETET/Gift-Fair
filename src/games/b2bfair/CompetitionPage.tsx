// דשבורד תחרות ציבורי ליריד B2B — /b2bfair/competition
// מציג כמה לידים כל עסק הביא דרך קישור התחרות שלו (/b2bfair?ref=comp-<id>).
// הנתונים מגיעים מ-/api/competition: מספרים בלבד, בלי שמות ומיילים של לידים.
import { useCallback, useEffect, useState } from "react";
import { BUSINESSES } from "./platformer/businesses";

type Business = { id: string; businessName: string; logoUrl?: string; color?: string };
type Row = Business & { count: number; rank: number };

const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

export default function CompetitionPage() {
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/competition");
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { counts: Record<string, number>; updatedAt: string };
      setCounts(body.counts ?? {});
      setUpdatedAt(body.updatedAt ? new Date(body.updatedAt) : null);
    } catch {
      setError(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    document.title = "תחרות היריד · יריד B2B";
    load();
  }, [load]);

  const businesses = BUSINESSES as Business[];
  const sorted = businesses
    .map((b) => ({ ...b, count: counts?.[b.id] ?? 0 }))
    .sort((a, b) => b.count - a.count || a.businessName.localeCompare(b.businessName, "he"));
  // תיקו = אותו מקום: המקום = 1 + מספר העסקים עם יותר לידים
  const rows: Row[] = sorted.map((b) => ({ ...b, rank: 1 + sorted.filter((x) => x.count > b.count).length }));
  const total = rows.reduce((s, r) => s + r.count, 0);
  const max = Math.max(1, ...rows.map((r) => r.count));

  return (
    <div dir="rtl" className="min-h-screen bg-[#0f1e3a] text-white px-4 py-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <header className="text-center space-y-2">
          <div className="text-5xl">🏆</div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-amber-400">תחרות היריד</h1>
          <p className="text-white/70 text-sm sm:text-base">כמה לידים כל עסק הביא ליריד B2B דרך קישור התחרות שלו</p>
        </header>

        <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-l from-amber-400/20 to-amber-400/5 px-5 py-4 text-center">
          <div className="text-amber-300 text-sm font-bold mb-1">🎁 הפרס</div>
          <p className="text-base sm:text-lg font-bold leading-relaxed">
            העסק שיביא הכי הרבה לידים נכנס ליריד חנוכה במתנה
            <br className="hidden sm:block" /> ואוסף גם שם לידים, במתנה!
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 bg-white/5 border border-white/10 rounded-2xl px-5 py-4">
          <div>
            <div className="text-3xl font-bold text-amber-400">{counts ? total : "—"}</div>
            <div className="text-xs text-white/60">לידים דרך קישורי התחרות</div>
          </div>
          <div className="text-left">
            <button
              onClick={load}
              disabled={loading}
              className="px-4 py-2 rounded-full bg-amber-400 text-[#0f1e3a] text-sm font-bold disabled:opacity-60"
            >
              {loading ? "מרענן..." : "רענון"}
            </button>
            {updatedAt && (
              <div className="text-[11px] text-white/50 mt-1">
                עודכן ב-{updatedAt.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })} · מתעדכן כל חצי שעה
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-500/15 border border-red-400/40 text-red-200 rounded-xl p-4 text-sm text-center">
            לא הצלחנו לטעון את התוצאות. נסו לרענן בעוד רגע.
          </div>
        )}

        {!counts && !error ? (
          <div className="text-center text-white/50 py-16">טוען תוצאות...</div>
        ) : counts ? (
          <ol className="space-y-2">
            {rows.map((r) => {
              const medal = r.count > 0 ? MEDALS[r.rank] : undefined;
              const top = r.count > 0 && r.rank <= 3;
              return (
                <li
                  key={r.id}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 border ${
                    top ? "bg-amber-400/10 border-amber-400/40" : "bg-white/5 border-white/10"
                  }`}
                >
                  <div className="w-9 text-center text-lg font-bold shrink-0 text-white/70">
                    {medal ?? (r.count > 0 ? r.rank : "·")}
                  </div>
                  <div className="w-11 h-11 rounded-lg bg-white shrink-0 overflow-hidden flex items-center justify-center">
                    {r.logoUrl ? (
                      <img src={r.logoUrl} alt="" className="max-w-full max-h-full object-contain" loading="lazy" />
                    ) : (
                      <span className="text-[#0f1e3a] font-bold">{r.businessName.slice(0, 2)}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{r.businessName}</div>
                    <div className="h-1.5 mt-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all"
                        style={{ width: `${(r.count / max) * 100}%` }}
                      />
                    </div>
                  </div>
                  <div className="w-12 text-center shrink-0">
                    <div className={`text-xl font-extrabold ${r.count > 0 ? "text-amber-400" : "text-white/40"}`}>{r.count}</div>
                    <div className="text-[10px] text-white/50">לידים</div>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : null}

        <p className="text-center text-xs text-white/40 pt-2">
          ליד נספר כשמישהי נכנסת דרך קישור התחרות של העסק ומשאירה מייל. כל מייל נספר פעם אחת לכל עסק.
        </p>
      </div>
    </div>
  );
}
