import { useState } from "react";
import PlatformerApp from "./platformer/App.jsx";

// המשחק עצמו מפותח ב-B2BFAIR/platformer-app; כאן הוא רק עטוף בתוך היריד.
// כל ה-CSS שלו ממוסגר תחת .b2b-platformer כדי שלא ידלוף לשאר הירידים.
export default function B2BFairGame() {
  // היריד נסגר (30.11.2026): הודעה בכניסה, המשחק נשאר פתוח למשחק בלבד.
  const [showClosedNotice, setShowClosedNotice] = useState(true);

  return (
    <div
      className="b2b-platformer"
      style={{
        position: "fixed",
        inset: 0,
        overflow: "hidden",
        overscrollBehavior: "none",
        fontFamily: "'Heebo', system-ui, 'Segoe UI', Roboto, sans-serif",
        background: "#0d0a12",
        color: "#f4efe6",
        userSelect: "none",
        touchAction: "none",
      }}
    >
      <PlatformerApp />

      {showClosedNotice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="b2b-closed-title"
          dir="rtl"
          onKeyDown={(e) => e.stopPropagation()}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
            background: "rgba(8, 6, 12, 0.78)",
            backdropFilter: "blur(4px)",
          }}
        >
          <div
            style={{
              width: "min(440px, 100%)",
              background: "#1a1424",
              border: "1px solid rgba(244, 239, 230, 0.15)",
              borderRadius: 20,
              padding: "32px 28px 26px",
              textAlign: "center",
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.5)",
            }}
          >
            <div style={{ fontSize: 48, lineHeight: 1, marginBottom: 14 }}>🎉</div>
            <h2
              id="b2b-closed-title"
              style={{ margin: "0 0 14px", fontSize: 26, fontWeight: 800, color: "#ffd36b" }}
            >
              היריד נסגר בהצלחה!
            </h2>
            <p style={{ margin: "0 0 8px", fontSize: 17, lineHeight: 1.6 }}>
              תודה לכל מי שהשתתפה ביריד B2B.
            </p>
            <p style={{ margin: "0 0 8px", fontSize: 17, lineHeight: 1.6 }}>
              אפשר להמשיך לשחק בשביל הכיף,
              <br />
              אבל כבר לא מקבלים מתנות.
            </p>
            <p style={{ margin: "0 0 24px", fontSize: 17, lineHeight: 1.6, fontWeight: 700 }}>
              להתראות בירידים הבאים! 👋
            </p>
            <button
              type="button"
              autoFocus
              onClick={() => setShowClosedNotice(false)}
              style={{
                width: "100%",
                padding: "14px 20px",
                fontSize: 18,
                fontWeight: 700,
                fontFamily: "inherit",
                color: "#1a1424",
                background: "#ffd36b",
                border: "none",
                borderRadius: 12,
                cursor: "pointer",
              }}
            >
              להמשיך לשחק
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
