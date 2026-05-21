const BG     = "#F0D9B5";
const BORDER = "#8B7355";
const SHADOW = "rgba(59,42,26,0.25)";

export default function SpeechBubble({ message }) {
  if (!message) return null;

  return (
    <div
      className="animate-fade-in"
      style={{ position: "relative", marginBottom: 10 }}
    >
      <div style={{
        background:  BG,
        border:      `2px solid ${BORDER}`,
        padding:     "6px 10px",
        fontSize:    11,
        lineHeight:  1.5,
        color:       "#3B2A1A",
        fontFamily:  "'Galmuri11', monospace",
        boxShadow:   `3px 3px 0 ${SHADOW}`,
      }}>
        {message}
      </div>

      {/* Pixel stepped tail */}
      <div style={{
        position: "absolute", bottom: -5, left: 14,
        width: 4, height: 4,
        background: BORDER,
        boxShadow: `4px 4px 0 ${BORDER}, 8px 8px 0 ${BORDER}`,
      }} />
      <div style={{
        position: "absolute", bottom: -3, left: 15,
        width: 2, height: 2,
        background: BG,
        boxShadow: `4px 4px 0 ${BG}`,
      }} />
    </div>
  );
}
