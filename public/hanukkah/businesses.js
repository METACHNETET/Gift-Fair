// רשימת העסקים ביריד חנוכה – כל עסק הוא מתנה אחת שנופלת מהענן.
// id: מזהה קבוע לשמירת הלידים – לא לשנות אחרי שהיריד באוויר! אחרי כל שינוי ברשימה: node scripts/sync-hanukkah.mjs (מתוך Gift-Fair)
// raffle: הגרלה. 'all' – כל מי שמשאיר פרטים משתתף, ופרטיו עוברים לעסק (כתוב בהסכמה בטופס) | 'chosen' – רק מי שסימן את העסק
// name: שם העסק | gift: תיאור המתנה | logo: נתיב לקובץ לוגו בתיקייה logos (לא חובה)
// icon: אייקון סרוג של המתנה שנופלת מהענן (בתיקייה icons; בלי אייקון – קופסת מתנה רגילה)
// color: צבע העיגול עם האות הראשונה, כשאין לוגו
window.BUSINESSES = [
  { id: 'hk-gam-ani-yachol-likro-blocks', name: 'גם אני יכול לקרוא – רבקה ויסמן', gift: 'דפי תרגול', logo: 'logos/gam-ani-yachol-likro.webp', icon: 'icons/01-gam-ani-yachol-likro-blocks.webp', color: '#2b2f6b' },
  { id: 'hk-geesha-compass', name: 'גישה – אסטרטגיות רווחיות לעסקים', gift: 'כניסה למרחב השו"ת בעולם האסטרטגיות', logo: 'logos/geesha.webp', icon: 'icons/02-geesha-compass.webp', color: '#1f3b57' },
  { id: 'hk-pisgat-harahit-sofa', name: 'פסגת הרהיט', gift: '7 הטעויות שגורמות לבית להיראות לא יוקרתי', logo: 'logos/pisgat-harahit.webp', icon: 'icons/03-pisgat-harahit-sofa.webp', color: '#8a5a2b' },
  { id: 'hk-pesek-zman-mug', name: 'פסק זמן', gift: 'מאירים לבבות – מתכונים והפעלות לחנוכה', logo: 'logos/psak-zman.webp', icon: 'icons/04-pesek-zman-mug.webp', color: '#6b1f2b' },
  { id: 'hk-safra-tava-book', name: 'ספרא טבא', gift: 'הפוגה קסומה בקצב ובזמן שלך', logo: 'logos/safra-tava.webp', icon: 'icons/05-safra-tava-book.webp', color: '#5b2c6f' },
  { id: 'hk-albumit-album', name: 'אלבומיט', gift: 'איך להפוך כל תמונה לדף אלבום יוקרתי ב־2 דקות', logo: 'logos/albumit.webp', icon: 'icons/06-albumit-album.webp', color: '#2b2b2b' },
  { id: 'hk-merav-mintz-microphone', name: 'מירב מינץ סקול', gift: 'סרטון מרתק מאחורי הקלעים – מה קורה באולפן אחרי שסיימת לשיר!', logo: 'logos/merav-mintz-school.webp', icon: 'icons/07-merav-mintz-microphone.webp', color: '#c2185b' },
  { id: 'hk-ayala-cohen-heart-leaf', name: 'לצמוח מכל מצב – אילה כהן', gift: 'לצאת מספקות עצמיים ולעבור לתקשורת בטוחה ומשוחררת', logo: 'logos/ayala-cohen.webp', icon: 'icons/08-ayala-cohen-heart-leaf.webp', color: '#0f766e' },
  { id: 'hk-tova-chef-hat', name: 'שפית טובה ברונשטיין – גורמה ללא סודות', gift: 'חוברת מתכוני השפית וסודות מהמטבח במתנה!', logo: 'logos/tova-chef.webp', icon: 'icons/09-tova-chef-hat.webp', color: '#c2410c' },
  { id: 'hk-avanty', name: 'AVANTY – אתר לתיווך בגדי ערב', gift: 'קוד קופון yarid49 – 30% הנחה על פרסום באתר', logo: 'logos/avanty.webp', color: '#8b6f47' },
  { id: 'hk-schoolbase-speaker', name: 'בתי מנדלוביץ – הכשרה לאולפנים רווחיים', gift: 'חידון האזנה אינטראקטיבי שיגלה לך כמה חדה האוזן המוזיקלית שלך', logo: 'logos/schoolbase.webp', icon: 'icons/11-schoolbase-speaker.webp', color: '#1f2937' },
  { id: 'hk-erkat-kala-ring', name: 'ערכת כלה', gift: 'מגזין לקראתך – מושקע ויוקרתי, חובה לכל כלה', logo: 'logos/erkat-kala.webp', icon: 'icons/12-erkat-kala-ring.webp', color: '#b45309' },
  { id: 'hk-horizon-house-key', name: 'Horizon Group', gift: '5 הסודות של משפחות שמצליחות לרכוש נכס נוסף להשקעה', logo: 'logos/horizon-group.webp', icon: 'icons/13-horizon-house-key.webp', color: '#7e2a5a' },
  { id: 'hk-moriya-hayat-pencil-ruler', name: 'מוריה חייט – אדריכלות ועיצוב פנים', gift: 'המדריך שיחסוך לכם אלפי שקלים בשיפוץ – בלי טעויות יקרות', logo: 'logos/moriya-hayat.webp', icon: 'icons/14-moriya-hayat-pencil-ruler.webp', color: '#a17a2c' },
  { id: 'hk-legadel-birdhouse', name: 'לגדל – הורים גדלים ומגדלים', gift: 'משפטי הזהב – מה לא לומר ומה לומר במקום', logo: 'logos/legadel.webp', icon: 'icons/15-legadel-birdhouse.webp', color: '#3f6212' },
  { id: 'hk-niazof-lightbulb', name: 'אהבה שלווה הצלחה – מיכל ניאזוף', gift: 'המדריך ל"אינטליגנציה חיובית"', logo: 'logos/michal-niazof.webp', icon: 'icons/16-niazof-lightbulb.webp', color: '#be185d' },
  { id: 'hk-bama-ptucha-stage', name: 'במה פתוחה – מיכל אמרון', gift: 'מאחורי הקלעים של עולם הבמה', logo: 'logos/bama-ptucha.webp', icon: 'icons/17-bama-ptucha-stage.webp', color: '#1e1b4b' },
  { id: 'hk-dopa-headphones', name: 'דופה ADHD – לאה פרידרויצר', gift: 'פודקאסט "ADHD הסיפור שעוד לא סופר"', logo: 'logos/dopa-adhd.webp', icon: 'icons/18-dopa-headphones.webp', color: '#ea580c' },
  {
    id: 'hk-michal-vilman-sunrise',
    name: 'מיכל וילמן – אימהות מרגישה',
    gift: 'בואו נגלה את האור והמתיקות',
    giftDescription: 'פעילות מדליקה לכל המשפחה, שמלכדת את כולם עם חום, פרגון והמון יצירתיות וחן :) מומלץ מאד לשיפור חוסן, קשר ואהבה.',
    businessDescription: 'הנחיית סדנאות וליווי אימהות לריפוי קשרים, עם מומחיות לבעיות מורכבות בילדים',
    logo: 'logos/michal-vilman.webp',
    icon: 'icons/19-michal-vilman-sunrise.webp',
    color: '#9a6b4f'
  },
  { id: 'hk-yehudit-ohev-shalom-house-bank', name: 'יהודית אוהב שלום – יועצת מס', gift: 'מס הכנסה מחזיר כסף ששילמת לו?!', logo: 'logos/yehudit-ohev-shalom.webp', icon: 'icons/20-yehudit-ohev-shalom-house-bank.webp', color: '#d52431' },
  { id: 'hk-sheindi-wasserman-floor-lamp', name: 'שינדי וסרמן – עיצוב. איכות. חיים.', gift: 'לראות את הבית באור אחר', logo: 'logos/sheindi-wasserman.webp', icon: 'icons/21-sheindi-wasserman-floor-lamp.webp', color: '#1f2937' },
  { id: 'hk-nechama-kessler-prize-wheel', name: 'נחמה קסלר – שירותי מיקור חוץ', gift: 'גלגל המשימות והפינוקים לחנוכה', logo: 'logos/nechama-kessler.webp', icon: 'icons/22-nechama-kessler-prize-wheel.webp', color: '#dc2626' },
  { id: 'hk-tova-gershtenkorn-envelope', name: 'טובה גרשטנקורן – אימהות בטעם טוב', gift: 'מכתב אימהי ממך אל הילד שלך!', logo: 'logos/tova-gershtenkorn.webp', icon: 'icons/23-tova-gershtenkorn-envelope.webp', color: '#b45309' },
  { id: 'hk-etzlenu-babayit-tent', name: 'אצלנו בבית – בית חזק', gift: 'קייטנת חנוכה דיגיטלית ללא עלות', logo: 'logos/etzlenu-babayit.webp', icon: 'icons/24-etzlenu-babayit-tent.webp', color: '#7c3aed' },
  { id: 'hk-little-magic-crayons', name: "ליטל מג'יק", gift: 'חוברת 10 ציורים קסומים לחנוכה', logo: 'logos/smartgo.webp', icon: 'icons/25-little-magic-crayons.webp', color: '#4338ca' },
  { id: 'hk-yehudit-shteinberg-target', name: 'יהודית שטינברג – מומחית באימון קשב והדרכת הורים', gift: 'מדריך לבניית זהות חיובית', logo: 'logos/yehudit-shteinberg.webp', icon: 'icons/26-yehudit-shteinberg-target.webp', color: '#9d174d' },
  { id: 'hk-leatzmech-magazine', name: 'מגזין לעצמך', gift: 'מגזין טעימה', logo: 'logos/leatzmech.webp', icon: 'icons/27-leatzmech-magazine.webp', color: '#9f1239' },
  { id: 'hk-b-up-chat-bubble', name: 'בי אפ – רבקי צולק', gift: 'לקבל הודעות וואטסאפ בלי להיות בוואטסאפ', logo: 'logos/b-up.webp', icon: 'icons/28-b-up-chat-bubble.webp', color: '#16a34a' },
  { id: 'hk-leybedik-guitar', name: 'מכון לייבעדיק', gift: 'ללמוד לנגן שיר ב־8 דקות', logo: 'logos/leybedik.webp', icon: 'icons/29-leybedik-guitar.webp', color: '#a16207' },
  { id: 'hk-bemaster-rocket', name: 'בימאסטר', gift: 'המדריך להגדלת ההכנסה בהוראה – "ההוראה שלך שווה יותר"', logo: 'logos/bemaster.webp', icon: 'icons/30-bemaster-rocket.webp', color: '#104066' },
  { id: 'hk-us-benefits-passport', name: 'U.S. Benefits', gift: 'המדריך לבדיקת כדאיות לאזרחות אמריקאית לילדים שלך', logo: 'logos/us-benefits.webp', icon: 'icons/31-us-benefits-passport.webp', color: '#1d4ed8' },
  { id: 'hk-heny-fisher-moon-star', name: 'הני פישר – אמא, לילה, תינוק – כאן זה קורה יחד!', gift: '"אמא, לילה, תינוק" – מה את צריכה לעשות עכשיו כדי ליהנות מלילה טוב יחד עם התינוק, בהתאם לדפוסי השינה שלכם', logo: 'logos/heny-fisher.webp', icon: 'icons/32-heny-fisher-moon-star.webp', color: '#1e3a8a' },
  { id: 'hk-shari-katan-map', name: 'שרי קטן', gift: 'מפת הניווט שתעצור את מעגל הגאות והשפל ותביא יציבות לעסק שלך', logo: '/b2bfair/logos/b2b-15.png', icon: 'icons/shari-katan-map.svg', color: '#d81818' },
  // חסויות והגרלות
  { id: 'hk-olam-male-cards', name: 'עולם מלא', gift: 'אבחון קלפי היגדים, פענוח ראשוני של סגנון האישיות של הבת, ללא עלות', logo: 'logos/olam-male.webp', icon: 'icons/37-olam-male-cards.webp', color: '#1b5a2e' },
  { id: 'hk-pitchei-or-palette', name: 'פתחי אור', gift: 'אבחון הצבעים – מה הצבע שלך מגלה עלייך?', logo: 'logos/pitchei-or.webp', icon: 'icons/38-pitchei-or-palette.webp', color: '#1f2f7a' },
  { id: 'hk-mischakod-scoreboard', name: 'משחקוד', gift: 'לוח דיגיטלי לניהול משחקי תחרות בחנוכה – כל תוכנית שתעשו בערב לביבות תקבל שדרוג: יותר מתח, יותר קצב ויותר התלהבות! תוכנה פשוטה להפעלה, שעובדת ישירות במחשב, ללא צורך בחיבור לאינטרנט', logo: 'logos/mischakod.webp', icon: 'icons/39-mischakod-scoreboard.webp', color: '#0369a1' },
  { id: 'hk-sara-segal-bingo', name: 'שרה סגל', gift: 'משחק שווה לערב לביבות – בינגו לביבות', logo: 'logos/sara-segal-2.webp', icon: 'icons/40-sara-segal-bingo.webp', color: '#8a6f5a' },
  { id: 'hk-kivun-bathrobe', raffle: 'all', name: 'ספיישל', gift: 'הגרלה: חלוק בשווי 700 ₪', logo: 'logos/kivun-special.webp', icon: 'icons/34-kivun-bathrobe.webp', color: '#c1755c' },
  { id: 'hk-shutaf-chacham-puzzle', name: 'שותף חכם – בת שבע פולק', gift: 'השתתפות באתגר – 1000 ש"ח מתנה לעובד אוטומטי חכם', logo: 'logos/shutaf-chacham.webp', icon: 'icons/35-shutaf-chacham-puzzle.webp', color: '#1e3a5f' },
  { id: 'hk-egozim-walnuts', raffle: 'chosen', name: 'קייטרינג אגוזים', gift: 'הגרלה: ארוחה בשווי 1,500 ₪', logo: 'logos/egozim.webp', icon: 'icons/36-egozim-walnuts.webp', color: '#7c4a1e' },
];
