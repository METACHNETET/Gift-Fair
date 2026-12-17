// כל הפרמטרים של המשחק במקום אחד — קל לכוונן בלי לחפש בקוד
import { BUSINESSES } from './businesses'

// --- עולם ופיזיקה ---
export const GRAVITY = 2200 // px/s^2
export const JUMP_VELOCITY = 960 // px/s
export const MOVE_SPEED = 440 // px/s
export const CLIMB_SPEED = 420 // px/s, מהירות טיפוס על סולם/מדרגות
// שוליים נוספים משני צדי הסולם לצורך תפיסה (עלייה/ירידה) — כדי שלא תידרש
// יישור פיקסל-מושלם עם הגרפיקה כדי לתפוס אותו
export const LADDER_GRAB_MARGIN = 26
// שוליים נוספים לגבולות המצלמה האופקיים כדי שתגית לוגו של מפתח שיושב קרוב
// לקצה העולם (ימין/שמאל) לעולם לא תיחתך על ידי קצה המסך כשהמצלמה מגיעה לסוף
export const CAMERA_EDGE_MARGIN = 70
// --- תחושת קפיצה בסגנון מריו ---
// עזיבת מקש הקפיצה בזמן עלייה חותכת את המהירות — לחיצה קצרה = קפיצה נמוכה
export const JUMP_CUT_MULTIPLIER = 0.45
// אפשר עדיין לקפוץ זמן קצר אחרי שירדת מקצה הרצפה
export const COYOTE_TIME_MS = 100
// לחיצה על קפיצה רגע לפני הנחיתה נזכרת ומתבצעת בנחיתה
export const JUMP_BUFFER_MS = 130
// ריבאונד אחרי דריכה על אויב: רגיל / כשמחזיקים את מקש הקפיצה
export const STOMP_BOUNCE = 0.62
export const STOMP_BOUNCE_HELD = 0.95
// הרובוט קטן ב-50% מהמקור (היה 40x56) — הקפיצה (GRAVITY/JUMP_VELOCITY למעלה)
// נשארת בדיוק אותו דבר, אז היא מרגישה חזקה יותר ביחס לגודל הדמות הקטן יותר
export const PLAYER_WIDTH = 20
export const PLAYER_HEIGHT = 28

// --- משחק ---
export const ROUND_SECONDS = 90
// בונוס זמן חד-פעמי לכל סיבוב כשמגיעים לקומה העליונה — שם נאספות הכי מעט מתנות
export const TOP_FLOOR_BONUS_SECONDS = 15
// ניקוד: מתנה מקופסה שווה יותר (צריך לגלות אותה), ובקומה העליונה הכול כפול
export const GIFT_POINTS = 100
export const BOX_GIFT_POINTS = 200
export const TOP_FLOOR_POINTS_MULTIPLIER = 2
export const TOTAL_KEYS = Math.min(BUSINESSES.length, 31) // מפתח לכל עסק (יש 31 משבצות: 30 + משבצת נוספת בקומה העליונה)

// --- רקע: ספרייה רחבה עם שלוש קומות ---
import libraryBackground from './assets/magnific__2d-sideview-platform-game-level-background-crossse__76353.png'
export const BACKGROUND_IMAGE_URL = libraryBackground

// שומרים על יחס המקור 2:1 ומגדילים מספיק כדי לכסות גם מסכים רחבים.
export const IMAGE_RENDER_WIDTH = Math.max(
  window.innerWidth,
  window.innerHeight * 2
)
export const IMAGE_RENDER_HEIGHT = Math.round(IMAGE_RENDER_WIDTH / 2)

export const WORLD_WIDTH = IMAGE_RENDER_WIDTH
export const WORLD_HEIGHT = IMAGE_RENDER_HEIGHT

// הזום מחושב כך שבגובה המסך רואים תמיד בדיוק קומה אחת (שליש מגובה העולם) —
// יחסי לגודל המסך בפועל, אותו עולם בדיוק, רק מוצג גדול יותר. מגלים אזורים
// נוספים תוך כדי תנועה כי בכל רגע רואים רק חלק מהעולם.
export const FLOORS_VISIBLE_PER_SCREEN = 1

// --- גבהי הרצפות לפי פסי הקומות המצוירים ברקע ---
const FLOOR_1_RATIO = 210 / 587
const FLOOR_2_RATIO = 382 / 587
const FLOOR_1_Y = Math.round(IMAGE_RENDER_HEIGHT * FLOOR_1_RATIO)
const FLOOR_2_Y = Math.round(IMAGE_RENDER_HEIGHT * FLOOR_2_RATIO)
export const GROUND_Y = Math.round(IMAGE_RENDER_HEIGHT * 0.96)

// Gift details can be connected to the fair spreadsheet when its data is available.
// רשימת העסקים והמתנות של היריד (מקובץ שנוצר מגיליון התגובות של העסקים).
// הסדר מעורבב בכל טעינת דף — הוא קובע באיזו קומה/משבצת כל עסק יושב ואת הסדר
// ברשימת הבחירה בסוף, כך שאף עסק לא תקוע קבוע בקומה העליונה (שמגיעים אליה פחות).
// ערבוב פעם אחת לטעינה (ולא לכל סיבוב) כי "שחקו שוב" ממשיך עם המפתחות שכבר נאספו.
function shuffled(items) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
export const COURSES = shuffled(BUSINESSES)

// מקומות קבועים: id של עסק -> אינדקס משבצת ב-keySlots (0-9 קומה עליונה, 10-19 אמצעית,
// 20-29 קרקע, משמאל לימין). שרלין — השלט השלישי משמאל בקומת הקרקע (קומה 1).
const PINNED_SLOTS = { 'b2b-18': 22 }

// --- בניית הרמה: שלוש קומות המחוברות בסולמות ---
function buildLevel() {
  const platforms = [
    { x: 0, y: FLOOR_1_Y, width: IMAGE_RENDER_WIDTH, height: 18 },
    { x: 0, y: FLOOR_2_Y, width: IMAGE_RENDER_WIDTH, height: 18 },
    { x: 0, y: GROUND_Y, width: IMAGE_RENDER_WIDTH, height: 40 },
  ]

  const ladders = [
    // הסולמות תואמים לסולמות המצוירים ברקע.
    {
      x: Math.round(IMAGE_RENDER_WIDTH * 0.56),
      width: 40,
      topY: FLOOR_1_Y,
      bottomY: FLOOR_2_Y,
    },
    {
      x: Math.round(IMAGE_RENDER_WIDTH * 0.21),
      width: 40,
      topY: FLOOR_2_Y,
      bottomY: GROUND_Y,
    },
  ]

  // xPositions מוזזות קצת במקומות שבהם הן היו נופלות ממש על סולם (0.56 בין
  // קומה 1 לקומה 2, 0.21 בין קומה 2 לקרקע) — כדי שלא יהיה מפתח/עסק על המדרגות
  const floorSlots = [
    {
      floorY: FLOOR_1_Y,
      xPositions: [0.06, 0.15, 0.24, 0.33, 0.42, 0.51, 0.64, 0.69, 0.78, 0.88],
      jumps: [0, 42, 0, 64, 28, 0, 52, 0, 36, 0],
    },
    {
      floorY: FLOOR_2_Y,
      xPositions: [0.05, 0.14, 0.28, 0.32, 0.41, 0.5, 0.64, 0.68, 0.77, 0.88],
      jumps: [0, 56, 24, 0, 72, 0, 40, 0, 60, 0],
    },
    {
      floorY: GROUND_Y,
      // 0.345 (היה 0.32) — מרווח לשלט המוגדל של שרלין שמקובעת ב-0.28 (משבצת 22)
      xPositions: [0.05, 0.14, 0.28, 0.345, 0.41, 0.5, 0.59, 0.68, 0.77, 0.88],
      jumps: [0, 36, 0, 68, 0, 48, 0, 72, 28, 0],
    },
  ]

  // Ten keys per floor, with raised keys that require a jump to collect.
  // גובה הקפיצות מוקטן לפי גובה המסך: כשהדמות עומדת על הרצפה, המצלמה רואה
  // רק חצי קומה מעליה — בלי ההקטנה הלוגואים הגבוהים יצאו מהמסך במסכים נמוכים
  const KEY_BASE_OFFSET = 88 // המרחק מהרצפה לראש מפתח רגיל (44 + 44)
  const LOGO_TOP_MARGIN = 24 // מקום לתגית הלוגו שבולטת מעל המפתח + מרווח
  const maxJump = Math.max(...floorSlots.flatMap(({ jumps }) => jumps))
  const spaceAboveKey =
    IMAGE_RENDER_HEIGHT / 6 - PLAYER_HEIGHT / 2 - KEY_BASE_OFFSET - LOGO_TOP_MARGIN
  const jumpScale = Math.max(0, Math.min(0.6, spaceAboveKey / maxJump))
  const keySlots = [
    ...floorSlots.flatMap(({ floorY, xPositions, jumps }) =>
      xPositions.map((x, index) => ({
        x,
        y: floorY - 44 - Math.round(jumps[index] * jumpScale),
        floorY,
      }))
    ),
    // משבצת 31 (אינדקס 30) — בקומה העליונה, בין הסולם (0.56) למפתח שב-0.64.
    // נוספה בסוף הרשימה כדי שאינדקסי המשבצות הקיימות (PINNED_SLOTS, קופסאות) לא יזוזו
    { x: 0.6, y: FLOOR_1_Y - 44, floorY: FLOOR_1_Y },
  ]

  // יש 31 משבצות; כשיש פחות עסקים, המפתחות מתפזרים באופן שווה על כל הקומות
  const usedSlotIndexes = Array.from({ length: TOTAL_KEYS }, (_, i) =>
    Math.min(keySlots.length - 1, Math.round((i * keySlots.length) / TOTAL_KEYS))
  )
  // עסקים עם מקום קבוע (לא מוגרל): מחליפים מקום ב-COURSES עם מי שהוגרל למשבצת שלהם
  for (const [courseId, slotIndex] of Object.entries(PINNED_SLOTS)) {
    const from = COURSES.findIndex((course) => course.id === courseId)
    const to = usedSlotIndexes.indexOf(slotIndex)
    if (from >= 0 && to >= 0) [COURSES[from], COURSES[to]] = [COURSES[to], COURSES[from]]
  }
  // --- עסקים מובלטים (featured ב-businesses.js): שלט מוגדל ---
  // שלט מוגדל צריך מקום: עסק מובלט שהוגרל למשבצת צפופה (שכן באותה קומה במרחק
  // קטן מ-0.06) או למשבצת שמוסתרת בקופסת מתנה — מוחלף עם עסק רגיל שהוגרל
  // למשבצת מרווחת. הבחירה בין המשבצות המרווחות אקראית, כך שעדיין אין מקום קבוע.
  const giftBoxSlotIndexes = [2, 7, 13, 17, 20, 26]
  const pinnedIds = new Set(Object.keys(PINNED_SLOTS))
  const isRoomy = (slotIndex) =>
    !giftBoxSlotIndexes.includes(slotIndex) &&
    !usedSlotIndexes.some(
      (other) =>
        other !== slotIndex &&
        keySlots[other].floorY === keySlots[slotIndex].floorY &&
        Math.abs(keySlots[other].x - keySlots[slotIndex].x) < 0.06
    )
  COURSES.forEach((course, i) => {
    if (!course.featured || pinnedIds.has(course.id) || isRoomy(usedSlotIndexes[i])) return
    const candidates = COURSES.map((c, j) => j).filter(
      (j) => !COURSES[j].featured && !pinnedIds.has(COURSES[j].id) && isRoomy(usedSlotIndexes[j])
    )
    if (candidates.length === 0) return
    const j = candidates[Math.floor(Math.random() * candidates.length)]
    ;[COURSES[i], COURSES[j]] = [COURSES[j], COURSES[i]]
  })

  const courseBySlot = new Map(usedSlotIndexes.map((slotIndex, i) => [slotIndex, COURSES[i]]))

  // --- קופסאות מתנה (כמו קוביות "?" במריו): מכה מלמטה מקפיצה מפתח ---
  // כל קופסה מחביאה את המפתח של המשבצת שמתחתיה (אינדקס ב-keySlots).
  // קופסה שאין מתחתיה מפתח (כי יש פחות עסקים ממשבצות) לא נבנית.
  const GIFT_BOX_SIZE = 40
  const GIFT_BOX_GAP_ABOVE_FLOOR = 130 // המרחק מהרצפה לתחתית הקופסה
  const floorYBySlotIndex = (index) => keySlots[index].floorY
  const giftBoxes = giftBoxSlotIndexes
    .filter((slotIndex) => courseBySlot.has(slotIndex))
    .map((slotIndex) => ({
      id: `box-${slotIndex}`,
      keyId: `key-${courseBySlot.get(slotIndex).id}`,
      x: Math.round(IMAGE_RENDER_WIDTH * keySlots[slotIndex].x) - GIFT_BOX_SIZE / 2,
      y: floorYBySlotIndex(slotIndex) - GIFT_BOX_GAP_ABOVE_FLOOR - GIFT_BOX_SIZE,
      floorY: floorYBySlotIndex(slotIndex),
      width: GIFT_BOX_SIZE,
      height: GIFT_BOX_SIZE,
    }))
  const keyIdsInBoxes = new Set(giftBoxes.map((box) => box.keyId))

  const keys = usedSlotIndexes.map((slotIndex) => {
    const slot = keySlots[slotIndex]
    const course = courseBySlot.get(slotIndex)
    return {
      id: `key-${course.id}`,
      courseId: course.id,
      gift: course,
      x: Math.round(IMAGE_RENDER_WIDTH * slot.x) - 16,
      y: slot.y - 44,
      floorY: floorYBySlotIndex(slotIndex),
      inBox: keyIdsInBoxes.has(`key-${course.id}`),
    }
  })

  // --- מדפים צפים בין הקומות: עולים עליהם מלמטה, ⬇ מפיל מהם ---
  // המדפים ממורכזים ברווח שבין שתי משבצות מפתחות, כדי שלא יכסו מפתח מלמעלה
  // (מפתח נאסף בנחיתה עליו — מדף מעליו היה תופס את הדמות קודם)
  // גובה המדף: 40% מהמרחק בין הקומות, ולא יותר מ-150px — הקפיצה המלאה מגיעה
  // לכ-209px, כך שגם במסכים גדולים (שבהם העולם גדל) נשאר מרווח לעלות עליו
  const SHELF_WIDTH = 90
  const SHELF_MAX_RISE = 150
  const shelf = (centerRatio, upperFloorY, lowerFloorY) => ({
    x: Math.round(IMAGE_RENDER_WIDTH * centerRatio) - SHELF_WIDTH / 2,
    y: lowerFloorY - Math.round(Math.min((lowerFloorY - upperFloorY) * 0.4, SHELF_MAX_RISE)),
    width: SHELF_WIDTH,
    height: 14,
    kind: 'shelf',
  })
  platforms.push(
    shelf(0.455, FLOOR_2_Y, GROUND_Y),
    shelf(0.825, FLOOR_2_Y, GROUND_Y),
    shelf(0.185, FLOOR_1_Y, FLOOR_2_Y),
    shelf(0.825, FLOOR_1_Y, FLOOR_2_Y)
  )

  // --- מעלית זכוכית שעולה ויורדת בין כל הקומות, עם עצירה בכל קומה ---
  const elevator = {
    x: Math.round(IMAGE_RENDER_WIDTH * 0.92),
    width: 96,
    height: 14,
    topY: FLOOR_1_Y,
    bottomY: GROUND_Y,
    stops: [GROUND_Y, FLOOR_2_Y, FLOOR_1_Y], // מלמטה למעלה
    speed: 110, // px/s
    pauseMs: 900, // עצירה בכל קומה כדי שיהיה קל לעלות/לרדת
  }

  // --- דלתות סודיות (כמו הצינורות במריו): ⬇ מול דלת מעביר לדלת השנייה ---
  const DOOR_WIDTH = 54
  const DOOR_HEIGHT = 84
  // הדלתות ממורכזות בין שתי משבצות מפתחות (0.05/0.14 בקרקע, 0.78/0.88 למעלה) —
  // דלת צמודה למפתח גרמה ל-⬇ ליד המפתח לשגר את הרובוט לדלת השנייה
  const doors = [
    {
      id: 'door-ground',
      x: Math.round(IMAGE_RENDER_WIDTH * 0.095) - DOOR_WIDTH / 2,
      y: GROUND_Y - DOOR_HEIGHT,
      targetId: 'door-top',
    },
    {
      id: 'door-top',
      x: Math.round(IMAGE_RENDER_WIDTH * 0.83) - DOOR_WIDTH / 2,
      y: FLOOR_1_Y - DOOR_HEIGHT,
      targetId: 'door-ground',
    },
  ].map((door) => ({ ...door, width: DOOR_WIDTH, height: DOOR_HEIGHT }))

  return { platforms, ladders, keys, giftBoxes, elevator, doors }
}

export const LEVEL = buildLevel()
