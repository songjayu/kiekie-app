"use client";
import { useState, useEffect, useRef } from "react";
import SpeechBubble from "./SpeechBubble";

const TIME_BG = {
  morning:   "/backgrounds/bg_dawn.png",
  afternoon: "/backgrounds/bg_day.png",
  evening:   "/backgrounds/bg_evening.png",
  latenight: "/backgrounds/bg_night.png",
};

function getTimeBg(activityTime) {
  const top = activityTime.reduce((a, b) => (a.value >= b.value ? a : b));
  return TIME_BG[top.id] ?? "/backgrounds/bg_day.png";
}

const SPARKLE_CHARS  = ["✦", "✧", "★"];
const SPARKLE_COLORS = ["#f4d03f", "#4ecdc4", "#ff9eb5"];

function makeParticles() {
  const n = 3 + Math.floor(Math.random() * 3); // 3–5
  return Array.from({ length: n }, (_, i) => ({
    id: i,
    symbol: SPARKLE_CHARS [Math.floor(Math.random() * SPARKLE_CHARS.length)],
    color:  SPARKLE_COLORS[Math.floor(Math.random() * SPARKLE_COLORS.length)],
    left: 15 + Math.random() * 70, // % within character wrapper
    top:  10 + Math.random() * 60,
    dx: Math.round((Math.random() - 0.5) * 50), // travel distance px
    dy: Math.round(-(15 + Math.random() * 35)),
  }));
}

export default function Device({ character, message, messageKey, activityTime }) {
  const timeBgSrc = getTimeBg(activityTime);

  // displayedChar lags behind `character` prop during exit animation
  const [displayedChar, setDisplayedChar] = useState(character);
  // "idle" | "exit" | "enter"
  const [phase,     setPhase    ] = useState("idle");
  const [particles, setParticles] = useState([]);
  const isFirst = useRef(true);

  useEffect(() => {
    // Skip initial mount — no animation on first render
    if (isFirst.current) { isFirst.current = false; return; }

    // Step 1+2: flash + bounce-up exit animation
    setPhase("exit");

    // Step 3+4: swap character → sparkles + enter animation
    const t1 = setTimeout(() => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      setDisplayedChar({ ...character });
      setPhase("enter");
      setParticles(makeParticles());
    }, 250);

    // Phase back to idle after enter finishes
    const t2 = setTimeout(() => { setPhase("idle"); }, 480);

    // Clear particles after sparkle duration
    const t3 = setTimeout(() => { setParticles([]); }, 750);

    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  // character.age / gender are the meaningful deps; the object identity changes every render
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character.age, character.gender]);

  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      height: "100%",
    }}>

      <div style={{ position: "relative", flex: 1, minHeight: 0 }}>

        {/* Anchor: fixes container width to room_bg's aspect ratio */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/backgrounds/room_bg.png"
          alt="" aria-hidden="true"
          style={{ height: "100%", width: "auto", display: "block", visibility: "hidden" }}
        />

        {/* Layer 1 (z:1): room background */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/backgrounds/room_bg.png" alt=""
          style={{
            position: "absolute", inset: 0,
            width: "100%", height: "100%",
            objectFit: "cover", imageRendering: "pixelated", zIndex: 1,
          }}
        />

        {/* Layer 2 (z:2): window / time-of-day bg */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={timeBgSrc} src={timeBgSrc} alt=""
          style={{
            position: "absolute",
            top: "8%", left: "3%",
            width: "43%", height: "43%",
            objectFit: "cover", imageRendering: "pixelated", zIndex: 2,
          }}
        />

        {/* Layer 3 (z:3): character wrapper — handles positioning
            Inner img handles animation via CSS class             */}
        <div style={{
          position: "absolute",
          bottom: "5%", left: "50%",
          transform: "translateX(-50%)",
          height: "75%",
          zIndex: 3,
        }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/characters/cookie_${displayedChar.age}${displayedChar.gender}.png`}
            alt={`${displayedChar.age}대 ${displayedChar.gender === "m" ? "남성" : "여성"} 캐릭터`}
            className={
              phase === "exit"  ? "char-exit"  :
              phase === "enter" ? "char-enter" : ""
            }
            style={{ height: "100%", width: "auto", imageRendering: "pixelated", display: "block" }}
          />

          {/* Sparkle particles — absolutely inside the character wrapper */}
          {particles.map(p => (
            <span
              key={p.id}
              style={{
                position: "absolute",
                left: `${p.left}%`,
                top:  `${p.top}%`,
                color: p.color,
                fontSize: 14,
                fontFamily: "sans-serif",
                lineHeight: 1,
                pointerEvents: "none",
                zIndex: 10,
                "--p-dx": `${p.dx}px`,
                "--p-dy": `${p.dy}px`,
                animation: "particlePop 0.5s ease-out forwards",
              }}
            >
              {p.symbol}
            </span>
          ))}
        </div>

        {/* Speech bubble — top of screen, z:20 */}
        {message && (
          <div style={{
            position: "absolute",
            top: "5%", left: "50%",
            transform: "translateX(-50%)",
            width: "85%", zIndex: 20,
          }}>
            <SpeechBubble key={messageKey} message={message} />
          </div>
        )}
      </div>

      {/* Text below scene — follows displayedChar for consistency */}
      <div style={{
        textAlign: "center", marginTop: 8, flexShrink: 0,
        fontFamily: "'Galmuri11', monospace",
      }}>
        <p style={{ fontSize: 13, fontWeight: 700, color: "#3B2A1A", letterSpacing: "0.12em" }}>
          {character.name}
        </p>
        <p style={{ fontSize: 9, color: "#8B7355", marginTop: 3, letterSpacing: "0.06em" }}>
          {displayedChar.age}대 · {displayedChar.gender === "m" ? "남성형" : "여성형"}
        </p>
      </div>
    </div>
  );
}
