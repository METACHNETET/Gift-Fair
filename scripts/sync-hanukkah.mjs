// מעתיק את רשימת עסקי יריד חנוכה (businesses.js של המשחק) לשרת ולדף הניהול.
// לא מעתיק את המשחק עצמו.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const local = path.join(root, "public/hanukkah/businesses.js");
const src = fs.existsSync(local) ? local : path.join(root, "../Gift-Fair-hanukkah/public/hanukkah/businesses.js");
const win = {};
new Function("window", fs.readFileSync(src, "utf8"))(win);
const list = win.BUSINESSES.map(({ id, name, gift, raffle }) => ({ id, name, gift, raffle }));
if (list.some(b => !b.id) || new Set(list.map(b => b.id)).size !== list.length) throw new Error("חסר id או שיש id כפול");
const out = "// נוצר אוטומטית על ידי scripts/sync-hanukkah.mjs – לא לערוך ידנית\n" +
  `export const HANUKKAH_BUSINESSES: { id: string; name: string; gift: string; raffle?: "all" | "chosen" }[] = ${JSON.stringify(list, null, 2)};\n`;
for (const f of ["functions/src/hanukkahBusinesses.ts", "src/games/hanukkah/businesses.ts"]) {
  fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
  fs.writeFileSync(path.join(root, f), out);
}
console.log(`${list.length} businesses synced`);
