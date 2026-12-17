"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildHanukkahMail = buildHanukkahMail;
exports.saveHanukkahLead = saveHanukkahLead;
// יריד חנוכה: שמירת ליד + מייל אישור. נקרא מתוך saveFinale (POST /api/finale עם fair: "hanukkah").
const crypto_1 = require("crypto");
const firestore_1 = require("firebase-admin/firestore");
const hanukkahBusinesses_1 = require("./hanukkahBusinesses");
const esc = (v) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
// בלי השם שהוקלד: כך אי אפשר לשלוח דרכנו טקסט חופשי לכתובת זרה
function buildHanukkahMail(chosen) {
    const gifts = chosen.filter((b) => !b.raffle);
    // הגרלת "all" – כל מי שנרשם; הגרלת "chosen" – רק מי שסימן את העסק
    const raffles = hanukkahBusinesses_1.HANUKKAH_BUSINESSES.filter((b) => b.raffle === "all" || (b.raffle && chosen.some((c) => c.id === b.id)));
    const giftText = (b) => b.gift.replace(/^הגרלה: /, "");
    const GIFTS_TITLE = 'בע"ה בימים הקרובים העסקים ישלחו לכאן את מה שבחרת:';
    const RAFFLES_TITLE = "🏆 נכנסת להגרלות:";
    const section = (title, list) => !list.length ? "" :
        `<p style="margin:0 0 14px;font-weight:700">${title}</p><ul style="padding:0 18px 0 0;margin:0 0 18px">${list.map((b) => `<li style="margin:0 0 10px"><strong>${esc(b.name)}</strong><br>${esc(giftText(b))}</li>`).join("")}</ul>`;
    const textSection = (title, list) => !list.length ? "" :
        `${title}\n${list.map((b) => `• ${b.name}: ${giftText(b)}`).join("\n")}\n\n`;
    return {
        subject: gifts.length ? "🕎 המתנות שבחרת ביריד חנוכה" : "🕎 נרשמת להגרלה ביריד חנוכה",
        html: `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.6;color:#3a2a1a;background:#fffaf0;max-width:520px;margin:0 auto;border-radius:20px;overflow:hidden;border:1px solid #f0e0c0">
<div style="background:#1b3a6b;padding:28px;text-align:center"><div style="font-size:44px">🕎</div><h1 style="margin:0;color:#ffd86b;font-size:24px">הבחירה שלך נשמרה!</h1></div>
<div style="padding:24px 28px">${section(GIFTS_TITLE, gifts)}${section(RAFFLES_TITLE, raffles)}<p>חנוכה שמח ומואר!</p></div></div>`,
        text: `הבחירה שלך נשמרה!\n\n${textSection(GIFTS_TITLE, gifts)}${textSection(RAFFLES_TITLE, raffles)}חנוכה שמח ומואר!`,
    };
}
async function saveHanukkahLead(body, { db, isEmail, sendMail }) {
    const name = str(body.name, 80);
    const email = str(body.email, 200).toLowerCase();
    const ids = new Set(Array.isArray(body.shopIds) ? body.shopIds : []);
    const chosen = hanukkahBusinesses_1.HANUKKAH_BUSINESSES.filter((b) => ids.has(b.id) && b.raffle !== "all");
    // השם לא חובה, וגם מתנה לא חובה (בבקשת המשתמשת, 3.12): מי שלא בחרה מתנה נכנסת להגרלת "all"
    if (!isEmail(email) || body.consent !== true) {
        return { status: 400, json: { ok: false, error: "invalid" } };
    }
    // מסמך אחד לכל מייל: משחק חוזר מוסיף מתנות ולא יוצר ליד כפול
    const ref = db.collection("fairs/hanukkah/finale_leads")
        .doc((0, crypto_1.createHash)("sha256").update(email).digest("hex").slice(0, 32));
    let prev;
    let readOk = true;
    try {
        prev = (await ref.get()).data();
    }
    catch (e) {
        readOk = false; // מכסת הקריאות נגמרה – שומרים בכל זאת
        console.error("[hanukkah] read failed, saving anyway:", e);
    }
    const now = firestore_1.FieldValue.serverTimestamp();
    const refParam = str(body.ref, 80);
    await ref.set(Object.assign(Object.assign(Object.assign(Object.assign({}, (name ? { name } : {})), { email, marketingConsent: true, stage: "final", 
        // עסק עם הגרלת "all" (ספיישל) מקבל את כל הנרשמים – לפי ההסכמה שבטופס
        shopIds: firestore_1.FieldValue.arrayUnion(...hanukkahBusinesses_1.HANUKKAH_BUSINESSES.filter((b) => b.raffle === "all" || chosen.includes(b)).map((b) => b.id)), caughtCount: Math.max(0, Math.min(hanukkahBusinesses_1.HANUKKAH_BUSINESSES.length, Math.floor(Number(body.caughtCount)) || 0)), updatedAt: now }), (prev ? {} : { claimedAt: now })), (refParam && !(prev === null || prev === void 0 ? void 0 : prev.ref) ? { ref: refParam } : {})), { merge: true });
    // מייל אחד לכל כתובת, כדי שאי אפשר יהיה להציף מישהו במיילים
    let mailed = !!(prev === null || prev === void 0 ? void 0 : prev.mailedAt);
    if (!mailed && readOk) {
        try {
            await sendMail(email, buildHanukkahMail(chosen));
            mailed = true;
            await ref.set({ mailedAt: now }, { merge: true });
        }
        catch (e) {
            console.error("[hanukkah] email error:", e);
        }
    }
    return { status: 200, json: { ok: true, fair: "hanukkah", mailed, returning: !!prev } };
}
//# sourceMappingURL=hanukkah.js.map