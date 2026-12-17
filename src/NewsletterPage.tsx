import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "./lib/AuthContext";
import { auth } from "./lib/firebase";
import { Button } from "@/components/ui/button";
import { ArrowRight, Send, FlaskConical, Users, RefreshCw, Upload, Trash2, UserMinus } from "lucide-react";
import { parseContacts } from "./lib/parseContacts";

// ─── מערכת דיוור ──────────────────────────────────────────────────────────────
// מדביקים קוד HTML של המייל, שולחים בדיקה לעצמך, ואז שולחים לכל המנויים של הירידים שנבחרו.
// השרת (functions → newsletter) מוסיף לכל נמען קישור הסרה אישי ומדלג על מי שביקש הסרה.

const ADMIN_EMAILS = ["d0527181611@gmail.com", "dvoraz@schoolframe.net"];
const DRAFT_KEY = "newsletter-draft";

const FAIRS = [
  { id: "main_fair", label: "🎁 יריד המתנות" },
  { id: "summerfair", label: "🏖️ יריד החופש" },
  { id: "b2bfair", label: "🤖 יריד B2B" },
  { id: "hanukkah", label: "🕎 יריד חנוכה" },
] as const;
// שמות שולח מוכנים לבחירה מהירה (אפשר גם לכתוב כל שם אחר)
const FROM_NAMES = ["דבורי זילברשטיין", "יריד המתנות", "יריד החופש", "יריד חנוכה"];
const DEFAULT_FROM = "Gift Fair"; // השם שב-MAIL_FROM בשרת, כשלא נבחר שם
const FAIR_LABEL: Record<string, string> = Object.fromEntries(FAIRS.map(f => [f.id, f.label]));

interface Campaign {
  id: string;
  subject: string;
  fromName?: string;
  total: number;
  sentCount: number;
  status: string;
  fairs?: string[];
  listNames?: string[];
  stats?: Partial<Record<"delivered" | "opened" | "clicked" | "bounced" | "complained" | "unsubscribed", number>>;
  createdAt: number | null;
}

interface RecipientStat {
  email: string;
  delivered: number | null;
  opened: number | null;
  clicked: number | null;
  bounced: number | null;
  complained: number | null;
  unsubscribed: number | null;
  openCount: number;
  clickCount: number;
}

const pct = (n: number, of: number) => (of > 0 ? `${Math.round((n / of) * 100)}%` : "—");

type Prepared = { campaignId: string; total: number; unsubscribedCount: number };
type MailingList = { id: string; name: string; count: number; createdAt: number | null };

const NEW_LIST = "__new__";
const UPLOAD_CHUNK = 1000; // כמה כתובות נשלחות לשרת בכל קריאה

async function callNewsletter(payload: Record<string, unknown>) {
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch("/api/newsletter", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ ...payload, origin: window.location.origin }),
  });
  const data = await res.json().catch(() => ({ ok: false, error: `שגיאת שרת (${res.status})` }));
  if (!data.ok) throw new Error(data.error || `שגיאה (${res.status})`);
  return data;
}

function loadDraft(): { subject: string; fromName: string; html: string; fairs: string[]; lists: string[] } {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
    if (d) return { subject: d.subject ?? "", fromName: d.fromName ?? "", html: d.html ?? "", fairs: d.fairs ?? ["main_fair"], lists: d.lists ?? [] };
  } catch { /* אין גישה ל-localStorage */ }
  return { subject: "", fromName: "", html: "", fairs: ["main_fair"], lists: [] };
}

export default function NewsletterPage() {
  const { user, loading } = useAuth();
  const isAdmin = !!user?.email && ADMIN_EMAILS.includes(user.email.toLowerCase());

  const [subject, setSubject] = useState(() => loadDraft().subject);
  const [fromName, setFromName] = useState(() => loadDraft().fromName);
  const [html, setHtml] = useState(() => loadDraft().html);
  const [fairs, setFairs] = useState<string[]>(() => loadDraft().fairs);
  const [selLists, setSelLists] = useState<string[]>(() => loadDraft().lists);
  const [lists, setLists] = useState<MailingList[]>([]);
  const [uploadTarget, setUploadTarget] = useState<string>(NEW_LIST);
  const [newListName, setNewListName] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [uploadMsg, setUploadMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [testTo, setTestTo] = useState("");
  const [busy, setBusy] = useState<null | "test" | "prepare" | "send">(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [progress, setProgress] = useState<{ sent: number; total: number } | null>(null);
  const [history, setHistory] = useState<Campaign[]>([]);
  const [details, setDetails] = useState<{ id: string; loading: boolean; rows: RecipientStat[] } | null>(null);
  const [detailsFilter, setDetailsFilter] = useState<"all" | "opened" | "clicked" | "notOpened" | "unsubscribed" | "bounced">("all");

  // ── הסרות ידניות ──
  const [unsubInput, setUnsubInput] = useState("");
  const [unsubBusy, setUnsubBusy] = useState(false);
  const [unsubMsg, setUnsubMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [unsubRows, setUnsubRows] = useState<{ email: string; reason: string; at: number | null }[] | null>(null);
  const [unsubSearch, setUnsubSearch] = useState("");

  const loadUnsubscribes = async () => {
    try {
      const data = await callNewsletter({ action: "unsubscribes" });
      setUnsubRows(data.unsubscribes);
    } catch (e) {
      setUnsubMsg({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    }
  };

  const handleMarkUnsubscribed = async () => {
    const emails = [...new Set(unsubInput.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean))];
    if (emails.length === 0) { setUnsubMsg({ kind: "error", text: "יש להזין לפחות כתובת אחת" }); return; }
    if (!window.confirm(`לסמן ${emails.length} כתובות כ"הוסרו"?\nהן לא יקבלו יותר דיוור משום יריד או רשימה.`)) return;
    setUnsubBusy(true); setUnsubMsg(null);
    try {
      let marked = 0, invalid = 0;
      for (let i = 0; i < emails.length; i += UPLOAD_CHUNK) {
        const data = await callNewsletter({ action: "markUnsubscribed", emails: emails.slice(i, i + UPLOAD_CHUNK) });
        marked += data.marked; invalid += data.invalid;
      }
      setUnsubMsg({ kind: "ok", text: `${marked} כתובות סומנו כ"הוסרו"` + (invalid ? `, ${invalid} דולגו כי אינן כתובת תקינה` : "") });
      setUnsubInput("");
      setPrepared(null);
      if (unsubRows) await loadUnsubscribes();
    } catch (e) {
      setUnsubMsg({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    }
    setUnsubBusy(false);
  };

  const handleResubscribe = async (email: string) => {
    if (!window.confirm(`להחזיר את ${email} לרשימת הדיוור?\nכדאי רק אם סומנה בטעות — מי שביקש הסרה אסור לשלוח לו.`)) return;
    try {
      await callNewsletter({ action: "resubscribe", email });
      setUnsubRows(prev => prev?.filter(r => r.email !== email) ?? null);
      setPrepared(null);
    } catch (e) {
      setUnsubMsg({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    }
  };

  const toggleDetails = async (id: string) => {
    if (details?.id === id) { setDetails(null); return; }
    setDetails({ id, loading: true, rows: [] });
    setDetailsFilter("all");
    try {
      const data = await callNewsletter({ action: "details", campaignId: id });
      setDetails({ id, loading: false, rows: data.recipients });
    } catch (e) {
      setDetails(null);
      setMessage({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    }
  };

  useEffect(() => { if (user?.email && !testTo) setTestTo(user.email); }, [user, testTo]);

  // שמירת טיוטה מקומית — שלא ילך לאיבוד ברענון
  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ subject, fromName, html, fairs, lists: selLists })); } catch { /* ignore */ }
  }, [subject, fromName, html, fairs, selLists]);

  // כל שינוי בתוכן מבטל את ספירת הנמענים שהוכנה — כדי לא לשלוח גרסה ישנה
  useEffect(() => { setPrepared(null); }, [subject, fromName, html, fairs, selLists]);

  const loadLists = useCallback(async () => {
    try {
      const data = await callNewsletter({ action: "lists" });
      const loaded: MailingList[] = data.lists;
      setLists(loaded);
      // רשימה שנמחקה לא נשארת מסומנת
      setSelLists(prev => prev.filter(id => loaded.some(l => l.id === id)));
    } catch (e) {
      console.error("lists failed", e);
    }
  }, []);

  useEffect(() => { if (isAdmin) loadLists(); }, [isAdmin, loadLists]);

  const toggleList = (id: string) =>
    setSelLists(prev => prev.includes(id) ? prev.filter(l => l !== id) : [...prev, id]);

  const handleUpload = async () => {
    setUploadMsg(null);
    if (!uploadFile) { setUploadMsg({ kind: "error", text: "יש לבחור קובץ" }); return; }
    if (/\.xlsx?$/i.test(uploadFile.name)) {
      setUploadMsg({ kind: "error", text: "קובצי Excel צריך קודם לשמור כ-CSV: ב-Excel ← שמירה בשם ← CSV UTF-8" });
      return;
    }
    const isNew = uploadTarget === NEW_LIST;
    if (isNew && !newListName.trim()) { setUploadMsg({ kind: "error", text: "יש לתת שם לרשימה החדשה" }); return; }

    setUploadBusy(true);
    try {
      const { contacts, unsubscribed, totalRows, invalidRows, duplicates } = parseContacts(await uploadFile.text());
      if (contacts.length === 0 && unsubscribed.length === 0) throw new Error("לא נמצאו כתובות מייל בקובץ");

      let listId = isNew ? "" : uploadTarget;
      let count = 0;
      let serverInvalid = 0;
      let unsubCount = 0;
      const steps = Math.max(1, Math.ceil(Math.max(contacts.length, unsubscribed.length) / UPLOAD_CHUNK));
      const total = contacts.length + unsubscribed.length;
      setUploadProgress({ done: 0, total });
      for (let s = 0; s < steps; s++) {
        const from = s * UPLOAD_CHUNK;
        const data = await callNewsletter({
          action: "uploadList",
          contacts: contacts.slice(from, from + UPLOAD_CHUNK),
          unsubscribed: unsubscribed.slice(from, from + UPLOAD_CHUNK),
          ...(listId ? { listId } : { listName: newListName.trim() }),
        });
        listId = data.listId;
        count = data.count;
        serverInvalid += data.invalid;
        unsubCount += data.unsubscribed ?? 0;
        setUploadProgress({
          done: Math.min(contacts.length, from + UPLOAD_CHUNK) + Math.min(unsubscribed.length, from + UPLOAD_CHUNK),
          total,
        });
      }

      const skipped = invalidRows + serverInvalid;
      setUploadMsg({
        kind: "ok",
        text: `בקובץ ${totalRows} שורות. ` +
          `נוספו לרשימה ${contacts.length - serverInvalid} כתובות פעילות` +
          (unsubCount ? `, ${unsubCount} מסומנות כמי שהסירו את עצמן — סומנו כ"הוסרו" ולא יקבלו דיוור` : "") +
          (duplicates ? `, ${duplicates} כפולות אוחדו (כולל הבדלי אותיות גדולות/קטנות)` : "") +
          (skipped ? `, ${skipped} שורות דולגו בגלל כתובת לא תקינה` : "") +
          `. ברשימה עכשיו ${count} כתובות.`,
      });
      setNewListName("");
      setUploadFile(null);
      setFileInputKey(k => k + 1);
      setUploadTarget(listId);
      await loadLists();
    } catch (e) {
      setUploadMsg({ kind: "error", text: e instanceof Error ? e.message : String(e) });
      loadLists();
    }
    setUploadProgress(null);
    setUploadBusy(false);
  };

  const handleDeleteList = async (l: MailingList) => {
    if (!window.confirm(`למחוק את הרשימה "${l.name}" (${l.count} כתובות)?\nהכתובות יימחקו מהרשימה הזו בלבד, לא מהירידים.`)) return;
    try {
      await callNewsletter({ action: "deleteList", listId: l.id });
      if (uploadTarget === l.id) setUploadTarget(NEW_LIST);
      await loadLists();
    } catch (e) {
      setUploadMsg({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    }
  };

  const loadHistory = useCallback(async () => {
    try {
      const data = await callNewsletter({ action: "history" });
      setHistory(data.campaigns);
    } catch (e) {
      console.error("history failed", e);
    }
  }, []);

  useEffect(() => { if (isAdmin) loadHistory(); }, [isAdmin, loadHistory]);

  const toggleFair = (id: string) =>
    setFairs(prev => prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]);

  const canSubmit = subject.trim().length > 0 && html.trim().length > 0;

  const handleTest = async () => {
    setBusy("test"); setMessage(null);
    try {
      const data = await callNewsletter({ action: "test", subject, fromName, html, to: testTo });
      setMessage({ kind: "ok", text: `מייל בדיקה נשלח אל ${data.to}` });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    }
    setBusy(null);
  };

  const handlePrepare = async () => {
    setBusy("prepare"); setMessage(null);
    try {
      const data = await callNewsletter({ action: "prepare", subject, fromName, html, fairs, lists: selLists });
      setPrepared({ campaignId: data.campaignId, total: data.total, unsubscribedCount: data.unsubscribedCount });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    }
    setBusy(null);
  };

  const sendCampaign = async (campaignId: string) => {
    setBusy("send"); setMessage(null);
    try {
      for (;;) {
        const data = await callNewsletter({ action: "sendChunk", campaignId });
        setProgress({ sent: data.sentCount, total: data.total });
        if (data.done) {
          setMessage({ kind: "ok", text: `הדיוור נשלח ל-${data.total} נמענים 🎉` });
          setPrepared(null);
          break;
        }
      }
    } catch (e) {
      setMessage({
        kind: "error",
        text: `השליחה נעצרה: ${e instanceof Error ? e.message : String(e)}. אפשר להמשיך מאיפה שנעצר מרשימת הדיוורים למטה.`,
      });
    }
    setBusy(null);
    loadHistory();
  };

  const handleSend = () => {
    if (!prepared) return;
    if (!window.confirm(`לשלוח את "${subject}" ל-${prepared.total} נמענים?\nהשולח שיוצג: ${fromName.trim() || DEFAULT_FROM}\nאי אפשר לבטל אחרי השליחה.`)) return;
    sendCampaign(prepared.campaignId);
  };

  const handleResume = (c: Campaign) => {
    if (!window.confirm(`להמשיך לשלוח את "${c.subject}"? נשארו ${c.total - c.sentCount} נמענים.`)) return;
    setProgress({ sent: c.sentCount, total: c.total });
    sendCampaign(c.id);
  };

  // ─── מסכי כניסה / הרשאה ──────────────────────────────────────────────────
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-50"><p className="text-gray-500">טוען...</p></div>;
  }
  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50" dir="rtl">
        <div className="text-center space-y-4 p-8 bg-white rounded-xl shadow">
          <h1 className="text-2xl font-bold">מערכת דיוור</h1>
          <p className="text-gray-500 text-sm">{user ? `${user.email} אינו מורשה לדף זה.` : "צריך להתחבר כאדמין."}</p>
          <Link to="/admin"><Button variant="outline">לדף הכניסה</Button></Link>
        </div>
      </div>
    );
  }

  // השמות המוכנים + שמות שכבר נשלח מהם דיוור
  const fromOptions = [...new Set([...FROM_NAMES, ...history.map(c => c.fromName ?? "").filter(Boolean)])];
  const percent = progress && progress.total > 0 ? Math.round((progress.sent / progress.total) * 100) : 0;

  return (
    <div className="min-h-screen p-4 sm:p-6 bg-gray-50" dir="rtl">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">מערכת דיוור</h1>
          <Link to="/admin"><Button variant="outline"><ArrowRight className="w-4 h-4 ml-2" />לדשבורד</Button></Link>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* ── עריכה ── */}
          <div className="bg-white rounded-xl shadow-sm border p-5 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="from-name" className="text-sm font-semibold">ממי המייל (שם השולח)</label>
              <input id="from-name" value={fromName} onChange={e => setFromName(e.target.value)} maxLength={60}
                placeholder={`אם ריק — ${DEFAULT_FROM}`}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
              <div className="flex flex-wrap gap-2">
                {fromOptions.map(n => (
                  <button key={n} type="button" onClick={() => setFromName(n)}
                    className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                      fromName.trim() === n ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                    }`}>
                    {n}
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-500">זה השם שיופיע לנמענים בתיבת המייל. כתובת המייל השולחת לא משתנה.</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">נושא המייל</label>
              <input value={subject} onChange={e => setSubject(e.target.value)} placeholder="למשל: היריד הבא מגיע! 🎁"
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">קוד HTML של המייל</label>
              <textarea value={html} onChange={e => setHtml(e.target.value)} dir="ltr" spellCheck={false}
                placeholder="<div dir=&quot;rtl&quot;>...</div>"
                className="w-full h-80 border rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-400" />
              <p className="text-xs text-gray-500 leading-relaxed">
                קישור הסרה יתווסף אוטומטית בתחתית המייל. רוצה למקם אותו בעצמך? כתבי בקוד{" "}
                <code dir="ltr" className="bg-gray-100 px-1 rounded">{"{{unsubscribe_url}}"}</code>{" "}
                במקום הקישור, למשל <code dir="ltr" className="bg-gray-100 px-1 rounded">{'<a href="{{unsubscribe_url}}">הסרה</a>'}</code>
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">למי לשלוח</label>
              <div className="flex flex-wrap gap-2">
                {FAIRS.map(f => (
                  <button key={f.id} type="button" onClick={() => toggleFair(f.id)}
                    className={`px-4 py-2 rounded-full text-sm font-bold border transition-colors ${
                      fairs.includes(f.id) ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                    }`}>
                    {f.label}
                  </button>
                ))}
              </div>
              {lists.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {lists.map(l => (
                    <button key={l.id} type="button" onClick={() => toggleList(l.id)}
                      className={`px-4 py-2 rounded-full text-sm font-bold border transition-colors ${
                        selLists.includes(l.id) ? "bg-purple-600 text-white border-purple-600" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                      }`}>
                      📋 {l.name} ({l.count})
                    </button>
                  ))}
                </div>
              )}
              <p className="text-xs text-gray-500">כל כתובת מקבלת מייל אחד בלבד, גם אם היא מופיעה בכמה ירידים או רשימות.</p>
            </div>

            {/* בדיקה */}
            <div className="border-t pt-4 space-y-2">
              <label className="text-sm font-semibold">שליחת בדיקה</label>
              <div className="flex gap-2">
                <input value={testTo} onChange={e => setTestTo(e.target.value)} dir="ltr" type="email"
                  className="flex-1 min-w-0 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
                <Button variant="outline" onClick={handleTest} disabled={!canSubmit || busy !== null}>
                  <FlaskConical className="w-4 h-4 ml-2" />{busy === "test" ? "שולח..." : "שלחי בדיקה"}
                </Button>
              </div>
            </div>

            {/* שליחה */}
            <div className="border-t pt-4 space-y-3">
              {!prepared ? (
                <Button className="w-full" onClick={handlePrepare} disabled={!canSubmit || (fairs.length === 0 && selLists.length === 0) || busy !== null}>
                  <Users className="w-4 h-4 ml-2" />{busy === "prepare" ? "סופר נמענים..." : "הכנה לשליחה — ספירת נמענים"}
                </Button>
              ) : (
                <div className="space-y-3">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm">
                    <p className="font-bold text-blue-800">{prepared.total} נמענים</p>
                    {prepared.unsubscribedCount > 0 && (
                      <p className="text-blue-700 text-xs mt-1">{prepared.unsubscribedCount} כתובות דולגו כי ביקשו הסרה</p>
                    )}
                  </div>
                  <Button className="w-full bg-green-600 hover:bg-green-700" onClick={handleSend}
                    disabled={busy !== null || prepared.total === 0}>
                    <Send className="w-4 h-4 ml-2" />{busy === "send" ? "שולח..." : `שליחה ל-${prepared.total} נמענים`}
                  </Button>
                </div>
              )}

              {progress && busy === "send" && (
                <div className="space-y-1">
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-green-500 transition-all" style={{ width: `${percent}%` }} />
                  </div>
                  <p className="text-xs text-gray-500">נשלחו {progress.sent} מתוך {progress.total} — לא לסגור את הדף</p>
                </div>
              )}

              {message && (
                <div className={`rounded-lg p-3 text-sm ${message.kind === "ok" ? "bg-green-50 text-green-800 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"}`}>
                  {message.text}
                </div>
              )}
            </div>
          </div>

          {/* ── תצוגה מקדימה ── */}
          <div className="bg-white rounded-xl shadow-sm border p-5 space-y-2 flex flex-col">
            <p className="text-sm font-semibold">תצוגה מקדימה</p>
            {html.trim() ? (
              <iframe title="תצוגה מקדימה" srcDoc={html} sandbox=""
                className="w-full flex-1 min-h-[500px] border rounded-lg bg-white" />
            ) : (
              <div className="flex-1 min-h-[500px] border border-dashed rounded-lg flex items-center justify-center text-gray-400 text-sm">
                הדביקי קוד HTML כדי לראות איך המייל ייראה
              </div>
            )}
          </div>
        </div>

        {/* ── רשימות תפוצה ── */}
        <div className="bg-white rounded-xl shadow-sm border p-5 space-y-4">
          <div>
            <h2 className="text-lg font-bold">רשימות תפוצה</h2>
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
              העלאת קובץ CSV או TXT עם כתובות מייל. אם יש שורת כותרת, מזוהות העמודות email / אימייל / מייל ו-name / שם;
              בלי כותרת, נלקחת מכל שורה הכתובת הראשונה שנמצאת. קובץ Excel צריך לשמור קודם כ-CSV UTF-8.
              מי שביקש הסרה לא יקבל מייל גם אם הוא ברשימה.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold">לאיזו רשימה</label>
              <select value={uploadTarget} onChange={e => setUploadTarget(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400">
                <option value={NEW_LIST}>+ רשימה חדשה</option>
                {lists.map(l => <option key={l.id} value={l.id}>{l.name} ({l.count})</option>)}
              </select>
            </div>
            {uploadTarget === NEW_LIST && (
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">שם הרשימה החדשה</label>
                <input value={newListName} onChange={e => setNewListName(e.target.value)} placeholder="למשל: לקוחות הסטודיו"
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input key={fileInputKey} type="file" accept=".csv,.txt,text/csv,text/plain"
              onChange={e => setUploadFile(e.target.files?.[0] ?? null)}
              className="text-sm text-gray-600 file:ml-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
            <Button onClick={handleUpload} disabled={uploadBusy || !uploadFile}>
              <Upload className="w-4 h-4 ml-2" />{uploadBusy ? "מעלה..." : "העלאת רשימה"}
            </Button>
          </div>

          {uploadProgress && (
            <p className="text-xs text-gray-500">הועלו {uploadProgress.done} מתוך {uploadProgress.total}...</p>
          )}
          {uploadMsg && (
            <div className={`rounded-lg p-3 text-sm ${uploadMsg.kind === "ok" ? "bg-green-50 text-green-800 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"}`}>
              {uploadMsg.text}
            </div>
          )}

          {lists.length > 0 && (
            <div className="divide-y border rounded-lg">
              {lists.map(l => (
                <div key={l.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <span className="font-semibold flex-1">📋 {l.name}</span>
                  <span className="text-gray-500 text-xs">{l.count} כתובות</span>
                  <span className="text-gray-400 text-xs">
                    {l.createdAt ? new Date(l.createdAt).toLocaleDateString("he-IL") : ""}
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => handleDeleteList(l)} disabled={uploadBusy} title="מחיקת רשימה">
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── הסרה מרשימת הדיוור ── */}
        <div className="bg-white rounded-xl shadow-sm border p-5 space-y-4">
          <div>
            <h2 className="text-lg font-bold">הסרה מרשימת הדיוור</h2>
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
              מי שביקש להסיר אותו (בטלפון, בתשובה למייל וכו') — מדביקים כאן את הכתובות, אחת בכל שורה או מופרדות בפסיק.
              הכתובות לא יקבלו יותר דיוור משום יריד (כולל B2B) או רשימת תפוצה.
            </p>
          </div>
          <textarea value={unsubInput} onChange={e => setUnsubInput(e.target.value)} dir="ltr" spellCheck={false}
            placeholder={"name@example.com\nother@example.com"}
            className="w-full h-28 border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-400" />
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={handleMarkUnsubscribed} disabled={unsubBusy || !unsubInput.trim()} className="bg-amber-600 hover:bg-amber-700">
              <UserMinus className="w-4 h-4 ml-2" />{unsubBusy ? "מסמן..." : "סימון כ\"הוסרו\""}
            </Button>
            <Button variant="outline" onClick={() => unsubRows ? setUnsubRows(null) : loadUnsubscribes()}>
              {unsubRows ? "הסתרת רשימת המוסרים" : "הצגת כל המוסרים"}
            </Button>
          </div>
          {unsubMsg && (
            <div className={`rounded-lg p-3 text-sm ${unsubMsg.kind === "ok" ? "bg-green-50 text-green-800 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"}`}>
              {unsubMsg.text}
            </div>
          )}
          {unsubRows && (
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <input value={unsubSearch} onChange={e => setUnsubSearch(e.target.value)} placeholder="חיפוש כתובת..." dir="ltr"
                  className="flex-1 border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
                <span className="text-xs text-gray-500">{unsubRows.length} כתובות הוסרו</span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y border rounded-lg">
                {unsubRows.filter(r => r.email?.includes(unsubSearch.trim().toLowerCase())).map(r => (
                  <div key={r.email} className="flex items-center gap-3 px-3 py-1.5 text-xs">
                    <span dir="ltr" className="flex-1 text-left">{r.email}</span>
                    <span className="text-gray-500">{
                      ({ manual: "ידני", import: "מקובץ", bounced: "חזר", complained: "ספאם" } as Record<string, string>)[r.reason] ?? "קישור הסרה"
                    }</span>
                    <span className="text-gray-400">{r.at ? new Date(r.at).toLocaleDateString("he-IL") : ""}</span>
                    <button onClick={() => handleResubscribe(r.email)} className="text-blue-600 hover:underline">ביטול הסרה</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── היסטוריה ── */}
        <div className="bg-white rounded-xl shadow-sm border p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">דיוורים אחרונים</h2>
            <Button variant="ghost" size="sm" onClick={loadHistory}><RefreshCw className="w-4 h-4" /></Button>
          </div>
          {history.length === 0 ? (
            <p className="text-sm text-gray-400">עוד לא נשלחו דיוורים</p>
          ) : (
            <div className="divide-y">
              {history.map(c => {
                const s = c.stats ?? {};
                const base = s.delivered || c.sentCount;
                const tracked = c.sentCount > 0;
                const rows = details?.id === c.id ? details.rows : [];
                const filtered = rows.filter(r =>
                  detailsFilter === "opened" ? r.opened :
                  detailsFilter === "clicked" ? r.clicked :
                  detailsFilter === "notOpened" ? r.delivered && !r.opened :
                  detailsFilter === "unsubscribed" ? r.unsubscribed :
                  detailsFilter === "bounced" ? r.bounced || r.complained : true);
                return (
                <div key={c.id} className="py-3 space-y-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span className="font-semibold flex-1 min-w-[12rem]">{c.subject}</span>
                  {c.fromName && <span className="text-gray-500 text-xs">מאת: {c.fromName}</span>}
                  <span className="text-gray-500 text-xs">{[...(c.fairs ?? []).map(f => FAIR_LABEL[f] ?? f), ...(c.listNames ?? []).map(n => `📋 ${n}`)].join(" · ")}</span>
                  <span className="text-gray-500 text-xs">
                    {c.createdAt ? new Date(c.createdAt).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" }) : ""}
                  </span>
                  {c.status === "sent" ? (
                    <span className="text-green-700 text-xs font-bold">נשלח ל-{c.total}</span>
                  ) : c.status === "ready" && c.sentCount === 0 ? (
                    <span className="text-gray-400 text-xs">הוכן, לא נשלח ({c.total})</span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <span className="text-amber-700 text-xs font-bold">נשלחו {c.sentCount}/{c.total}</span>
                      <Button size="sm" variant="outline" onClick={() => handleResume(c)} disabled={busy !== null}>המשך שליחה</Button>
                    </span>
                  )}
                </div>

                {tracked && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="bg-gray-100 rounded-full px-2.5 py-1">📬 נמסרו <b>{s.delivered ?? 0}</b></span>
                    <span className="bg-blue-50 text-blue-800 rounded-full px-2.5 py-1">👁️ נפתחו <b>{s.opened ?? 0}</b> ({pct(s.opened ?? 0, base)})</span>
                    <span className="bg-green-50 text-green-800 rounded-full px-2.5 py-1">🔗 הקליקו <b>{s.clicked ?? 0}</b> ({pct(s.clicked ?? 0, base)})</span>
                    <span className="bg-amber-50 text-amber-800 rounded-full px-2.5 py-1">🚪 הסירו <b>{s.unsubscribed ?? 0}</b> ({pct(s.unsubscribed ?? 0, base)})</span>
                    {(s.bounced ?? 0) > 0 &&<span className="bg-red-50 text-red-700 rounded-full px-2.5 py-1">↩️ חזרו {s.bounced}</span>}
                    {(s.complained ?? 0) > 0 && <span className="bg-red-50 text-red-700 rounded-full px-2.5 py-1">🚫 סומנו כספאם {s.complained}</span>}
                    <button onClick={() => toggleDetails(c.id)} className="text-blue-600 hover:underline mr-1">
                      {details?.id === c.id ? "הסתרת פירוט" : "פירוט לפי נמען"}
                    </button>
                  </div>
                )}

                {details?.id === c.id && (
                  <div className="bg-gray-50 rounded-lg p-3 space-y-2">
                    {details.loading ? <p className="text-xs text-gray-500">טוען...</p> : (
                      <>
                        <div className="flex flex-wrap gap-1.5">
                          {([["all", "הכול"], ["opened", "פתחו"], ["clicked", "הקליקו"], ["notOpened", "לא פתחו"], ["unsubscribed", "הסירו"],["bounced", "חזרו/ספאם"]] as const).map(([k, label]) => (
                            <button key={k} onClick={() => setDetailsFilter(k)}
                              className={`px-3 py-1 rounded-full text-xs border ${detailsFilter === k ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-600"}`}>
                              {label}
                            </button>
                          ))}
                          <span className="text-xs text-gray-500 self-center mr-2">{filtered.length} כתובות</span>
                        </div>
                        <div className="max-h-72 overflow-y-auto divide-y bg-white rounded border">
                          {filtered.length === 0 ? <p className="text-xs text-gray-400 p-3">אין נתונים עדיין</p> :
                            filtered.map(r => (
                              <div key={r.email} className="flex flex-wrap items-center gap-x-3 px-3 py-1.5 text-xs">
                                <span dir="ltr" className="flex-1 min-w-[10rem] text-left">{r.email}</span>
                                {r.opened && <span className="text-blue-700">נפתח{r.openCount > 1 ? ` ×${r.openCount}` : ""}</span>}
                                {r.clicked && <span className="text-green-700">הקליק{r.clickCount > 1 ? ` ×${r.clickCount}` : ""}</span>}
                                {r.unsubscribed && <span className="text-amber-700">הסיר/ה</span>}
                                {r.bounced && <span className="text-red-600">חזר</span>}
                                {r.complained && <span className="text-red-600">ספאם</span>}
                                {!r.opened && !r.clicked && !r.bounced && !r.complained && !r.unsubscribed &&<span className="text-gray-400">{r.delivered ? "נמסר" : "—"}</span>}
                              </div>
                            ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
                </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
