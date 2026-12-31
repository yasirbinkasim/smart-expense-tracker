import { useEffect, useRef, useState } from "react";
import { Bot, Send, Sparkles, Square } from "lucide-react";
import api from "../api/axios.js";
import { useCurrency } from "../context/CurrencyContext.jsx";
import Markdown from "./Markdown.jsx";
import Alert from "./auth/Alert.jsx";
import Card from "./ui/Card.jsx";
import { btnGhost, btnPrimary, inputCls } from "./ui/styles.js";

const SUGGESTIONS = [
  "Where am I overspending?",
  "How can I save more this month?",
  "Am I on track for my budget?",
];

export default function AdvisorWidget() {
  const { currency } = useCurrency();
  const [question, setQuestion] = useState("");
  const [text, setText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");
  const [asked, setAsked] = useState(false);
  const sourceRef = useRef(null);
  const outputRef = useRef(null);

  const closeStream = () => {
    sourceRef.current?.close();
    sourceRef.current = null;
  };
  useEffect(() => closeStream, []);

  useEffect(() => {
    if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight;
  }, [text]);

  // EventSource can't use the Axios interceptor: if the stream fails before any data
  // arrives, refresh the session once and reconnect.
  function connect(params, retried) {
    const es = new EventSource(`/api/advisor/stream?${params}`, { withCredentials: true });
    sourceRef.current = es;
    let gotData = false;

    es.onmessage = (event) => {
      gotData = true;
      try {
        setText((t) => t + JSON.parse(event.data));
      } catch {
        /* ignore malformed chunk */
      }
    };

    es.addEventListener("done", () => {
      es.close();
      setStreaming(false);
    });

    // "error" fires both for server-sent error events (with data) and for connection failures (no data)
    es.addEventListener("error", async (event) => {
      es.close();
      if (sourceRef.current !== es) return; // superseded or stopped
      if (event.data) {
        try {
          setError(JSON.parse(event.data));
        } catch {
          setError("Advisor is unavailable right now.");
        }
        setStreaming(false);
        return;
      }
      if (!gotData && !retried) {
        try {
          await api.post("/auth/refresh"); // access cookie may have expired
          if (sourceRef.current === es) connect(params, true);
          return;
        } catch {
          /* fall through to the error message */
        }
      }
      setError(
        gotData
          ? "The connection was interrupted. Run the analysis again."
          : "Couldn't reach the advisor. If you've asked several times, wait a minute and retry."
      );
      setStreaming(false);
    });
  }

  function start(q = question) {
    closeStream();
    const params = new URLSearchParams({ currency });
    if (q.trim()) params.set("q", q.trim().slice(0, 500));
    setText("");
    setError("");
    setAsked(true);
    setStreaming(true);
    connect(params, false);
  }

  function stop() {
    closeStream();
    setStreaming(false);
  }

  return (
    <Card
      title="AI Financial Advisor"
      icon={Sparkles}
      accent="text-coral"
      action={<span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/60">Last 30 days · {currency}</span>}
    >
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-neon/40 bg-neon/10 shadow-[0_0_28px_rgba(0,242,254,0.3)]">
              <Bot size={24} className="text-neon" aria-hidden="true" />
            </span>
            <p className="text-sm text-white/70">Ask for a personalised read of your recent spending, or run the default analysis.</p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!streaming) start();
            }}
            className="flex gap-2"
          >
            <input
              className={inputCls}
              placeholder="Ask anything about your spending…"
              value={question}
              maxLength={500}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={streaming}
              aria-label="Question for the advisor"
            />
            <button type="submit" className={`${btnPrimary} shrink-0 px-3`} disabled={streaming} aria-label="Ask advisor">
              <Send size={16} />
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={streaming}
                onClick={() => {
                  setQuestion(s);
                  start(s);
                }}
                className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75 transition hover:border-neon/50 hover:text-neon disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <button type="button" className={btnPrimary} disabled={streaming} onClick={() => start("")}>
              <Sparkles size={16} aria-hidden="true" />
              Analyze my spending
            </button>
            {streaming && (
              <button type="button" className={btnGhost} onClick={stop}>
                <Square size={14} aria-hidden="true" />
                Stop
              </button>
            )}
          </div>
          <p className="text-xs text-white/40">Educational guidance only, not licensed financial advice.</p>
        </div>

        <div className="lg:col-span-3">
          <div
            ref={outputRef}
            aria-live="polite"
            className="min-h-[14rem] max-h-96 overflow-y-auto rounded-2xl border border-white/10 bg-amethyst/60 p-4"
          >
            {error && <Alert type="error">{error}</Alert>}
            {text ? (
              <>
                <Markdown text={text} />
                {streaming && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-neon align-middle" />}
              </>
            ) : (
              !error && (
                <div className="flex h-full min-h-[11rem] flex-col items-center justify-center gap-2 text-center text-sm text-white/45">
                  {streaming ? (
                    <>
                      <Sparkles size={22} className="animate-pulse text-neon" aria-hidden="true" />
                      Reading your last 30 days…
                    </>
                  ) : (
                    <>
                      <Bot size={26} className="text-white/30" aria-hidden="true" />
                      {asked ? "No response yet." : "Your personalised suggestions will stream in here."}
                    </>
                  )}
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
