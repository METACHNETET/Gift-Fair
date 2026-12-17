import * as admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import { onRequest } from "firebase-functions/v2/https";
import type { Request, Response } from "express";
import { saveHanukkahLead, type Mail } from "./hanukkah";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "crypto";

admin.initializeApp();

const DB_ID = "ai-studio-10ff2116-000a-4102-9efd-29cf72c00f86";
const db = getFirestore(DB_ID);
const FAIR = "main_fair";
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const MAIL_FROM = process.env.MAIL_FROM || "Gift Fair <onboarding@resend.dev>";
const IS_FUNCTIONS_EMULATOR = process.env.FUNCTIONS_EMULATOR === "true";
const LOCAL_EMAIL_TEST_ONLY = process.env.LOCAL_EMAIL_TEST_ONLY === "true";

type ThankYouEmailParams = {
  name: string;
  email: string;
  giftName?: string;
  businessName?: string;
};

function cors(
  req: Request,
  res: Response,
  next: () => void
) {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }
  next();
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function sendThankYouEmail({ name, email, giftName, businessName }: ThankYouEmailParams) {
  if (!RESEND_API_KEY) {
    console.warn("[mail] RESEND_API_KEY is not configured; skipping thank-you email.");
    return;
  }

  const trimmedName = name.trim() || "משתתפת יקרה";
  const safeName = escapeHtml(trimmedName);
  const safeGift = giftName ? escapeHtml(giftName) : "";
  const safeBusiness = businessName ? escapeHtml(businessName) : "";
  const registrationLine = giftName
    ? `קיבלנו את ההרשמה שלך למתנה <strong>${safeGift}</strong>${safeBusiness ? ` מטעם <strong>${safeBusiness}</strong>` : ""}.`
    : "קיבלנו את ההרשמה שלך למתנות שבחרת ביריד.";
  const textRegistrationLine = giftName
    ? `קיבלנו את ההרשמה שלך למתנה ${giftName}${businessName ? ` מטעם ${businessName}` : ""}.`
    : "קיבלנו את ההרשמה שלך למתנות שבחרת ביריד.";

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: MAIL_FROM,
      to: [email],
      subject: "קיבלנו את ההרשמה שלך ל-Gift Fair",
      html: `
        <div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.7;color:#292524;background:#f5f5f0;padding:24px;border-radius:18px">
          <h1 style="margin:0 0 16px;color:#5A5A40">תודה שנרשמת, ${safeName}!</h1>
          <p>${registrationLine}</p>
          <p>הצוות שלנו מטפל בבקשות בתשומת לב, והמתנה הדיגיטלית תישלח אלייך במייל בהמשך.</p>
          <p style="margin-top:24px;color:#5A5A40">שמחות שאת איתנו,<br/>Gift Fair</p>
        </div>
      `,
      text: `תודה שנרשמת, ${trimmedName}!\n${textRegistrationLine}\nהצוות שלנו מטפל בבקשות בתשומת לב, והמתנה הדיגיטלית תישלח אלייך במייל בהמשך.\n\nשמחות שאת איתנו,\nGift Fair`,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend error ${response.status}: ${body}`);
  }

  const result = await response.json().catch(() => null);
  console.log("[mail] Thank-you email sent:", result?.id ?? email);
}

async function sendSummerThankYouEmail({ email }: { name: string; email: string }) {
  if (!RESEND_API_KEY) {
    console.warn("[mail] RESEND_API_KEY is not configured; skipping summer thank-you email.");
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: MAIL_FROM,
      to: [email],
      subject: "🌊 תודה שהשתתפת ביריד חופש!",
      html: `
        <div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.7;color:#0c2233;background:#eaf6fb;max-width:520px;margin:0 auto;border-radius:20px;overflow:hidden;border:1px solid #bfe3ef">
          <div style="background:linear-gradient(135deg,#0891b2,#0369a1,#0c4a6e);padding:34px 28px 26px;text-align:center">
            <div style="font-size:46px;line-height:1;margin-bottom:6px">🏆</div>
            <h1 style="margin:0;color:#ffffff;font-size:23px;font-weight:800">תודה שהשתתפת ביריד חופש</h1>
          </div>
          <div style="padding:26px 28px 30px">
            <p style="margin:0 0 14px;font-size:16px">וואווו כמה מתנות דגת! צוות יריד החופש אורז לך את המתנות בתשומת לב.</p>
            <p style="margin:0;font-size:17px;color:#0369a1;font-weight:700">הן בדרך :)</p>
          </div>
        </div>
      `,
      text: `תודה שהשתתפת ביריד חופש!\n\nוואווו כמה מתנות דגת! צוות יריד החופש אורז לך את המתנות בתשומת לב.\nהן בדרך :)`,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend error ${response.status}: ${body}`);
  }

  const result = await response.json().catch(() => null);
  console.log("[mail] Summer thank-you email sent:", result?.id ?? email);
}

async function sendB2BThankYouEmail({ email }: { email: string }) {
  if (!RESEND_API_KEY) {
    console.warn("[mail] RESEND_API_KEY is not configured; skipping B2B thank-you email.");
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: MAIL_FROM,
      to: [email],
      subject: "🤖 תודה שהשתתפתם ביריד B2B!",
      html: `
        <div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.7;color:#0c1f3a;background:#f4f1e8;max-width:520px;margin:0 auto;border-radius:20px;overflow:hidden;border:1px solid #e4cf94">
          <div style="background:linear-gradient(155deg,#16407a,#0c2c58,#081c3c);padding:34px 28px 26px;text-align:center;border-bottom:4px solid #d4af5f">
            <div style="font-size:46px;line-height:1;margin-bottom:6px">🎁</div>
            <h1 style="margin:0;color:#fff6d8;font-size:23px;font-weight:800">העסק שלכם הולך לקפוץ!</h1>
            <p style="margin:6px 0 0;color:#d4af5f;font-size:14px;font-weight:700">המכללה לקפיצה עסקית · יריד B2B</p>
          </div>
          <div style="padding:26px 28px 30px">
            <p style="margin:0;font-size:17px;color:#16407a;font-weight:700">בע"ה בימים הקרובים תקבלו את השיעורים והמתנות שבחרתם אליכם לתיבת המייל</p>
          </div>
        </div>
      `,
      text: `העסק שלכם הולך לקפוץ!

בע"ה בימים הקרובים תקבלו את השיעורים והמתנות שבחרתם אליכם לתיבת המייל`,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend error ${response.status}: ${body}`);
  }

  const result = await response.json().catch(() => null);
  console.log("[mail] B2B thank-you email sent:", result?.id ?? email);
}

// ─── תחרות קישורי רף (יריד B2B) ──────────────────────────────────────────────
// דשבורד ציבורי: מחזיר רק מספר לידים לכל עסק — בלי שמות ובלי מיילים.
// ליד = אימייל ייחודי שנכנס דרך /b2bfair?ref=comp-<businessId>.
// נקרא רק מסמכים שה-ref שלהם מתחיל ב-comp- (שאילתת טווח), ושמור במטמון
// (בזיכרון + ב-CDN של Hosting) — חצי שעה — כדי לא לשרוף את מכסת הקריאות היומית.
// גם יריד המתנות (hanukkah) – /api/competition?fair=hanukkah, קישורים /hanukkah/?ref=comp-w-<id> (חורף; comp-hk- = תחרות חנוכה).
// שם סופרים רק לידים שנרשמו לראשונה מ-14.12.2026 (תחילת התחרות), ויש רק finale_leads.
const COMPETITION_REF_PREFIX = "comp-";
const COMPETITION_CACHE_MS = 30 * 60 * 1000;
const COMPETITIONS: Record<string, { collections: string[]; since?: Date }> = {
  b2bfair: { collections: ["finale_leads", "early_signups"] },
  hanukkah: { collections: ["finale_leads"], since: new Date("2026-12-13T22:00:00Z") }, // 14.12 00:00 שעון ישראל
};
type CompetitionBody = { counts: Record<string, number>; updatedAt: string };
const competitionCache: Record<string, { at: number; body: CompetitionBody }> = {};

async function computeCompetition(fair: string): Promise<CompetitionBody> {
  const conf = COMPETITIONS[fair];
  const snaps = await Promise.all(conf.collections.map((c) =>
    db.collection(`fairs/${fair}/${c}`)
      .where("ref", ">=", COMPETITION_REF_PREFIX)
      .where("ref", "<", COMPETITION_REF_PREFIX + "\uf8ff")
      .get()));
  const emailsByBusiness: Record<string, Set<string>> = {};
  for (const d of snaps.flatMap((s) => s.docs)) {
    const ref = d.get("ref");
    const email = d.get("email");
    if (typeof ref !== "string" || typeof email !== "string" || !email.trim()) continue;
    if (conf.since) {
      const claimed = d.get("claimedAt");
      if (!claimed || typeof claimed.toDate !== "function" || claimed.toDate() < conf.since) continue;
    }
    const businessId = ref.slice(COMPETITION_REF_PREFIX.length);
    (emailsByBusiness[businessId] ??= new Set()).add(email.toLowerCase().trim());
  }
  const counts: Record<string, number> = {};
  for (const [id, set] of Object.entries(emailsByBusiness)) counts[id] = set.size;
  return { counts, updatedAt: new Date().toISOString() };
}

async function handleCompetition(fairParam: unknown, res: Response) {
  const fair = typeof fairParam === "string" && COMPETITIONS[fairParam] ? fairParam : "b2bfair";
  try {
    const cached = competitionCache[fair];
    if (!cached || Date.now() - cached.at > COMPETITION_CACHE_MS) {
      competitionCache[fair] = { at: Date.now(), body: await computeCompetition(fair) };
    }
    res.set("Cache-Control", "public, max-age=600, s-maxage=1800");
    res.json(competitionCache[fair].body);
  } catch (e) {
    console.error("[competition] Firestore error:", fair, e);
    res.status(500).json({ error: "failed" });
  }
}

// GET /api/shops
// GET /api/competition — אותה פונקציה (פונקציה חדשה נחסמת ב-NetFree בהגדרת ההרשאות)
export const getShops = onRequest((req, res) => {
  cors(req, res, async () => {
    if (req.path.endsWith("/competition")) {
      await handleCompetition(req.query.fair, res);
      return;
    }
    try {
      const snap = await db.collection(`fairs/${FAIR}/shops`).get();
      const shops = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      res.set("Cache-Control", "public, max-age=300, s-maxage=300");
      res.json(shops);
    } catch (e) {
      console.error("[getShops] Firestore error:", e);
      res.json([]);
    }
  });
});

// POST /api/leads  body: { shopId, name, email }
export const saveLead = onRequest((req, res) => {
  cors(req, res, async () => {
    if (req.method !== "POST") { res.status(405).send("Method Not Allowed"); return; }
    const { shopId, name, email, giftName, businessName } = req.body as {
      shopId: string;
      name: string;
      email: string;
      giftName?: string;
      businessName?: string;
    };
    if (!shopId || !name || !email) { res.status(400).json({ error: "Missing fields" }); return; }
    try {
      if (IS_FUNCTIONS_EMULATOR && LOCAL_EMAIL_TEST_ONLY) {
        await sendThankYouEmail({ name, email, giftName, businessName });
        res.json({ ok: true, localEmailTestOnly: true });
        return;
      }

      // Reads are best-effort: if the read quota is exhausted we still save the lead
      let shop: { giftName?: string; businessName?: string } | undefined;
      try {
        const existing = await db.collection(`fairs/${FAIR}/shops/${shopId}/leads`)
          .where("email", "==", email).limit(1).get();
        if (!existing.empty) { res.status(409).json({ ok: false, error: "already_registered" }); return; }
        const shopDoc = await db.collection(`fairs/${FAIR}/shops`).doc(shopId).get();
        shop = shopDoc.data() as { giftName?: string; businessName?: string } | undefined;
      } catch (readError) {
        console.error("[saveLead] Read failed, saving lead anyway:", readError);
      }
      await db.collection(`fairs/${FAIR}/shops/${shopId}/leads`).add({
        shopId,
        name,
        email,
        claimedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      try {
        await sendThankYouEmail({
          name,
          email,
          giftName: shop?.giftName ?? giftName,
          businessName: shop?.businessName ?? businessName,
        });
      } catch (mailError) {
        console.error("[saveLead] Email error:", mailError);
      }
      res.json({ ok: true });
    } catch (e) {
      console.error("[saveLead] Firestore error:", e);
      res.json({ ok: false, error: String(e) });
    }
  });
});

// POST /api/summer-thank-you  body: { name?, email }
export const sendSummerThankYou = onRequest((req, res) => {
  cors(req, res, async () => {
    if (req.method !== "POST") { res.status(405).send("Method Not Allowed"); return; }
    const { name, email } = req.body as { name?: string; email: string };
    if (!email) { res.status(400).json({ error: "Missing email" }); return; }
    try {
      await sendSummerThankYouEmail({ name: name ?? "", email });
      res.json({ ok: true });
    } catch (e) {
      console.error("[sendSummerThankYou] Email error:", e);
      res.json({ ok: false, error: String(e) });
    }
  });
});

// POST /api/b2b-thank-you  body: { email }
export const sendB2BThankYou = onRequest({ invoker: "public" }, (req, res) => {
  cors(req, res, async () => {
    if (req.method !== "POST") { res.status(405).send("Method Not Allowed"); return; }
    const { email } = req.body as { email?: string };
    if (!email) { res.status(400).json({ error: "Missing email" }); return; }
    try {
      await sendB2BThankYouEmail({ email });
      res.json({ ok: true });
    } catch (e) {
      console.error("[sendB2BThankYou] Email error:", e);
      res.json({ ok: false, error: String(e) });
    }
  });
});

async function sendHanukkahMail(to: string, mail: Mail) {
  if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY is not configured");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: MAIL_FROM, to: [to], ...mail }),
  });
  if (!response.ok) throw new Error(`Resend error ${response.status}: ${await response.text()}`);
}

// POST /api/finale  body: { name, email, shopIds: string[] }
export const saveFinale = onRequest((req, res) => {
  cors(req, res, async () => {
    if (req.method !== "POST") { res.status(405).send("Method Not Allowed"); return; }
    if (req.body?.fair === "hanukkah") {
      try {
        const out = await saveHanukkahLead(req.body, { db, isEmail: isSendableEmail, sendMail: sendHanukkahMail });
        res.status(out.status).json(out.json);
      } catch (e) {
        console.error("[saveFinale] hanukkah error:", e);
        res.status(500).json({ ok: false, error: "save_failed" });
      }
      return;
    }
    const { name, email, shopIds, ref } = req.body as { name: string; email: string; shopIds: string[]; ref?: string };
    if (!name || !email || !Array.isArray(shopIds)) { res.status(400).json({ error: "Missing fields" }); return; }
    try {
      if (IS_FUNCTIONS_EMULATOR && LOCAL_EMAIL_TEST_ONLY) {
        await sendThankYouEmail({ name, email });
        res.json({ ok: true, localEmailTestOnly: true });
        return;
      }

      const batch = db.batch();
      const ts = admin.firestore.FieldValue.serverTimestamp();

      const finalRef = db.collection(`fairs/${FAIR}/finale_leads`).doc();
      batch.set(finalRef, { name, email, shopIds, claimedAt: ts, ...(ref ? { ref } : {}) });

      for (const shopId of shopIds) {
        const leadRef = db.collection(`fairs/${FAIR}/shops/${shopId}/leads`).doc();
        batch.set(leadRef, { shopId, name, email, claimedAt: ts });
      }

      await batch.commit();
      try {
        await sendThankYouEmail({ name, email });
      } catch (mailError) {
        console.error("[saveFinale] Email error:", mailError);
      }
      res.json({ ok: true });
    } catch (e) {
      console.error("[saveFinale] Firestore error:", e);
      res.json({ ok: false, error: String(e) });
    }
  });
});

// ════════════════════════════════════════════════════════════════════════════
// מערכת דיוור
// ════════════════════════════════════════════════════════════════════════════
// נמענים = כל האימיילים שנאספו בירידים שנבחרו (finale_leads, early_signups,
// ובמתנות גם shop_interests), פחות מי שביקש הסרה (newsletter_unsubscribes).
// השליחה מתחלקת לחלקים קטנים כי לבקשה דרך Firebase Hosting יש מגבלה של 60 שניות:
//   prepare   → מחשב נמענים ושומר "קמפיין" במסד
//   sendChunk → שולח את החלק הבא (עד CHUNK_SIZE), הדפדפן קורא שוב ושוב עד הסוף
//   test      → שולח עותק בדיקה לכתובת אחת

const NEWSLETTER_ADMINS = ["d0527181611@gmail.com", "dvoraz@schoolframe.net"];
const NEWSLETTER_FAIRS: Record<string, string[]> = {
  main_fair: ["finale_leads", "early_signups", "shop_interests"],
  summerfair: ["finale_leads", "early_signups"],
  b2bfair: ["finale_leads", "early_signups"],
  hanukkah: ["finale_leads"],
};
const CAMPAIGNS = "newsletter_campaigns";
const UNSUBSCRIBES = "newsletter_unsubscribes";
// רשימות תפוצה שהועלו מקובץ: newsletter_lists/{id} + תת-אוסף members/{hash של המייל}
const LISTS = "newsletter_lists";
const LIST_UPLOAD_MAX = 2000;    // כמה אנשי קשר לכל היותר בקריאת uploadList אחת (הדפדפן מחלק)
const RESEND_BATCH_SIZE = 100;   // המקסימום ש-Resend מקבל בקריאת batch אחת
const CHUNK_SIZE = 300;          // כמה נמענים בכל קריאת sendChunk (~3 קריאות ל-Resend)
const EMAIL_RE = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

const UNSUBSCRIBE_SECRET = process.env.UNSUBSCRIBE_SECRET || `unsub:${RESEND_API_KEY ?? ""}`;

// דומיינים של בדיקות ש-Resend מסרב לשלוח אליהם (ופוסל בגללם את כל הקבוצה)
const BLOCKED_DOMAINS = /@(.+\.)?(example\.(com|org|net)|test\.com|test|localhost|invalid)$/;

function isSendableEmail(email: string) {
  return EMAIL_RE.test(email) && !BLOCKED_DOMAINS.test(email);
}

function normalizeEmail(email: unknown) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function unsubscribeToken(email: string) {
  return createHmac("sha256", UNSUBSCRIBE_SECRET).update(email).digest("hex").slice(0, 32);
}

function unsubscribeDocId(email: string) {
  return createHash("sha256").update(email).digest("hex");
}

function isValidUnsubscribeToken(email: string, token: string) {
  const expected = Buffer.from(unsubscribeToken(email));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

async function requireAdmin(req: Request): Promise<string | null> {
  const header = req.get("Authorization") ?? "";
  const match = header.match(/^Bearer (.+)$/);
  if (!match) return null;
  try {
    const decoded = await admin.auth().verifyIdToken(match[1]);
    const email = normalizeEmail(decoded.email);
    // כמו ב-firestore.rules: הרשאה לפי האימייל שבטוקן (כולל כניסה עם סיסמה)
    return NEWSLETTER_ADMINS.includes(email) ? email : null;
  } catch {
    return null;
  }
}

function getSiteOrigin(req: Request, fromClient?: string) {
  if (fromClient && /^https?:\/\/[^/\s]+$/.test(fromClient)) return fromClient;
  const host = req.get("x-forwarded-host") ?? req.get("host");
  return `https://${host}`;
}

// מכניס קישור הסרה: אם במייל יש {{unsubscribe_url}} — מחליף אותו; אחרת מוסיף שורת הסרה בתחתית
function buildNewsletterHtml(html: string, unsubscribeUrl: string) {
  if (html.includes("{{unsubscribe_url}}")) {
    return html.split("{{unsubscribe_url}}").join(unsubscribeUrl);
  }
  const footer = `
<div dir="rtl" style="font-family:Arial,sans-serif;font-size:12px;color:#8a8a8a;text-align:center;padding:24px 12px">
  קיבלת את המייל הזה כי השתתפת באחד מהירידים שלנו.
  <a href="${unsubscribeUrl}" style="color:#8a8a8a;text-decoration:underline">להסרה מרשימת הדיוור</a>
</div>`;
  return /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${footer}</body>`) : html + footer;
}

// שם השולח שנבחר בדף הדיוור: בלי תווים ששוברים את כותרת From, ועד 60 תווים
function cleanFromName(v: unknown) {
  if (typeof v !== "string") return "";
  return v.replace(/"/g, "״").replace(/[<>\\\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim();
}

// רק השם המוצג משתנה; הכתובת נשארת זו שמאומתת ב-Resend. בלי שם — MAIL_FROM כמו שהוא.
function newsletterFrom(fromName: unknown) {
  const name = cleanFromName(fromName);
  if (!name) return MAIL_FROM;
  const address = MAIL_FROM.match(/<([^<>]+)>/)?.[1] ?? MAIL_FROM;
  return `"${name}" <${address.trim()}>`;
}

function buildNewsletterMessage(origin: string, email: string, subject: string, html: string, campaignId: string, fromName?: string) {
  const params = `e=${encodeURIComponent(email)}&t=${unsubscribeToken(email)}&c=${campaignId}`;
  const pageUrl = `${origin}/unsubscribe?${params}`;
  const oneClickUrl = `${origin}/api/unsubscribe?${params}`;
  return {
    from: newsletterFrom(fromName),
    to: [email],
    subject,
    html: buildNewsletterHtml(html, pageUrl),
    headers: {
      "List-Unsubscribe": `<${oneClickUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    // התגית חוזרת אלינו ב-webhook של Resend — כך יודעים לאיזה קמפיין שייך כל אירוע (פתיחה, הקלקה...)
    tags: [{ name: "campaign", value: campaignId }],
  };
}

async function resendBatch(messages: unknown[], idempotencyKey: string) {
  if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY is not configured");
  for (let attempt = 0; ; attempt++) {
    const response = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(messages),
    });
    if (response.ok) return;
    // 429 = חריגה מקצב השליחה של Resend — מחכים ומנסים שוב
    if (response.status === 429 && attempt < 4) {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      continue;
    }
    throw new Error(`Resend error ${response.status}: ${await response.text()}`);
  }
}

// 422 = כתובת אחת לא תקינה פוסלת את כל הקבוצה (ושום מייל בה לא נשלח).
// במקרה כזה מחלקים את הקבוצה לשניים ומנסים כל חצי — עד שמבודדים את הכתובות הפסולות.
// מחזיר כמה כתובות דולגו.
async function sendSkippingInvalid(emails: string[], build: (email: string) => unknown, key: string): Promise<number> {
  if (emails.length === 0) return 0;
  try {
    await resendBatch(emails.map(build), key);
    return 0;
  } catch (e) {
    if (!String(e).includes("Resend error 422")) throw e;
    if (emails.length === 1) {
      console.warn("[newsletter] skipped invalid recipient:", emails[0], String(e));
      return 1;
    }
    const mid = Math.ceil(emails.length / 2);
    return await sendSkippingInvalid(emails.slice(0, mid), build, `${key}a`)
      + await sendSkippingInvalid(emails.slice(mid), build, `${key}b`);
  }
}

async function collectRecipients(fairIds: string[], listIds: string[] = []) {
  const emails = new Set<string>();
  const reads: Promise<FirebaseFirestore.QuerySnapshot>[] = [];
  for (const fairId of fairIds) {
    for (const col of NEWSLETTER_FAIRS[fairId] ?? []) {
      reads.push(db.collection(`fairs/${fairId}/${col}`).select("email").get());
    }
  }
  for (const listId of listIds) {
    reads.push(db.collection(`${LISTS}/${listId}/members`).select("email").get());
  }
  const [unsubSnap, ...snaps] = await Promise.all([db.collection(UNSUBSCRIBES).select("email").get(), ...reads]);
  for (const snap of snaps) {
    snap.forEach((d) => {
      const email = normalizeEmail(d.get("email"));
      if (isSendableEmail(email)) emails.add(email);
    });
  }
  const unsubscribed = new Set(unsubSnap.docs.map((d) => normalizeEmail(d.get("email"))));
  const recipients = [...emails].filter((e) => !unsubscribed.has(e)).sort();
  return { recipients, unsubscribedCount: emails.size - recipients.length };
}

// POST /api/newsletter  (Authorization: Bearer <Firebase ID token של אדמין>)
export const newsletter = onRequest({ invoker: "public", timeoutSeconds: 120, memory: "512MiB" }, (req, res) => {
  cors(req, res, async () => {
    if (req.method !== "POST") { res.status(405).send("Method Not Allowed"); return; }
    const adminEmail = await requireAdmin(req);
    if (!adminEmail) { res.status(403).json({ ok: false, error: "אין הרשאה" }); return; }

    const body = req.body as {
      action?: string; subject?: string; fromName?: string; html?: string; fairs?: string[];
      to?: string; campaignId?: string; origin?: string;
      lists?: string[]; listId?: string; listName?: string;
      contacts?: { email?: string; name?: string }[];
      unsubscribed?: string[];
      emails?: string[]; email?: string;
    };
    const origin = getSiteOrigin(req, body.origin);

    try {
      if (body.action === "test") {
        const to = normalizeEmail(body.to) || adminEmail;
        if (!body.subject?.trim() || !body.html?.trim()) { res.status(400).json({ ok: false, error: "חסר נושא או תוכן" }); return; }
        if (!EMAIL_RE.test(to)) { res.status(400).json({ ok: false, error: "כתובת לא תקינה" }); return; }
        const msg = buildNewsletterMessage(origin, to, `[בדיקה] ${body.subject.trim()}`, body.html, "test", body.fromName);
        await resendBatch([msg], `test-${randomUUID()}`);
        res.json({ ok: true, to });
        return;
      }

      // ── רשימות תפוצה ──
      if (body.action === "lists") {
        const snap = await db.collection(LISTS).orderBy("createdAt", "desc").get();
        res.json({
          ok: true,
          lists: snap.docs.map((d) => ({
            id: d.id,
            name: d.get("name"),
            count: d.get("count") ?? 0,
            createdAt: d.get("createdAt")?.toMillis?.() ?? null,
          })),
        });
        return;
      }

      // מוסיף אנשי קשר לרשימה. listName = יצירת רשימה חדשה, listId = הוספה לרשימה קיימת.
      // כתובת שכבר ברשימה לא נכפלת (מזהה המסמך הוא hash של המייל).
      if (body.action === "uploadList") {
        const contacts = Array.isArray(body.contacts) ? body.contacts : [];
        const unsubList = Array.isArray(body.unsubscribed) ? body.unsubscribed : [];
        if (contacts.length > LIST_UPLOAD_MAX || unsubList.length > LIST_UPLOAD_MAX) {
          res.status(400).json({ ok: false, error: `עד ${LIST_UPLOAD_MAX} כתובות בכל קריאה` }); return;
        }

        let ref: FirebaseFirestore.DocumentReference;
        if (body.listId) {
          ref = db.collection(LISTS).doc(body.listId);
          if (!(await ref.get()).exists) { res.status(404).json({ ok: false, error: "הרשימה לא נמצאה" }); return; }
        } else {
          const name = body.listName?.trim();
          if (!name) { res.status(400).json({ ok: false, error: "חסר שם לרשימה" }); return; }
          if (name.length > 80) { res.status(400).json({ ok: false, error: "שם הרשימה ארוך מדי" }); return; }
          const dup = await db.collection(LISTS).where("name", "==", name).limit(1).get();
          if (!dup.empty) { res.status(400).json({ ok: false, error: "כבר קיימת רשימה בשם הזה" }); return; }
          ref = db.collection(LISTS).doc();
          await ref.set({ name, count: 0, createdBy: adminEmail, createdAt: admin.firestore.FieldValue.serverTimestamp() });
        }

        const valid = new Map<string, string>();
        let invalid = 0;
        for (const c of contacts) {
          const email = normalizeEmail(c?.email);
          if (!isSendableEmail(email)) { invalid++; continue; }
          if (!valid.has(email)) valid.set(email, typeof c?.name === "string" ? c.name.trim().slice(0, 120) : "");
        }

        const entries = [...valid.entries()];
        for (let i = 0; i < entries.length; i += 400) {
          const batch = db.batch();
          for (const [email, name] of entries.slice(i, i + 400)) {
            batch.set(ref.collection("members").doc(unsubscribeDocId(email)), {
              email,
              ...(name ? { name } : {}),
              addedAt: admin.firestore.FieldValue.serverTimestamp(),
            }, { merge: true });
          }
          await batch.commit();
        }

        // מי שהקובץ מסמן כמסיר (למשל ייצוא מ-Resend): נכנס לרשימת ההסרות הכללית ויוצא מהרשימה —
        // כך לא יקבל דיוור משום רשימה או יריד, גם אם הועלה בעבר בלי הסימון
        const unsubEmails = [...new Set(unsubList.map(normalizeEmail).filter((e) => EMAIL_RE.test(e)))]
          .filter((e) => !valid.has(e));
        for (let i = 0; i < unsubEmails.length; i += 200) {
          const batch = db.batch();
          for (const email of unsubEmails.slice(i, i + 200)) {
            const id = unsubscribeDocId(email);
            batch.set(db.collection(UNSUBSCRIBES).doc(id), {
              email,
              reason: "import",
              unsubscribedAt: admin.firestore.FieldValue.serverTimestamp(),
            }, { merge: true });
            batch.delete(ref.collection("members").doc(id));
          }
          await batch.commit();
        }

        const count = (await ref.collection("members").count().get()).data().count;
        await ref.update({ count, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
        res.json({ ok: true, listId: ref.id, added: entries.length, invalid, unsubscribed: unsubEmails.length, count });
        return;
      }

      // ── הסרות ידניות: מי שביקש הסרה (בטלפון, במייל חוזר...) — לא יקבל דיוור משום יריד או רשימה ──
      if (body.action === "markUnsubscribed") {
        const raw = Array.isArray(body.emails) ? body.emails : [];
        if (raw.length > LIST_UPLOAD_MAX) { res.status(400).json({ ok: false, error: `עד ${LIST_UPLOAD_MAX} כתובות בכל פעם` }); return; }
        const normalized = raw.map(normalizeEmail).filter(Boolean);
        const valid = [...new Set(normalized.filter((e) => EMAIL_RE.test(e)))];
        const invalid = normalized.length - normalized.filter((e) => EMAIL_RE.test(e)).length;
        for (let i = 0; i < valid.length; i += 400) {
          const batch = db.batch();
          for (const email of valid.slice(i, i + 400)) {
            batch.set(db.collection(UNSUBSCRIBES).doc(unsubscribeDocId(email)), {
              email,
              reason: "manual",
              markedBy: adminEmail,
              unsubscribedAt: admin.firestore.FieldValue.serverTimestamp(),
            }, { merge: true });
          }
          await batch.commit();
        }
        res.json({ ok: true, marked: valid.length, invalid });
        return;
      }

      if (body.action === "unsubscribes") {
        const snap = await db.collection(UNSUBSCRIBES).get();
        const rows = snap.docs.map((d) => ({
          email: d.get("email") as string,
          reason: (d.get("reason") as string | undefined) ?? "link",
          at: d.get("unsubscribedAt")?.toMillis?.() ?? null,
        })).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
        res.json({ ok: true, unsubscribes: rows });
        return;
      }

      // ביטול הסרה (למשל אם סומן בטעות)
      if (body.action === "resubscribe") {
        const email = normalizeEmail(body.email);
        if (!email) { res.status(400).json({ ok: false, error: "חסרה כתובת" }); return; }
        await db.collection(UNSUBSCRIBES).doc(unsubscribeDocId(email)).delete();
        res.json({ ok: true });
        return;
      }

      // מוחק את הרשימה ואת כל אנשי הקשר שבה (לא נוגע בלידים של הירידים ולא ברשימת ההסרות)
      if (body.action === "deleteList") {
        if (!body.listId) { res.status(400).json({ ok: false, error: "חסר מזהה רשימה" }); return; }
        await db.recursiveDelete(db.collection(LISTS).doc(body.listId));
        res.json({ ok: true });
        return;
      }

      if (body.action === "prepare") {
        const fairs = (body.fairs ?? []).filter((f) => f in NEWSLETTER_FAIRS);
        if (!body.subject?.trim() || !body.html?.trim()) { res.status(400).json({ ok: false, error: "חסר נושא או תוכן" }); return; }
        const requestedLists = [...new Set((body.lists ?? []).filter((l) => typeof l === "string" && l))];
        const listDocs = requestedLists.length
          ? await db.getAll(...requestedLists.map((id) => db.collection(LISTS).doc(id)))
          : [];
        const lists = listDocs.filter((d) => d.exists);
        if (fairs.length === 0 && lists.length === 0) { res.status(400).json({ ok: false, error: "לא נבחר אף יריד או רשימה" }); return; }
        const { recipients, unsubscribedCount } = await collectRecipients(fairs, lists.map((d) => d.id));
        const ref = db.collection(CAMPAIGNS).doc();
        await ref.set({
          subject: body.subject.trim(),
          fromName: cleanFromName(body.fromName),
          html: body.html,
          fairs,
          lists: lists.map((d) => d.id),
          listNames: lists.map((d) => d.get("name")),
          origin,
          recipients,
          total: recipients.length,
          sentCount: 0,
          status: "ready",
          createdBy: adminEmail,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        res.json({ ok: true, campaignId: ref.id, total: recipients.length, unsubscribedCount });
        return;
      }

      if (body.action === "sendChunk") {
        if (!body.campaignId) { res.status(400).json({ ok: false, error: "חסר מזהה קמפיין" }); return; }
        const ref = db.collection(CAMPAIGNS).doc(body.campaignId);
        const snap = await ref.get();
        if (!snap.exists) { res.status(404).json({ ok: false, error: "קמפיין לא נמצא" }); return; }
        const c = snap.data() as { subject: string; fromName?: string; html: string; origin: string; recipients: string[]; sentCount: number; total: number };
        let sent = c.sentCount;
        const end = Math.min(c.total, sent + CHUNK_SIZE);
        while (sent < end) {
          const slice = c.recipients.slice(sent, Math.min(end, sent + RESEND_BATCH_SIZE));
          const sendable = slice.filter(isSendableEmail);
          // מפתח קבוע לכל קבוצה — אם קריאה נכשלה באמצע ונשלחת שוב, Resend לא ישלח פעמיים
          const skipped = slice.length - sendable.length
            + await sendSkippingInvalid(sendable, (email) => buildNewsletterMessage(c.origin, email, c.subject, c.html, snap.id, c.fromName), `${snap.id}-${sent}-v2`);
          sent += slice.length;
          await ref.update({
            ...(skipped > 0 ? { skippedCount: admin.firestore.FieldValue.increment(skipped) } : {}),
            sentCount: sent,
            status: sent >= c.total ? "sent" : "sending",
            ...(sent >= c.total ? { sentAt: admin.firestore.FieldValue.serverTimestamp() } : {}),
          });
        }
        res.json({ ok: true, sentCount: sent, total: c.total, done: sent >= c.total });
        return;
      }

      if (body.action === "history") {
        const snap = await db.collection(CAMPAIGNS).orderBy("createdAt", "desc").limit(15)
          .select("subject", "fromName", "total", "sentCount", "status", "createdAt", "fairs", "listNames").get();
        const stats = await Promise.all(snap.docs.map((d) => (d.get("sentCount") ?? 0) > 0 ? campaignStats(d.id) : {}));
        res.json({
          ok: true,
          campaigns: snap.docs.map((d, i) => ({
            id: d.id,
            subject: d.get("subject"),
            fromName: d.get("fromName") ?? "",
            total: d.get("total"),
            sentCount: d.get("sentCount"),
            status: d.get("status"),
            fairs: d.get("fairs"),
            listNames: d.get("listNames") ?? [],
            stats: stats[i],
            createdAt: d.get("createdAt")?.toMillis?.() ?? null,
          })),
        });
        return;
      }

      // פירוט לפי נמען: מי קיבל / פתח / הקליק / חזר (קריאה אחת לכל נמען שיש לו אירוע)
      if (body.action === "details") {
        if (!body.campaignId) { res.status(400).json({ ok: false, error: "חסר מזהה קמפיין" }); return; }
        const snap = await db.collection(CAMPAIGNS).doc(body.campaignId).collection("recipients").get();
        const ms = (v: unknown) => (v as admin.firestore.Timestamp | undefined)?.toMillis?.() ?? null;
        res.json({
          ok: true,
          recipients: snap.docs.map((d) => ({
            email: d.get("email"),
            delivered: ms(d.get("delivered")),
            opened: ms(d.get("opened")),
            clicked: ms(d.get("clicked")),
            bounced: ms(d.get("bounced")),
            complained: ms(d.get("complained")),
            unsubscribed: ms(d.get("unsubscribed")),
            openCount: d.get("openCount") ?? 0,
            clickCount: d.get("clickCount") ?? 0,
          })),
        });
        return;
      }

      res.status(400).json({ ok: false, error: "unknown action" });
    } catch (e) {
      console.error("[newsletter] error:", e);
      res.status(500).json({ ok: false, error: String(e instanceof Error ? e.message : e) });
    }
  });
});

// POST /api/unsubscribe?e=<email>&t=<token>  (גם הסרה בלחיצה אחת מתוך Gmail/Outlook)
export const unsubscribe = onRequest({ invoker: "public" }, (req, res) => {
  cors(req, res, async () => {
    if (req.method !== "POST") { res.status(405).send("Method Not Allowed"); return; }
    const body = (typeof req.body === "object" && req.body) ? req.body as { e?: string; t?: string; c?: string } : {};
    const email = normalizeEmail(req.query.e ?? body.e);
    const token = String(req.query.t ?? body.t ?? "");
    const campaignId = String(req.query.c ?? body.c ?? "");
    if (!email || !isValidUnsubscribeToken(email, token)) {
      res.status(400).json({ ok: false, error: "invalid_link" });
      return;
    }
    try {
      await db.collection(UNSUBSCRIBES).doc(unsubscribeDocId(email)).set({
        email,
        unsubscribedAt: admin.firestore.FieldValue.serverTimestamp(),
        ...(/^[A-Za-z0-9]{10,40}$/.test(campaignId) ? { campaignId } : {}),
      });
      // סטטיסטיקה: כמה הסירו את עצמם בעקבות הדיוור הזה
      if (/^[A-Za-z0-9]{10,40}$/.test(campaignId)) {
        try {
          await markCampaignEvent(campaignId, email, "unsubscribed");
        } catch (statsError) {
          console.error("[unsubscribe] stats error:", statsError);
        }
      }
      res.json({ ok: true });
    } catch (e) {
      console.error("[unsubscribe] error:", e);
      res.status(500).json({ ok: false, error: "server_error" });
    }
  });
});

// ─── מעקב: Webhook מ-Resend ─────────────────────────────────────────────────
// Resend שולח לכאן כל אירוע (נמסר / נפתח / הקליק / חזר / סומן כספאם) של מייל ששלחנו.
// לכל נמען בקמפיין נשמר מסמך ב-newsletter_campaigns/{id}/recipients/{hash},
// ובמסמך הקמפיין נשמרים מונים ייחודיים (stats.opened = כמה אנשים שונים פתחו).
// מי שחזר (bounce) או סימן כספאם — מוסר אוטומטית מהרשימה, כדי לשמור על המוניטין של הדומיין.

const RESEND_WEBHOOK_SECRET = process.env.RESEND_WEBHOOK_SECRET;
const TRACKED_EVENTS: Record<string, "delivered" | "opened" | "clicked" | "bounced" | "complained"> = {
  "email.delivered": "delivered",
  "email.opened": "opened",
  "email.clicked": "clicked",
  "email.bounced": "bounced",
  "email.complained": "complained",
};

// אימות חתימה (Resend משתמש ב-Svix): HMAC-SHA256 על "id.timestamp.body" עם הסוד אחרי "whsec_"
function verifyResendSignature(req: Request & { rawBody?: Buffer }) {
  if (!RESEND_WEBHOOK_SECRET || !req.rawBody) return false;
  const id = req.get("svix-id");
  const timestamp = req.get("svix-timestamp");
  const signatures = req.get("svix-signature");
  if (!id || !timestamp || !signatures) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 5 * 60) return false;
  const key = Buffer.from(RESEND_WEBHOOK_SECRET.replace(/^whsec_/, ""), "base64");
  const expected = Buffer.from(
    createHmac("sha256", key).update(`${id}.${timestamp}.${req.rawBody.toString("utf8")}`).digest("base64")
  );
  return signatures.split(" ").some((part) => {
    const sig = Buffer.from(part.split(",")[1] ?? "");
    return sig.length === expected.length && timingSafeEqual(sig, expected);
  });
}

function campaignTag(tags: unknown): string | undefined {
  if (Array.isArray(tags)) {
    return (tags as { name?: string; value?: string }[]).find((t) => t.name === "campaign")?.value;
  }
  if (tags && typeof tags === "object") return (tags as Record<string, string>).campaign;
  return undefined;
}

// רושם אירוע לנמען בקמפיין — כותבים רק למסמך של הנמען עצמו.
// (לא מעדכנים מונה משותף במסמך הקמפיין: מאות אירועים בו-זמנית על מסמך אחד מתנגשים ונכשלים.)
// הסטטיסטיקה נספרת מתוך מסמכי הנמענים — ראו campaignStats.
async function markCampaignEvent(campaignId: string, email: string, kind: string) {
  const recipientRef = db.collection(CAMPAIGNS).doc(campaignId).collection("recipients").doc(unsubscribeDocId(email));
  const update: Record<string, unknown> = { email, [kind]: admin.firestore.FieldValue.serverTimestamp() };
  if (kind === "opened") update.openCount = admin.firestore.FieldValue.increment(1);
  if (kind === "clicked") update.clickCount = admin.firestore.FieldValue.increment(1);
  await recipientRef.set(update, { merge: true });
}

const STAT_KINDS = ["delivered", "opened", "clicked", "bounced", "complained", "unsubscribed"] as const;

// ספירה ייחודית לכל סוג אירוע (שאילתת count — קריאה אחת לכל 1000 נמענים)
async function campaignStats(campaignId: string) {
  const col = db.collection(CAMPAIGNS).doc(campaignId).collection("recipients");
  const counts = await Promise.all(
    // כל שדה אירוע הוא חותמת זמן; ">= 1970" תופס רק מסמכים שבהם השדה קיים
    STAT_KINDS.map((k) => col.where(k, ">=", admin.firestore.Timestamp.fromMillis(0)).count().get().then((s) => s.data().count))
  );
  return Object.fromEntries(STAT_KINDS.map((k, i) => [k, counts[i]]));
}

// POST /api/resend-webhook
export const resendWebhook = onRequest({ invoker: "public" }, async (req, res) => {
  if (req.method !== "POST") { res.status(405).send("Method Not Allowed"); return; }
  if (!verifyResendSignature(req)) {
    console.warn("[resendWebhook] bad or missing signature");
    res.status(401).send("invalid signature");
    return;
  }
  const event = req.body as { type?: string; data?: { to?: string[] | string; tags?: unknown } };
  const kind = TRACKED_EVENTS[event.type ?? ""];
  const campaignId = campaignTag(event.data?.tags);
  const to = event.data?.to;
  const email = normalizeEmail(Array.isArray(to) ? to[0] : to);
  if (!kind || !campaignId || campaignId === "test" || !email) { res.json({ ok: true, ignored: true }); return; }

  try {
    await markCampaignEvent(campaignId, email, kind);
    const now = admin.firestore.FieldValue.serverTimestamp();

    if (kind === "bounced" || kind === "complained") {
      await db.collection(UNSUBSCRIBES).doc(unsubscribeDocId(email)).set({
        email,
        reason: kind,
        unsubscribedAt: now,
      }, { merge: true });
    }
    res.json({ ok: true });
  } catch (e) {
    console.error("[resendWebhook] error:", e);
    res.status(500).json({ ok: false });   // Resend ינסה שוב
  }
});

// ─── משחק קליקרים: מענה טלפוני (ימות המשיח) ───
import { handleClickerPhone } from "./clickerPhone";
export const clickerPhone = onRequest({ invoker: "public" }, (req, res) => {
  handleClickerPhone(req, res).catch((err) => {
    console.error("clickerPhone failed:", err);
    res.status(200).send("id_list_message=t-אירעה שגיאה נסו שוב&read=t-ממתינים=ans,no,1,1,30,No,yes,no");
  });
});
