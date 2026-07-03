"use client";

import { useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------ */
/* Types & constants                                                    */
/* ------------------------------------------------------------------ */

type Phase =
  | "situation"
  | "strengths"
  | "weaknesses"
  | "opportunities"
  | "threats"
  | "recs";

type Rec = { quadrant: string; text: string };

type Msg =
  | { kind: "text"; role: "assistant" | "user"; text: string }
  | { kind: "rec"; rec: Rec; index: number };

type Inputs = {
  situation: string;
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
};

const PHASES: Phase[] = [
  "situation",
  "strengths",
  "weaknesses",
  "opportunities",
  "threats",
  "recs",
];

const STEP_LABELS: Record<Phase, string> = {
  situation: "Situation",
  strengths: "Strengths",
  weaknesses: "Weaknesses",
  opportunities: "Opportunities",
  threats: "Threats",
  recs: "Plan",
};

const PROMPTS: Record<Phase, string> = {
  situation:
    "Mhoro! Salibonani! Hello! 👋\n\nI'm Ephphata, your AI strategic planner. I'll ask you a few short questions, then give you practical recommendations for your business or project.\n\nYou can TYPE your answers, or tap the microphone 🎤 and SPEAK.\n\nFirst: describe your situation and your industry. For example: “I run a small poultry project in Chitungwiza, selling to neighbours and one butchery.”",
  strengths:
    "Great, thank you. 💪\n\nNow tell me your STRENGTHS — the things your business does well. You can list several, separated by commas.\n\nExample: “loyal customers, low costs, good location”. Or type “skip” if you're not sure.",
  weaknesses:
    "Noted. Next: your WEAKNESSES — things that hold you back.\n\nExample: “little capital, no delivery vehicle, one supplier only”. Or type “skip”.",
  opportunities:
    "Understood. Now your OPPORTUNITIES — good chances you could take.\n\nExample: “growing demand, EcoCash payments, schools nearby need supply”. Or type “skip”.",
  threats:
    "Almost done. Finally, your THREATS — outside risks you face.\n\nExample: “power cuts, currency changes, big competitor opening nearby”. Or type “skip”.",
  recs:
    "Perfect — I have everything I need. ✅\n\nTap “Generate recommendation” below and I'll give you one practical move at a time, up to 4. Each is labelled by the SWOT combination it uses (SO, WO, ST or WT).",
};

const QUADRANT_NAMES: Record<string, string> = {
  SO: "Strength + Opportunity",
  WO: "Weakness + Opportunity",
  ST: "Strength + Threat",
  WT: "Weakness + Threat",
};

const VOICE_LANGS = [
  { code: "en-ZW", label: "English" },
  { code: "sn-ZW", label: "Shona" },
  { code: "nd-ZW", label: "isiNdebele" },
];

const EMPTY_INPUTS: Inputs = {
  situation: "",
  strengths: [],
  weaknesses: [],
  opportunities: [],
  threats: [],
};

const STORAGE_KEY = "ephphata-state-v1";
const MAX_RECS = 4;

const isSkip = (s: string) =>
  ["skip", "none", "hapana", "akukho", "nothing", "no"].includes(
    s.trim().toLowerCase()
  );

const parseList = (s: string) =>
  s
    .split(/[,;\n]|(?:\band\b)/i)
    .map((x) => x.trim())
    .filter(Boolean);

/* ------------------------------------------------------------------ */
/* Component                                                            */
/* ------------------------------------------------------------------ */

export default function Home() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [phase, setPhase] = useState<Phase>("situation");
  const [inputs, setInputs] = useState<Inputs>(EMPTY_INPUTS);
  const [recs, setRecs] = useState<Rec[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState("en-ZW");
  const [voiceSupported, setVoiceSupported] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  const chatRef = useRef<HTMLDivElement>(null);
  const recogRef = useRef<any>(null);
  const draftBeforeVoice = useRef("");

  /* ------- load / save state (survives refreshes & dropped data) ---- */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (Array.isArray(s.messages) && s.messages.length) {
          setMessages(s.messages);
          setPhase(s.phase ?? "situation");
          setInputs(s.inputs ?? EMPTY_INPUTS);
          setRecs(s.recs ?? []);
          setHydrated(true);
          return;
        }
      }
    } catch {}
    setMessages([{ kind: "text", role: "assistant", text: PROMPTS.situation }]);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ messages, phase, inputs, recs })
      );
    } catch {}
  }, [messages, phase, inputs, recs, hydrated]);

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight });
  }, [messages, busy]);

  useEffect(() => {
    const SR =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SR) setVoiceSupported(false);
  }, []);

  /* ----------------------------- voice ----------------------------- */
  const toggleMic = () => {
    if (listening) {
      recogRef.current?.stop();
      return;
    }
    const SR =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SR) {
      setVoiceSupported(false);
      return;
    }
    const r = new SR();
    r.lang = voiceLang;
    r.continuous = true;
    r.interimResults = true;
    draftBeforeVoice.current = draft ? draft + " " : "";

    r.onresult = (e: any) => {
      let final = "";
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t + " ";
        else interim += t;
      }
      setDraft((draftBeforeVoice.current + final + interim).trimStart());
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);

    recogRef.current = r;
    setListening(true);
    r.start();
  };

  /* --------------------------- flow logic --------------------------- */
  const push = (m: Msg) => setMessages((prev) => [...prev, m]);

  const send = () => {
    const text = draft.trim();
    if (!text || busy || phase === "recs") return;
    if (listening) recogRef.current?.stop();

    push({ kind: "text", role: "user", text });
    setDraft("");

    const next: Inputs = { ...inputs };
    if (phase === "situation") {
      next.situation = text;
    } else {
      const list = isSkip(text) ? [] : parseList(text);
      next[phase] = list;
    }
    setInputs(next);

    const nextPhase = PHASES[PHASES.indexOf(phase) + 1];
    setPhase(nextPhase);
    setTimeout(
      () => push({ kind: "text", role: "assistant", text: PROMPTS[nextPhase] }),
      350
    );
  };

  const generate = async () => {
    if (busy || recs.length >= MAX_RECS) return;
    setBusy(true);
    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...inputs, existing: recs }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        push({
          kind: "text",
          role: "assistant",
          text: `⚠️ ${json.error || "Something went wrong. Please try again."}`,
        });
      } else {
        const rec: Rec = { quadrant: json.quadrant, text: json.recommendation };
        const updated = [...recs, rec];
        setRecs(updated);
        push({ kind: "rec", rec, index: updated.length });
        if (updated.length >= MAX_RECS) {
          push({
            kind: "text",
            role: "assistant",
            text:
              "That's your full plan — 4 recommendations. 🎉 You can download it below, or start over to plan something new.",
          });
        }
      }
    } catch {
      push({
        kind: "text",
        role: "assistant",
        text: "⚠️ No connection. Check your data or Wi-Fi and try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    const lines = [
      "EPHPHATA STRATEGIC PLAN",
      `Date: ${new Date().toLocaleDateString()}`,
      "",
      "SITUATION",
      inputs.situation || "-",
      "",
      "STRENGTHS: " + (inputs.strengths.join(", ") || "-"),
      "WEAKNESSES: " + (inputs.weaknesses.join(", ") || "-"),
      "OPPORTUNITIES: " + (inputs.opportunities.join(", ") || "-"),
      "THREATS: " + (inputs.threats.join(", ") || "-"),
      "",
      "RECOMMENDATIONS",
      ...recs.map(
        (r, i) =>
          `${i + 1}. [${r.quadrant} – ${QUADRANT_NAMES[r.quadrant] || ""}] ${r.text}`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ephphata-plan.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const reset = () => {
    if (!confirm("Start over? Your current answers will be cleared.")) return;
    localStorage.removeItem(STORAGE_KEY);
    setInputs(EMPTY_INPUTS);
    setRecs([]);
    setPhase("situation");
    setDraft("");
    setMessages([{ kind: "text", role: "assistant", text: PROMPTS.situation }]);
  };

  const stepIndex = PHASES.indexOf(phase);

  /* ----------------------------- render ----------------------------- */
  return (
    <div className="app">
      <header className="header">
        <div className="logo-mark">E</div>
        <div>
          <h1>Ephphata</h1>
          <p className="sub">AI SWOT &amp; strategy assistant</p>
        </div>
        <div className="spacer" />
        <button className="reset" onClick={reset}>
          Start over
        </button>
      </header>

      <div className="progress-row" aria-label="Progress">
        {PHASES.map((p, i) => (
          <span
            key={p}
            className={
              "pstep" +
              (i < stepIndex ? " done" : "") +
              (i === stepIndex ? " active" : "")
            }
          >
            <span className="dot" />
            {STEP_LABELS[p]}
          </span>
        ))}
      </div>

      <main className="chat" ref={chatRef}>
        {messages.map((m, i) =>
          m.kind === "text" ? (
            m.role === "assistant" ? (
              <div key={i} className="a-row">
                <div className="avatar" aria-hidden>E</div>
                <div className="msg assistant">{m.text}</div>
              </div>
            ) : (
              <div key={i} className="msg user">
                {m.text}
              </div>
            )
          ) : (
            <div key={i} className="a-row">
              <div className="avatar" aria-hidden>E</div>
              <div className="rec-card">
                <div className="rec-top">
                  <span className={`badge ${m.rec.quadrant}`}>
                    {m.rec.quadrant}
                  </span>
                  <span className="rec-num">
                    Recommendation {m.index} of {MAX_RECS} ·{" "}
                    {QUADRANT_NAMES[m.rec.quadrant] || ""}
                  </span>
                </div>
                {m.rec.text}
              </div>
            </div>
          )
        )}
        {busy && (
          <div className="a-row">
            <div className="avatar" aria-hidden>E</div>
            <div className="msg assistant typing" aria-label="Ephphata is thinking">
              <span /><span /><span />
            </div>
          </div>
        )}
      </main>

      {phase === "recs" && (
        <div className="chips">
          <button
            className="chip-btn solid"
            onClick={generate}
            disabled={busy || recs.length >= MAX_RECS}
          >
            {recs.length >= MAX_RECS
              ? "Plan complete"
              : `Generate recommendation (${recs.length}/${MAX_RECS})`}
          </button>
          <button
            className="chip-btn"
            onClick={download}
            disabled={recs.length === 0}
          >
            Download plan
          </button>
        </div>
      )}

      {phase !== "recs" && (
        <div className="composer-wrap">
          <div className="voice-row">
            {voiceSupported ? (
              <>
                <label>
                  Voice language:{" "}
                  <select
                    value={voiceLang}
                    onChange={(e) => setVoiceLang(e.target.value)}
                    disabled={listening}
                  >
                    {VOICE_LANGS.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </label>
                {listening && (
                  <span className="listening">● Listening… tap 🎤 to stop</span>
                )}
              </>
            ) : (
              <span>Voice input needs Chrome. You can still type your answer.</span>
            )}
          </div>

          <div className="composer">
            <textarea
              rows={1}
              placeholder={
                phase === "situation"
                  ? "Describe your business or project…"
                  : "Type here, separate items with commas…"
              }
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            {voiceSupported && (
              <button
                className={"icon-btn mic" + (listening ? " on" : "")}
                onClick={toggleMic}
                aria-label={listening ? "Stop listening" : "Speak your answer"}
                title={listening ? "Stop listening" : "Speak your answer"}
              >
                🎤
              </button>
            )}
            <button
              className="icon-btn send"
              onClick={send}
              disabled={!draft.trim() || busy}
              aria-label="Send"
              title="Send"
            >
              ➤
            </button>
          </div>
          <div className="hint">Free to use · Works on any phone browser</div>
        </div>
      )}
    </div>
  );
}
