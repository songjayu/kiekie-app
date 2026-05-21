import { cookieTypeLabel } from "@/data/dummy";

const IMPACT_LABELS = {
  gender: '성별성향', spending: '소비수준', relationship: '관계상태',
  travel: '여행', gaming: '게임', health: '건강/운동', finance: '재테크',
  selfdev: '자기계발', pet: '반려동물', interior: '인테리어',
  morning: '오전활동', afternoon: '오후활동', evening: '저녁활동', night: '심야활동',
};

const TAG = {
  advertising: { color: "#DC2626", border: "1px solid #DC2626", background: "rgba(220,38,38,0.1)"   }, // 광고 - 빨강
  analytics:   { color: "#B45309", border: "1px solid #B45309", background: "rgba(180,83,9,0.1)"    }, // 분석 - 주황갈색
  tracking:    { color: "#EA580C", border: "1px solid #EA580C", background: "rgba(234,88,12,0.1)"   }, // 추적 - 주황
  suspicious:  { color: "#6B7280", border: "1px solid #6B7280", background: "rgba(107,114,128,0.1)" }, // 의심 - 회색
  general:     { color: "#16A34A", border: "1px solid #16A34A", background: "rgba(22,163,74,0.1)"   }, // 일반 - 초록
  functional:  { color: "#0D9488", border: "1px solid #0D9488", background: "rgba(13,148,136,0.1)"  },
  necessary:   { color: "#7C6B5A", border: "1px solid #7C6B5A", background: "rgba(124,107,90,0.1)"  },
};
const FALLBACK_TAG = { color: "#7C6B5A", border: "1px solid #7C6B5A", background: "rgba(124,107,90,0.1)" };

export default function CookieList({ cookies, onDelete }) {
  if (cookies.length === 0) {
    return (
      <p style={{
        textAlign: "center", color: "#8B7355", fontSize: 11,
        fontFamily: "'Galmuri11', monospace", padding: "20px 0",
      }}>
        모든 쿠키가 삭제되었어요.
      </p>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {cookies.map((cookie) => (
        <div
          key={cookie.id}
          style={{
            display: "flex", alignItems: "flex-start",
            justifyContent: "space-between", gap: 10,
            background: "#EDD9AA",
            border: "1px solid #C8A87A",
            boxShadow: "2px 2px 0 rgba(59,42,26,0.15)",
            padding: "7px 10px",
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <span style={{
                fontFamily: "'Galmuri11', monospace",
                fontSize: 12, fontWeight: 700, color: "#3B2A1A",
              }}>
                {cookie.name}
              </span>
              <span style={{
                fontFamily: "'Galmuri11', monospace",
                fontSize: 9, padding: "1px 5px", fontWeight: 600,
                ...(TAG[cookie.type] ?? FALLBACK_TAG),
              }}>
                {cookieTypeLabel[cookie.type] ?? cookie.type}
              </span>
            </div>
            <p style={{
              fontFamily: "'Galmuri11', monospace",
              fontSize: 10, color: "#8B7355", marginTop: 2,
            }}>
              {cookie.domain}&nbsp;·&nbsp;{cookie.expiry}
            </p>
            <p style={{
              fontFamily: "'Galmuri11', monospace",
              fontSize: 10, color: "#9B7E5A", marginTop: 1,
            }}>
              {cookie.description}
            </p>
            {cookie.impact && Object.keys(cookie.impact).length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 3, marginTop: 4 }}>
                {Object.keys(cookie.impact).map(attr => IMPACT_LABELS[attr] && (
                  <span
                    key={attr}
                    style={{
                      fontFamily: "'Galmuri11', monospace",
                      fontSize: 8, padding: "1px 4px",
                      color: "#7C6B5A",
                      background: "rgba(124,107,90,0.12)",
                      border: "1px solid rgba(124,107,90,0.35)",
                    }}
                  >
                    {IMPACT_LABELS[attr]}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => onDelete(cookie.id)}
            className="pixel-btn"
            style={{
              flexShrink: 0, marginTop: 2,
              fontFamily: "'Galmuri11', monospace",
              fontSize: 10, padding: "3px 8px",
              background: "#EF4444",
              border: "2px solid #B91C1C",
              color: "#FFF5F5",
              cursor: "pointer",
              boxShadow: "2px 2px 0 rgba(127,29,29,0.5)",
              lineHeight: 1.4,
            }}
          >
            삭제
          </button>
        </div>
      ))}
    </div>
  );
}
