import { useState } from "react";
import { useSearchParams } from "react-router-dom";

// דף הסרה מרשימת הדיוור — מגיעים אליו מהקישור שבתחתית כל דיוור (?e=<email>&t=<token>)
export default function UnsubscribePage() {
  const [params] = useSearchParams();
  const email = params.get("e") ?? "";
  const token = params.get("t") ?? "";
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");

  const handleUnsubscribe = async () => {
    setState("busy");
    try {
      const res = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ e: email, t: token, c: params.get("c") ?? "" }),
      });
      const data = await res.json().catch(() => ({ ok: false }));
      setState(data.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  };

  const invalid = !email || !token;

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5f5f0] p-4" dir="rtl">
      <div className="w-full max-w-md bg-white rounded-2xl shadow p-8 text-center space-y-5">
        {invalid ? (
          <>
            <h1 className="text-2xl font-bold text-stone-800">קישור לא תקין</h1>
            <p className="text-stone-500 text-sm">נסו ללחוץ שוב על הקישור "להסרה" שבתחתית המייל.</p>
          </>
        ) : state === "done" ? (
          <>
            <div className="text-5xl">👋</div>
            <h1 className="text-2xl font-bold text-stone-800">הוסרת מרשימת הדיוור</h1>
            <p className="text-stone-500 text-sm">
              הכתובת <span dir="ltr" className="font-semibold">{email}</span> לא תקבל מאיתנו עוד דיוורים.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-stone-800">הסרה מרשימת הדיוור</h1>
            <p className="text-stone-600 text-sm">
              להסיר את <span dir="ltr" className="font-semibold">{email}</span> מרשימת הדיוור של הירידים?
            </p>
            <button onClick={handleUnsubscribe} disabled={state === "busy"}
              className="w-full rounded-xl bg-stone-800 text-white font-bold py-3 hover:bg-stone-700 disabled:opacity-60">
              {state === "busy" ? "מסיר..." : "כן, להסיר אותי"}
            </button>
            {state === "error" && (
              <p className="text-red-600 text-sm">משהו השתבש. נסו שוב בעוד רגע, או השיבו למייל ונסיר אתכם ידנית.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
