const BLOCKS = 10;

export default function AttributeBar({ label, value, baseValue, color = "#0D9488" }) {
  const filled = Math.round(value / BLOCKS);
  const delta  = baseValue !== undefined ? value - baseValue : 0;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{
        width: 62, flexShrink: 0,
        fontSize: 11, color: "#3B2A1A",
        fontFamily: "'Galmuri11', monospace",
        lineHeight: 1.2,
      }}>
        {label}
      </span>

      <div style={{ display: "flex", gap: 2, flex: 1 }}>
        {Array.from({ length: BLOCKS }, (_, i) => (
          <div key={i} style={{
            flex: 1, height: 10,
            background:  i < filled ? color : "#D4C0A0",
            transition: "background 0.4s ease",
          }} />
        ))}
      </div>

      <div style={{
        flexShrink: 0,
        display: "flex", alignItems: "center", gap: 2,
        justifyContent: "flex-end",
        minWidth: 48,
        fontFamily: "'Galmuri11', monospace",
        fontVariantNumeric: "tabular-nums",
      }}>
        <span style={{ fontSize: 10, color: "#8B7355" }}>{value}%</span>
        {delta !== 0 && (
          <span style={{
            fontSize: 9, fontWeight: 700,
            color: delta > 0 ? "#22c55e" : "#ef4444",
          }}>
            {`(${delta > 0 ? "+" : ""}${delta})`}
          </span>
        )}
      </div>
    </div>
  );
}
