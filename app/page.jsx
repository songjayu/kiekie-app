"use client";
import { useState, useCallback, useEffect, useRef } from "react";
import Device from "@/components/Device";
import SpectrumBar from "@/components/SpectrumBar";
import AttributeBar from "@/components/AttributeBar";
import CookieList from "@/components/CookieList";
import {
  initialCharacter,
  initialCookies,
  speechMessages,
} from "@/data/dummy";

/* ─── Pipeline statuses ────────────────────────────────────────────────────
   LOADING        : pipeline running, spinner shown in center column
   NO_EXTENSION   : chrome API absent → full-screen
   EXTENSION_ERROR: sendMessage failed/timed out → main UI + dummy fallback
   NO_COOKIES     : extension returned 0 cookies → main UI + dummy fallback
   ANALYZE_ERROR  : /api/analyze returned error → full-screen + retry
   SUCCESS        : GPT result applied, real cookies shown
───────────────────────────────────────────────────────────────────────────── */

const DEFAULT_BUBBLES = [
  '오늘도 여기 왔구나...',
  '뭔가 찾고 있는 것 같은데...',
  '이번엔 뭘 하려고?',
  '패턴이 보여...',
  '알고 있었어, 올 줄.',
];

const CACHE_KEY = 'kiekie_analysis_cache';
const CACHE_TTL = 86400000; // 24 hours

/* ── Scores that mirror the dummy data initial state (0-100 scale) ── */
const INITIAL_SCORES = {
  gender:       35,  // from spec value -30 → -30/2 + 50
  spending:     60,  // from spec value 20 → 20/2 + 50
  relationship: 25,  // from spec value -50 → -50/2 + 50
  travel:       65,
  gaming:       28,
  health:       72,
  finance:      45,
  selfdev:      58,
  pet:          20,
  interior:     80,
  age:          30,
  timeSlots: { morning: 25, afternoon: 70, evening: 85, night: 60 },
};

/* API 0-100 → spectrum bar -100~100 */
const toSpec = (v) => Math.round((v - 50) * 2);

/* Cookie type from extension priority + trackerReason */
function mapCookieType(c) {
  if (c.priority === 2) return "suspicious";
  if (c.priority === 3) return "general";
  const reason = (c.trackerReason || "").toLowerCase();
  if (reason.includes("advertising")) return "advertising";
  if (reason.includes("analytics"))   return "analytics";
  return "tracking";
}

/* Derive UI attribute arrays from a scores object */
function scoresToUIAttrs(s) {
  return {
    spectrumAttrs: [
      { id: "gender_tendency", label: "성별 성향", leftLabel: "남성",   rightLabel: "여성",      value: toSpec(s.gender)       },
      { id: "spending",        label: "소비 수준", leftLabel: "절약형", rightLabel: "소비형",    value: toSpec(s.spending)     },
      { id: "relationship",    label: "관계 상태", leftLabel: "솔로",   rightLabel: "커플/가족", value: toSpec(s.relationship) },
    ],
    barAttrs: [
      { id: "travel",     label: "여행 관심", value: s.travel     },
      { id: "gaming",     label: "게이머",   value: s.gaming     },
      { id: "health",     label: "건강/운동", value: s.health     },
      { id: "investment", label: "재테크",   value: s.finance    },
      { id: "selfdev",    label: "자기계발", value: s.selfdev    },
      { id: "pets",       label: "반려동물", value: s.pet        },
      { id: "interior",   label: "인테리어", value: s.interior   },
    ],
    activityTime: [
      { id: "morning",   label: "오전", value: s.timeSlots.morning   },
      { id: "afternoon", label: "오후", value: s.timeSlots.afternoon },
      { id: "evening",   label: "저녁", value: s.timeSlots.evening   },
      { id: "latenight", label: "심야", value: s.timeSlots.night     },
    ],
  };
}

/* Apply a cookie's impact to current scores (subtracts, clamps 0-100) */
function applyImpact(scores, impact) {
  const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
  const timeSlotKeys = new Set(["morning", "afternoon", "evening", "night"]);
  const next = { ...scores, timeSlots: { ...scores.timeSlots } };
  for (const [key, val] of Object.entries(impact)) {
    if (timeSlotKeys.has(key)) {
      next.timeSlots[key] = clamp((next.timeSlots[key] ?? 50) - val);
    } else if (key in next && key !== "age" && key !== "timeSlots") {
      next[key] = clamp((next[key] ?? 50) - val);
    }
  }
  return next;
}

/* Promise that rejects after `ms` milliseconds */
function withTimeout(promise, ms) {
  let id;
  const timeout = new Promise((_, reject) => {
    id = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(id));
}

/* postMessage bridge — Extension ID 없이 content.js 경유 통신 */
function sendToExtension(message) {
  return new Promise((resolve, reject) => {
    console.log('sendToExtension 시작:', message);

    const timeout = setTimeout(() => {
      console.log('타임아웃 발생!');
      window.removeEventListener('message', handler);
      reject(new Error('확장프로그램 연결 실패'));
    }, 5000);

    function handler(event) {
      console.log('메시지 수신:', event.data);
      if (event.data?.type !== 'KIEKIE_RESPONSE') return;
      clearTimeout(timeout);
      window.removeEventListener('message', handler);
      resolve(event.data.payload);
    }

    window.addEventListener('message', handler);
    window.postMessage({ type: 'KIEKIE_REQUEST', payload: message }, '*');
  });
}

/* ── Palette ── */
const C = {
  bg:     "#F5E6C8",
  accent: "#0D9488",
  yellow: "#D97706",
  dim:    "#8B7355",
  text:   "#3B2A1A",
};
const FONT = { fontFamily: "'Galmuri11', monospace" };

/* ════════════════════════════════════════════════════════════════════════════
   Small reusable components
════════════════════════════════════════════════════════════════════════════ */

function SectionTitle({ children }) {
  return (
    <p style={{
      ...FONT, fontSize: 9, letterSpacing: "0.2em", textTransform: "uppercase",
      fontWeight: 700, color: C.accent, marginBottom: 12,
    }}>
      {children}
    </p>
  );
}

function ActionBtn({ onClick, disabled, bg, textColor, border, shadow, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="pixel-btn"
      style={{
        ...FONT, fontSize: 10, padding: "4px 10px",
        background: bg, color: textColor,
        border: `2px solid ${border}`,
        boxShadow: `2px 2px 0 ${shadow}`,
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.45 : 1,
        pointerEvents: disabled ? "none" : "auto",
        lineHeight: 1.4,
      }}
    >
      {children}
    </button>
  );
}

/* Bottom-right status badge */
function StatusBadge({ status, currentCount, totalCount, onRetry }) {
  let text;
  if      (status === "LOADING")         text = "⏳ 분석 중...";
  else if (status === "SUCCESS")         text = `🟢 실제 데이터 · ${currentCount}개 분석\n(전체 ${totalCount}개 중)`;
  else if (status === "EXTENSION_ERROR") text = "⚠️ 확장프로그램 연결 실패";
  else if (status === "NO_COOKIES")      text = "🍪 수집된 쿠키가 없습니다";
  else return null;

  return (
    <div style={{
      position: "fixed", bottom: 268, right: 16,
      background: "rgba(59,42,26,0.88)", color: "#F5E6C8",
      ...FONT, fontSize: 9, padding: "4px 10px",
      letterSpacing: "0.05em", zIndex: 200,
      boxShadow: "2px 2px 0 rgba(59,42,26,0.3)",
      userSelect: "none", whiteSpace: "pre-line",
      display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4,
    }}>
      <span>{text}</span>
      {status === "EXTENSION_ERROR" && onRetry && (
        <button
          onClick={onRetry}
          className="pixel-btn"
          style={{
            ...FONT, fontSize: 9, padding: "2px 8px",
            background: "#D4B896", color: C.text,
            border: "1px solid #8B5E3C",
            boxShadow: "1px 1px 0 #5C3D1E",
            cursor: "pointer",
          }}
        >
          재시도
        </button>
      )}
    </div>
  );
}

/* Full-screen status / error screen */
function StatusScreen({ icon, title, subtitle, onRetry }) {
  return (
    <div style={{
      height: "100vh",
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      background: C.bg,
      backgroundImage: "radial-gradient(rgba(139,94,53,0.1) 1.5px, transparent 1.5px)",
      backgroundSize: "16px 16px",
      ...FONT, gap: 16, padding: "0 48px", textAlign: "center",
    }}>
      <span style={{ fontSize: 40, lineHeight: 1 }}>{icon}</span>
      <p style={{ fontSize: 14, fontWeight: 700, color: C.text, lineHeight: 1.6, whiteSpace: "pre-line" }}>
        {title}
      </p>
      {subtitle && (
        <p style={{ fontSize: 11, color: C.dim, lineHeight: 1.6, whiteSpace: "pre-line" }}>
          {subtitle}
        </p>
      )}
      {onRetry && (
        <button
          onClick={onRetry}
          className="pixel-btn"
          style={{
            ...FONT, marginTop: 8,
            fontSize: 11, padding: "6px 20px",
            background: "#D4B896", color: C.text,
            border: "2px solid #8B5E3C",
            boxShadow: "2px 2px 0 #5C3D1E",
            cursor: "pointer",
          }}
        >
          재시도
        </button>
      )}
    </div>
  );
}

/* Pixel-art loading dots */
function AnalysisOverlay({ message, domains, elapsed }) {
  const recent = domains.slice(-5);
  return (
    <div style={{
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      gap: 14, flex: 1, padding: "0 24px",
    }}>
      <div style={{ display: "flex", gap: 6 }}>
        {[0, 1, 2].map(i => (
          <div key={i} style={{
            width: 8, height: 8,
            background: C.accent,
            animation: `pixelPulse 0.9s steps(1) ${i * 0.3}s infinite`,
          }} />
        ))}
      </div>

      <p style={{ ...FONT, fontSize: 10, color: C.dim, textAlign: "center" }}>
        {message || '분석 준비 중...'}
      </p>

      {recent.length > 0 && (
        <div style={{
          width: "100%", maxWidth: 260,
          background: "rgba(139,94,53,0.07)",
          border: "1px solid rgba(139,94,53,0.2)",
          padding: "6px 10px",
          display: "flex", flexDirection: "column", gap: 3,
        }}>
          {recent.map((d, i) => (
            <p key={i} style={{ ...FONT, fontSize: 9, color: C.dim, margin: 0 }}>
              📂 {d.domain} → {d.category}
            </p>
          ))}
        </div>
      )}

      <p style={{ ...FONT, fontSize: 9, color: C.dim }}>
        분석 중... {elapsed}초
      </p>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
   Home
════════════════════════════════════════════════════════════════════════════ */
export default function Home() {
  /* ── scores — single source of truth for all attribute values ── */
  const [scores,         setScores        ] = useState(INITIAL_SCORES);
  const [baseScores,     setBaseScores    ] = useState(INITIAL_SCORES);
  const [originalScores, setOriginalScores] = useState(INITIAL_SCORES);

  /* ── cookies ── */
  const [cookies,         setCookies        ] = useState(initialCookies);
  const [originalCookies, setOriginalCookies] = useState(initialCookies);

  /* ── GPT analysis data ── */
  const [cookieProfiles,       setCookieProfiles      ] = useState([]);
  const [lifeStage,            setLifeStage           ] = useState(null);
  const [sensitiveInferences,  setSensitiveInferences ] = useState([]);
  const [adTargeting,          setAdTargeting         ] = useState(null);
  const [bubbles,        setBubbles       ] = useState(DEFAULT_BUBBLES);
  const lastBubbleIdxRef = useRef(-1);

  /* ── character ── */
  const [charAge,    setCharAge   ] = useState(initialCharacter.age);
  const [charGender, setCharGender] = useState(initialCharacter.gender);

  /* ── speech bubble ── */
  const [message, setMessage] = useState(null);
  const [msgKey,  setMsgKey ] = useState(0);

  /* ── undo history (max 5) — each entry: { cookiesBefore, scoresBefore } ── */
  const [history, setHistory] = useState([]);

  /* ── pipeline ── */
  const [mounted,          setMounted         ] = useState(false);
  const [pipelineStatus,   setPipelineStatus  ] = useState("LOADING");
  const [totalCookieCount, setTotalCookieCount] = useState(0);
  const [loadingMessage,   setLoadingMessage  ] = useState('');
  const [streamedDomains,  setStreamedDomains ] = useState([]);
  const [elapsedSeconds,   setElapsedSeconds  ] = useState(0);
  const [sleepEstimate,    setSleepEstimate   ] = useState(null);

  /* ──────────────────────────────────────────────────────────────────────
     runPipeline
  ────────────────────────────────────────────────────────────────────── */
  const runPipeline = useCallback(async () => {
    setPipelineStatus("LOADING");

    /* 1. Request cookies via postMessage bridge (content.js 경유) */
    let extResponse;
    try {
      extResponse = await sendToExtension({ type: "GET_COOKIES" });
    } catch {
      setPipelineStatus("EXTENSION_ERROR");
      return;
    }

    /* 3. Check response.success */
    if (!extResponse?.success) {
      setPipelineStatus("EXTENSION_ERROR");
      return;
    }

    /* 4. Check cookie count */
    const rawCookies = extResponse.data?.cookies ?? [];
    if (rawCookies.length === 0) {
      setPipelineStatus("NO_COOKIES");
      return;
    }

    setTotalCookieCount(rawCookies.length);
    const mappedCookies = rawCookies.map((c, i) => ({
      id: i,
      name: c.name,
      domain: c.domain,
      firstPartyDomain: c.firstPartyDomain || null,
      type: mapCookieType(c),
      expiry: "-",
      description: c.firstPartyDomain || "-",
      _raw: c,
    }));
    setCookies(mappedCookies);

    /* Helper: apply analysis result to state */
    const applyResult = (result) => {
      const gptScores = result.scores;
      setScores(gptScores);
      setBaseScores(gptScores);
      setOriginalScores(gptScores);
      setOriginalCookies(mappedCookies);
      setSleepEstimate(gptScores.sleepEstimate ?? null);
      setCookieProfiles(result.cookieProfiles ?? []);
      setLifeStage(result.lifeStage ?? null);
      setSensitiveInferences(result.sensitiveInferences ?? []);
      setAdTargeting(result.adTargeting ?? null);
      const receivedBubbles = Array.isArray(result.bubbles) && result.bubbles.length
        ? result.bubbles : DEFAULT_BUBBLES;
      setBubbles(receivedBubbles);
      setHistory([]);
      setCharAge(gptScores.age);
      setCharGender(gptScores.gender >= 50 ? "f" : "m");
      const initMsg = result.initialSpeechBubble || receivedBubbles[
        Math.floor(Math.random() * receivedBubbles.length)
      ];
      lastBubbleIdxRef.current = receivedBubbles.indexOf(initMsg);
      setMessage(initMsg);
      setMsgKey(k => k + 1);
      setTimeout(() => setMessage(null), 3000);
      setPipelineStatus("SUCCESS");
    };

    /* 5. Check localStorage cache */
    const cookieHash = rawCookies.map(c => c.domain).sort().join(',');
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (
        cached &&
        cached.cookieHash === cookieHash &&
        cached.timestamp + CACHE_TTL > Date.now()
      ) {
        applyResult(cached.result);
        return;
      }
    } catch {}

    /* 6. Call /api/analyze via SSE */
    setLoadingMessage('분석 시작 중...');
    setStreamedDomains([]);

    let finalResult = null;
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cookies: rawCookies,
          visitTimestamps: extResponse.data?.visitTimestamps ?? [],
          allTimestamps: rawCookies
            .map(c => c.collectedAt || c.lastSeenAt)
            .filter(Boolean),
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop(); // keep incomplete line

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.type === 'progress') {
              setLoadingMessage(data.message);
            } else if (data.type === 'domain') {
              setStreamedDomains(prev => [...prev, { domain: data.domain, category: data.category }]);
            } else if (data.type === 'done') {
              finalResult = data.result;
            } else if (data.type === 'error') {
              throw new Error(data.message);
            }
          } catch (parseErr) {
            if (parseErr.message !== parseErr.message) throw parseErr;
          }
        }
      }
    } catch {
      setPipelineStatus("ANALYZE_ERROR");
      return;
    }

    if (!finalResult) {
      setPipelineStatus("ANALYZE_ERROR");
      return;
    }

    /* 7. Save to cache and apply */
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        cookieHash,
        result: finalResult,
        timestamp: Date.now(),
      }));
    } catch {}

    applyResult(finalResult);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => { if (mounted) runPipeline(); }, [mounted]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (pipelineStatus !== 'LOADING') return;
    setElapsedSeconds(0);
    const id = setInterval(() => setElapsedSeconds(s => s + 1), 1000);
    return () => clearInterval(id);
  }, [pipelineStatus]);

  /* ── interaction handlers ── */
  const handleDelete = useCallback((id) => {
    const cookie  = cookies.find(c => c.id === id);
    const profile = cookieProfiles.find(
      p => p.name === cookie?.name && p.domain === cookie?.domain
    );

    /* Save snapshot for undo */
    setHistory(prev => [
      ...prev.slice(-4),
      { cookiesBefore: cookies, scoresBefore: scores },
    ]);

    const remaining = cookies.filter(c => c.id !== id);
    setCookies(remaining);

    /* Apply impact if this cookie has a profile */
    const appliedImpact = profile?.impact ?? {};
    const newScores = Object.keys(appliedImpact).length > 0
      ? applyImpact(scores, appliedImpact)
      : scores;
    setScores(newScores);

    /* Speech bubble — random from persona bubbles, avoid repeating last */
    const hasTrackers = remaining.some(c => c.type !== "general");
    let msg;
    if (!hasTrackers) {
      msg = '이제... 잘 모르겠어';
    } else {
      let idx = lastBubbleIdxRef.current;
      if (bubbles.length > 1) {
        do { idx = Math.floor(Math.random() * bubbles.length); }
        while (idx === lastBubbleIdxRef.current);
      } else {
        idx = 0;
      }
      lastBubbleIdxRef.current = idx;
      msg = bubbles[idx];
    }

    setMessage(msg);
    setMsgKey(k => k + 1);
    setTimeout(() => setMessage(null), 3000);
  }, [cookies, scores, cookieProfiles, bubbles]);

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const { cookiesBefore, scoresBefore } = history[history.length - 1];
    setCookies(cookiesBefore);
    setScores(scoresBefore);
    setHistory(h => h.slice(0, -1));
    setMessage(null);
  }, [history]);

  const handleConfirm = useCallback(() => {
    setBaseScores(scores);
    setHistory([]);
  }, [scores]);

  const handleReset = useCallback(() => {
    setCookies(originalCookies);
    setScores(originalScores);
    setBaseScores(originalScores);
    setHistory([]);
    setMessage(null);
    setCharAge(originalScores.age);
    setCharGender(originalScores.gender >= 50 ? "f" : "m");
  }, [originalScores, originalCookies]);

  const handleReanalyze = () => {
    localStorage.removeItem('kiekie_analysis_cache');
    runPipeline();
  };

  /* ── SSR guard ── */
  if (!mounted) {
    return (
      <div style={{
        height: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
        background: C.bg, ...FONT,
        backgroundImage: "radial-gradient(rgba(139,94,53,0.1) 1.5px, transparent 1.5px)",
        backgroundSize: "16px 16px",
      }}>
        <span style={{ letterSpacing: 2, fontFamily: "'Galmuri11', monospace" }}>···</span>
      </div>
    );
  }

  /* ── Full-screen states ── */
  if (pipelineStatus === "ANALYZE_ERROR") {
    return (
      <StatusScreen
        icon="❌"
        title={"분석 중 오류가 발생했습니다."}
        onRetry={runPipeline}
      />
    );
  }

  /* ── Main UI: LOADING / EXTENSION_ERROR / NO_COOKIES / SUCCESS ── */
  const { spectrumAttrs, barAttrs, activityTime } = scoresToUIAttrs(scores);
  const {
    spectrumAttrs: baseSpectrumAttrs,
    barAttrs:      baseBarAttrs,
    activityTime:  baseActivityTime,
  } = scoresToUIAttrs(baseScores);

  const leftBars  = barAttrs.slice(0, 5);
  const rightBars = barAttrs.slice(5);
  const isLoading = pipelineStatus === "LOADING";

  const cookiesWithImpact = cookies.map(c => {
    const eff = c.firstPartyDomain || c.domain;
    const profile = cookieProfiles.find(p => p.name === c.name && p.domain === eff);
    return { ...c, impact: profile?.impact ?? {} };
  });

  return (
    <div style={{
      height: "100vh", display: "flex", flexDirection: "column", overflow: "hidden",
      background: C.bg, color: C.text, ...FONT,
      backgroundImage: "radial-gradient(rgba(139,94,53,0.1) 1.5px, transparent 1.5px)",
      backgroundSize: "16px 16px",
    }}>

      {/* ════════════ TOP — 3 columns ════════════ */}
      <div style={{ flex: 1, display: "flex", minHeight: 0 }}>

        {/* ── LEFT: 관심사 + 활동시각 ── */}
        <div style={{
          flex: 1,
          display: "flex", flexDirection: "column", justifyContent: "center",
          padding: "24px 20px", overflowY: "auto",
        }}>
          <SectionTitle>관심사</SectionTitle>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {leftBars.map((a) => {
              const base = baseBarAttrs.find(b => b.id === a.id);
              return (
                <AttributeBar key={a.id} label={a.label} value={a.value}
                  baseValue={base?.value} color={C.accent} />
              );
            })}
          </div>

          <div style={{ height: 24 }} />

          <SectionTitle>활동 시각</SectionTitle>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {activityTime.map((t) => {
              const base = baseActivityTime.find(b => b.id === t.id);
              return (
                <AttributeBar key={t.id} label={t.label} value={t.value}
                  baseValue={base?.value} color={C.yellow} />
              );
            })}
          </div>
          {sleepEstimate && (
            <div style={{
              fontSize: 9,
              color: '#888',
              marginTop: 6,
              fontFamily: 'Galmuri11',
            }}>
              🌙 추정 취침 {sleepEstimate}
            </div>
          )}
        </div>

        {/* ── CENTER: device or loading spinner ── */}
        <div style={{
          flex: 1.4,
          display: "flex", alignItems: "stretch", justifyContent: "center",
          padding: "20px",
        }}>
          {isLoading ? (
            <AnalysisOverlay
              message={loadingMessage}
              domains={streamedDomains}
              elapsed={elapsedSeconds}
            />
          ) : (
            <Device
              character={{ name: "키키", age: charAge, gender: charGender }}
              message={message}
              messageKey={msgKey}
              activityTime={activityTime}
            />
          )}
        </div>

        {/* ── RIGHT: 라이프스타일 + 추론 프로필 ── */}
        <div style={{
          flex: 1,
          display: "flex", flexDirection: "column", justifyContent: "center",
          padding: "24px 20px", overflowY: "auto",
        }}>
          <SectionTitle>라이프스타일</SectionTitle>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {rightBars.map((a) => {
              const base = baseBarAttrs.find(b => b.id === a.id);
              return (
                <AttributeBar key={a.id} label={a.label} value={a.value}
                  baseValue={base?.value} color={C.accent} />
              );
            })}
          </div>

          <div style={{ height: 24 }} />

          <SectionTitle>추론 프로필</SectionTitle>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {spectrumAttrs.map((a) => {
              const base = baseSpectrumAttrs.find(b => b.id === a.id);
              return <SpectrumBar key={a.id} {...a} baseValue={base?.value} />;
            })}
          </div>

          {(lifeStage || sensitiveInferences.length > 0 || adTargeting) && (
            <>
              <div style={{ height: 24 }} />
              <SectionTitle>광고주의 눈에 비친 나</SectionTitle>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {lifeStage && (
                  <div style={{
                    ...FONT, fontSize: 10, color: C.text,
                    background: "rgba(13,148,136,0.08)",
                    border: "1px solid rgba(13,148,136,0.25)",
                    padding: "5px 8px",
                  }}>
                    {lifeStage}
                  </div>
                )}
                {sensitiveInferences.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {sensitiveInferences.map((inf, i) => (
                      <div key={i} style={{
                        ...FONT, fontSize: 9, color: C.dim,
                        paddingLeft: 8,
                        borderLeft: `2px solid ${C.accent}`,
                        lineHeight: 1.5,
                      }}>
                        {inf}
                      </div>
                    ))}
                  </div>
                )}
                {adTargeting && (
                  <div style={{
                    ...FONT, fontSize: 9, color: "#8B0000",
                    background: "rgba(139,0,0,0.05)",
                    border: "1px solid rgba(139,0,0,0.2)",
                    padding: "5px 8px",
                    lineHeight: 1.6,
                  }}>
                    {adTargeting}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ════════════ BOTTOM — cookie list ════════════ */}
      <div style={{
        height: 260, flexShrink: 0,
        display: "flex", flexDirection: "column",
        background: C.bg,
      }}>
        <div style={{ padding: "8px 20px 6px", display: "flex", alignItems: "center", gap: 8 }}>
          <p style={{ ...FONT, fontSize: 9, letterSpacing: "0.2em", textTransform: "uppercase", fontWeight: 700, color: C.accent }}>
            쿠키 목록
          </p>
          <span style={{ ...FONT, fontSize: 10, color: C.dim }}>{cookies.length}개</span>

          <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
            <ActionBtn
              onClick={handleConfirm}
              bg="#BBF7D0" textColor="#14532D" border="#22C55E" shadow="#15803D"
            >
              확정하기 ✓
            </ActionBtn>
            <ActionBtn
              onClick={handleUndo}
              disabled={history.length === 0}
              bg="#D4B896" textColor="#3B2A1A" border="#8B5E3C" shadow="#5C3D1E"
            >
              되돌리기 ↩
            </ActionBtn>
            <ActionBtn
              onClick={handleReset}
              bg="#FECACA" textColor="#7F1D1D" border="#F87171" shadow="#DC2626"
            >
              전체 초기화 ↺
            </ActionBtn>
            <ActionBtn
              onClick={handleReanalyze}
              disabled={isLoading}
              bg="#DBEAFE" textColor="#1E3A5F" border="#60A5FA" shadow="#2563EB"
            >
              재분석 ↻
            </ActionBtn>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "4px 20px 10px" }}>
          <CookieList cookies={cookiesWithImpact} onDelete={handleDelete} />
        </div>
      </div>

      {/* Status badge (bottom-right, always visible) */}
      <StatusBadge
        status={pipelineStatus}
        currentCount={cookies.length}
        totalCount={totalCookieCount}
        onRetry={runPipeline}
      />
    </div>
  );
}
