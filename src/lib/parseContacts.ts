// קורא קובץ רשימת תפוצה (CSV / TXT, כולל ייצוא מ-Excel בשמירה כ-CSV) ומחזיר אנשי קשר.
// אם יש שורת כותרת עם עמודת מייל (email / אימייל / מייל / דוא"ל) — משתמשים בה, וגם בעמודת שם אם יש.
// אם אין כותרת — מחפשים בכל שורה את התא הראשון שנראה כמו כתובת מייל.

export type ParsedContact = { email: string; name?: string };
export type ParseResult = {
  contacts: ParsedContact[];
  unsubscribed: string[];   // שורות שמסומנות כמי שהסירו את עצמם (למשל ייצוא מ-Resend)
  totalRows: number;
  invalidRows: number;
  duplicates: number;
};

const EMAIL_RE = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
const EMAIL_HEADERS = ["email", "e-mail", "mail", "אימייל", "מייל", 'דוא"ל', "דואל", "כתובת מייל", "כתובת אימייל"];
const NAME_HEADERS = ["name", "full name", "full_name", "first_name", "firstname", "first name", "שם", "שם מלא", "שם פרטי"];
const LAST_NAME_HEADERS = ["last_name", "lastname", "last name", "שם משפחה"];
const UNSUB_HEADERS = ["unsubscribed", "unsubscribe", "הוסר", "הסיר", "הסרה"];
const TRUTHY = ["true", "1", "yes", "y", "כן", "v", "✓"];

function detectDelimiter(firstLine: string) {
  const counts = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length] as const);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 1 ? counts[0][0] : ",";
}

// מפרק CSV עם תמיכה במרכאות ("שם, עם פסיק")
function parseRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell); cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

const clean = (s: string | undefined) => (s ?? "").trim().replace(/^mailto:/i, "");

export function parseContacts(rawText: string): ParseResult {
  const text = rawText.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const rows = parseRows(text, detectDelimiter(firstLine));
  if (rows.length === 0) return { contacts: [], unsubscribed: [], totalRows: 0, invalidRows: 0, duplicates: 0 };

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const emailCol = header.findIndex((h) => EMAIL_HEADERS.includes(h));
  const nameCol = header.findIndex((h) => NAME_HEADERS.includes(h));
  const lastNameCol = header.findIndex((h) => LAST_NAME_HEADERS.includes(h));
  const unsubCol = header.findIndex((h) => UNSUB_HEADERS.includes(h));
  const hasHeader = emailCol !== -1 || !rows[0].some((c) => EMAIL_RE.test(clean(c).toLowerCase()));
  const body = hasHeader ? rows.slice(1) : rows;

  const seen = new Set<string>();
  const unsubSet = new Set<string>();
  const contacts: ParsedContact[] = [];
  let invalidRows = 0;
  let duplicates = 0;

  for (const row of body) {
    let email = "";
    if (emailCol !== -1) {
      email = clean(row[emailCol]).toLowerCase();
    } else {
      const found = row.map((c) => clean(c).toLowerCase()).find((c) => EMAIL_RE.test(c));
      email = found ?? "";
    }
    if (!EMAIL_RE.test(email)) { invalidRows++; continue; }
    // מי שמסומן כמסיר — לא נכנס לרשימה (גם אם הכתובת מופיעה שוב בלי סימון)
    if (unsubCol !== -1 && TRUTHY.includes((row[unsubCol] ?? "").trim().toLowerCase())) {
      unsubSet.add(email);
      continue;
    }
    if (seen.has(email)) { duplicates++; continue; }
    seen.add(email);
    const first = nameCol !== -1 ? (row[nameCol] ?? "").trim() : "";
    const last = lastNameCol !== -1 ? (row[lastNameCol] ?? "").trim() : "";
    const name = [first, last].filter(Boolean).join(" ");
    contacts.push(name ? { email, name } : { email });
  }

  return {
    contacts: contacts.filter((c) => !unsubSet.has(c.email)),
    unsubscribed: [...unsubSet],
    totalRows: body.length,
    invalidRows,
    duplicates,
  };
}
