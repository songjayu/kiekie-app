const SLOTS = 20;

export default function SpectrumBar({ label, leftLabel, rightLabel, value, baseValue }) {
  const thumbIdx = Math.round(((value + 100) / 200) * (SLOTS - 1));
  const delta    = baseValue !== undefined ? value - baseValue : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{
          fontSize: 11, color: "#3B2A1A",
          fontFamily: "'Galmuri11', monospace",
        }}>
          {label}
        </span>
        {delta !== 0 && (
          <span style={{
            fontSize: 9, fontWeight: 700,
            fontFamily: "'Galmuri11', monospace",
            color: delta > 0 ? "#22c55e" : "#ef4444",
          }}>
            {`(${delta > 0 ? "+" : ""}${delta})`}
          </span>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{
          width: 44, flexShrink: 0, textAlign: "right",
          fontSize: 9, color: "#8B7355",
          fontFamily: "'Galmuri11', monospace",
          lineHeight: 1.2,
        }}>
          {leftLabel}
        </span>

        <div style={{ display: "flex", gap: 2, flex: 1 }}>
          {Array.from({ length: SLOTS }, (_, i) => (
            <div key={i} style={{
              flex: 1, height: 10,
              background: i === thumbIdx ? "#D97706" : "#D4C0A0",
              transition: "background 0.5s ease",
            }} />
          ))}
        </div>

        <span style={{
          width: 44, flexShrink: 0,
          fontSize: 9, color: "#8B7355",
          fontFamily: "'Galmuri11', monospace",
          lineHeight: 1.2,
        }}>
          {rightLabel}
        </span>
      </div>
    </div>
  );
}
