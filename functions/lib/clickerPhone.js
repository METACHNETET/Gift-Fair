"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleClickerPhone = handleClickerPhone;
const firestore_1 = require("firebase-admin/firestore");
const DB_ID = "ai-studio-10ff2116-000a-4102-9efd-29cf72c00f86";
const KEY = process.env.CLICKER_PHONE_KEY || "";
// בטקסט להקראה אסור להשתמש בתווים שיש להם משמעות בפקודות של ימות המשיח
function say(text) {
    return "t-" + text.replace(/[.,\-=&|"'\n\r]/g, " ").replace(/\s+/g, " ").trim();
}
function msg(...parts) {
    return "id_list_message=" + parts.map(say).join(".");
}
// לכל בקשת הקשה שם משתנה חדש (p<זמן> / a<זמן>), כדי שימות המשיח תמיד תבקש הקשה חדשה
// ולא תשתמש בערך קודם. בצד השרת לוקחים תמיד את המשתנה האחרון.
function readPin(prompt) {
    return `read=${say(prompt)}=p${Date.now()},yes,4,4,15,No,yes,no`;
}
function readAns(prompt) {
    return `read=${say(prompt)}=a${Date.now()},yes,1,1,30,No,yes,no`;
}
function latest(p, prefix) {
    const re = prefix === "p" ? /^p(\d+)$/ : /^a(\d+)$/;
    let best = null;
    for (const [k, v] of Object.entries(p)) {
        const m = re.exec(k);
        if (m && (!best || Number(m[1]) > best.n))
            best = { n: Number(m[1]), val: v.trim() };
    }
    return best ? best.val : null;
}
const HANGUP = "go_to_folder=hangup";
async function handleClickerPhone(req, res) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r;
    const p = {};
    for (const src of [req.query, req.body]) {
        if (src && typeof src === "object") {
            for (const [k, v] of Object.entries(src))
                if (typeof v === "string")
                    p[k] = v;
        }
    }
    res.set("Content-Type", "text/plain; charset=utf-8");
    const send = (...cmds) => res.status(200).send(cmds.join("&"));
    if (!KEY || p.key !== KEY) {
        res.status(403).send("forbidden");
        return;
    }
    if (p.hangup === "yes") {
        send("");
        return;
    }
    const phone = (p.ApiPhone || "").replace(/\D/g, "");
    if (phone.length < 7) {
        send(msg("לא ניתן לזהות את מספר הטלפון", "יש להתקשר ממספר מזוהה"), HANGUP);
        return;
    }
    const pid = "tel" + phone;
    const db = (0, firestore_1.getFirestore)(DB_ID);
    const callId = (p.ApiCallId || "").replace(/[^\w-]/g, "").slice(0, 100);
    const callRef = callId ? db.collection("clicker_phone_calls").doc(callId) : null;
    const ans = latest(p, "a");
    let pin = latest(p, "p");
    // ─── שלב ההצטרפות: עדיין לא התבקשה תשובה בשיחה הזו ───
    if (ans === null) {
        if (pin === null) {
            send(readPin("ברוכים הבאים לחידון הקישו את קוד המשחק שמופיע על המסך"));
            return;
        }
        if (!/^\d{4}$/.test(pin)) {
            send(readPin("הקישו את קוד המשחק בן ארבע הספרות"));
            return;
        }
        const gameRef = db.collection("clicker_games").doc(pin);
        const snap = await gameRef.get();
        if (!snap.exists) {
            send(readPin("הקוד שגוי הקישו שוב את קוד המשחק"));
            return;
        }
        const playerRef = gameRef.collection("players").doc(pid);
        if (!(await playerRef.get()).exists) {
            const saved = await db.collection("clicker_phone_names").doc(phone).get();
            const name = (saved.exists && ((_a = saved.data()) === null || _a === void 0 ? void 0 : _a.name)) || `טלפון ${phone.slice(-4)}`;
            await playerRef.set({ name, joinedAt: firestore_1.FieldValue.serverTimestamp(), phone: true });
        }
        // שומרים את הקוד לשיחה, למקרה שימות המשיח לא שולחת שוב משתנים קודמים
        if (callRef)
            await callRef.set({ pin, at: firestore_1.FieldValue.serverTimestamp() });
        if (snap.data().status === "ended") {
            send(msg("החידון הזה כבר הסתיים"), HANGUP);
            return;
        }
        send(msg("נכנסתם לחידון", "כשעולה שאלה על המסך הקישו את מספר התשובה", "אפשר להישאר על הקו לאורך כל החידון"), readAns("ממתינים לשאלה"));
        return;
    }
    // ─── שלב המשחק ───
    if (pin === null || !/^\d{4}$/.test(pin)) {
        pin = callRef ? ((_c = (_b = (await callRef.get()).data()) === null || _b === void 0 ? void 0 : _b.pin) !== null && _c !== void 0 ? _c : null) : null;
    }
    if (!pin) {
        send(readPin("הקישו את קוד המשחק"));
        return;
    }
    const gameRef = db.collection("clicker_games").doc(pin);
    const snap = await gameRef.get();
    if (!snap.exists) {
        send(msg("המשחק לא נמצא"), HANGUP);
        return;
    }
    const game = snap.data();
    const pressed = /^\d$/.test(ans) ? ans : null; // ריק / None = לא הקישו בזמן
    const myScore = (_f = (_e = (_d = game.scores) === null || _d === void 0 ? void 0 : _d[pid]) === null || _e === void 0 ? void 0 : _e.score) !== null && _f !== void 0 ? _f : 0;
    if (game.status === "ended") {
        const ranks = Object.entries((_g = game.scores) !== null && _g !== void 0 ? _g : {}).sort((a, b) => b[1].score - a[1].score);
        const place = ranks.findIndex(([id]) => id === pid) + 1;
        send(msg("החידון הסתיים", ...(place > 0 ? [`הגעתם למקום ${place} מתוך ${ranks.length}`] : []), `הניקוד שלכם ${myScore}`, "תודה שהשתתפתם"), HANGUP);
        return;
    }
    // לא הקישו בזמן ההמתנה — ממשיכים לחכות בשקט
    if (!pressed) {
        send(readAns(game.status === "question" ? "הקישו את מספר התשובה" : "ממתינים"));
        return;
    }
    if (game.status === "lobby") {
        send(msg("החידון עוד לא התחיל"), readAns("ממתינים לשאלה"));
        return;
    }
    if (game.status === "reveal") {
        const a = await gameRef.collection("answers").doc(`${game.qIndex}_${pid}`).get();
        const parts = [];
        if (!a.exists)
            parts.push("לא עניתם על השאלה הזו");
        else if (((_h = a.data()) === null || _h === void 0 ? void 0 : _h.choice) === game.correct)
            parts.push("צדקתם");
        else
            parts.push(`לא נכון התשובה הנכונה היא ${((_j = game.correct) !== null && _j !== void 0 ? _j : 0) + 1}`);
        parts.push(`הניקוד שלכם ${myScore}`);
        send(msg(...parts), readAns("ממתינים לשאלה הבאה"));
        return;
    }
    // status === "question"
    const n = (_l = (_k = game.current) === null || _k === void 0 ? void 0 : _k.options.length) !== null && _l !== void 0 ? _l : 0;
    const choice = Number(pressed) - 1;
    if (choice < 0 || choice >= n) {
        send(readAns(`הקישו מספר בין 1 ל ${n}`));
        return;
    }
    const started = (_o = (_m = game.startedAt) === null || _m === void 0 ? void 0 : _m.toMillis()) !== null && _o !== void 0 ? _o : 0;
    const seconds = (_q = (_p = game.current) === null || _p === void 0 ? void 0 : _p.seconds) !== null && _q !== void 0 ? _q : 20;
    if (Date.now() > started + (seconds + 3) * 1000) {
        send(msg("הזמן לשאלה הזו נגמר"), readAns("ממתינים לשאלה הבאה"));
        return;
    }
    const player = await gameRef.collection("players").doc(pid).get();
    const name = ((_r = player.data()) === null || _r === void 0 ? void 0 : _r.name) || `טלפון ${phone.slice(-4)}`;
    try {
        await gameRef.collection("answers").doc(`${game.qIndex}_${pid}`).create({
            playerId: pid,
            name,
            qIndex: game.qIndex,
            choice,
            at: firestore_1.FieldValue.serverTimestamp(),
        });
    }
    catch (_s) {
        send(msg("כבר עניתם על השאלה הזו"), readAns("ממתינים לשאלה הבאה"));
        return;
    }
    send(msg(`התשובה ${choice + 1} נקלטה`), readAns("ממתינים לשאלה הבאה"));
}
//# sourceMappingURL=clickerPhone.js.map