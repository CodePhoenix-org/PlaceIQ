import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { Button, useToast } from "../components/ui";
import { SNAPPY_SPRING, SMOOTH_SPRING, getMotionTransition } from "../components/motion";

const STUDENT_PROMPTS = [
  {
    title: "Check blocked drives",
    prompt: "Why am I blocked from some companies?",
  },
  {
    title: "Weekly improvement plan",
    prompt: "What should I improve this week?",
  },
  {
    title: "Boost online test chance",
    prompt: "How can I boost my online test chance?",
  },
  {
    title: "Summarize my profile",
    prompt: "Summarize my placement profile",
  },
];

const TPC_PROMPTS = [
  {
    title: "Placement attendance & rounds",
    prompt: "Show placement attendance, how many students are sitting, and round selections",
  },
  {
    title: "Branch growth & eligibility",
    prompt: "Show branch-wise student growth and company eligibility breakdown",
  },
  {
    title: "Top student blockers",
    prompt: "Where are students getting stuck most?",
  },
  {
    title: "Cohort risk summary",
    prompt: "Summarize cohort placement risk and action plans",
  },
];

const ADMIN_PROMPTS = [
  {
    title: "Registered & active students",
    prompt: "How many students are registered on the portal and currently active?",
  },
  {
    title: "Portal activity & attendance",
    prompt: "Show portal registration, coding profile syncs, and placement attendance",
  },
  {
    title: "Round selection overview",
    prompt: "How many students are clearing placement rounds?",
  },
  {
    title: "System & cohort health",
    prompt: "Summarize overall student records and portal adoption",
  },
];

function formatInline(str) {
  return str
    .replace(/\*\*(.*?)\*\*/g, "<strong class='font-semibold text-stone-900'>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(
      /`([^`]+)`/g,
      "<code class='bg-[#F3ECE1] border border-[#E7DFD3] px-1.5 py-0.5 rounded-md text-[11px] font-mono text-[#1B4332]'>$1</code>",
    );
}

function FormattedAnswer({ text }) {
  return (
    <div className="space-y-1.5 text-sm text-stone-800 leading-relaxed">
      {text.split("\n").map((line, idx) => {
        if (line.startsWith("### ")) {
          return (
            <h4 key={idx} className="font-bold text-stone-900 pt-2 text-sm">
              {line.replace("### ", "")}
            </h4>
          );
        }
        if (line.startsWith("- ") || line.startsWith("* ")) {
          const content = line.replace(/^[-*]\s+/, "");
          return (
            <li key={idx} className="ml-4 list-disc text-stone-700 leading-relaxed">
              <span dangerouslySetInnerHTML={{ __html: formatInline(content) }} />
            </li>
          );
        }
        if (/^\d+\.\s+/.test(line)) {
          const content = line.replace(/^\d+\.\s+/, "");
          return (
            <li key={idx} className="ml-4 list-decimal text-stone-700 leading-relaxed">
              <span dangerouslySetInnerHTML={{ __html: formatInline(content) }} />
            </li>
          );
        }
        if (!line.trim()) {
          return <div key={idx} className="h-1" />;
        }
        return (
          <p key={idx}>
            <span dangerouslySetInnerHTML={{ __html: formatInline(line) }} />
          </p>
        );
      })}
    </div>
  );
}

export default function CopilotPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const prefersReducedMotion = useReducedMotion();

  const role = profile?.role || "STUDENT";
  const isStudent = role === "STUDENT";
  const isAdmin = role === "ADMIN";
  const botName = isStudent ? "Buddy" : "Campus Guide";
  const prompts = isStudent ? STUDENT_PROMPTS : isAdmin ? ADMIN_PROMPTS : TPC_PROMPTS;
  const roleBadge = isStudent ? "Student" : isAdmin ? "Admin" : "TPC Cell";
  const headerSubtitle = isStudent
    ? "Your calm guide for scores, eligible companies, and weekly next steps"
    : isAdmin
      ? "Live portal registrations, active students, and system-wide charts"
      : "Live placement attendance, round selection funnels, and student growth charts";

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const handleSend = async (questionText) => {
    const textToSend = (questionText ?? input).trim();
    if (!textToSend || loading) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: textToSend,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!questionText) setInput("");
    setLoading(true);

    try {
      const res = await api.post("/api/chat", {
        question: textToSend,
        context_type: isStudent ? "student" : "cohort",
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "copilot",
          text: res.data.answer,
          metrics: res.data.metrics || [],
          charts: res.data.charts || [],
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: "copilot",
          isError: true,
          text:
            err.response?.data?.detail ||
            "Sorry, I couldn't fetch your placement insights right now. Please try again.",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleCopy = (text) => {
    navigator.clipboard?.writeText(text);
    toast.success("Copied response!");
  };

  const handleToggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.info("Voice notes require Chrome or Edge browser support.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.continuous = false;

    const baseText = input.trim();
    let finalTranscript = "";
    recognition.onstart = () => {
      setListening(true);
      toast.info("Listening... your words will fill the box");
    };
    recognition.onresult = (event) => {
      let interim = "";
      let confirmed = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          confirmed += `${transcript} `;
        } else {
          interim += transcript;
        }
      }
      finalTranscript = confirmed;
      const combined = [baseText, (confirmed + interim).trim()].filter(Boolean).join(" ");
      setInput(combined);
    };
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === "not-allowed") {
        toast.error("Microphone permission denied. Allow mic access in browser settings.");
      } else if (event.error !== "aborted") {
        toast.error("Could not capture voice note. Try again.");
      }
    };
    recognition.onend = () => {
      setListening(false);
      if (finalTranscript.trim()) {
        inputRef.current?.focus();
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleSpeak = (id, text) => {
    if (!window.speechSynthesis) {
      toast.info("Voice playback is not supported in this browser.");
      return;
    }
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const cleanText = text
      .replace(/[#*`]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = "en-IN";
    utterance.rate = 1.02;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const hasConversation = messages.length > 0;

  return (
    <div className="max-w-4xl mx-auto flex flex-col min-h-[calc(100vh-8.5rem)]">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E7DFD3]">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/placeiq-logo.jpg"
            alt={botName}
            className="w-10 h-10 rounded-2xl object-cover shadow-[0_4px_12px_-2px_rgba(27,67,50,0.25)] border border-stone-200/80 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-stone-900">
                {botName}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#1B4332] text-white text-[10px] font-bold uppercase tracking-wider">
                {roleBadge}
              </span>
            </div>
            <p className="text-xs text-stone-500 truncate">
              {headerSubtitle}
            </p>
          </div>
        </div>

        {hasConversation && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setMessages([])}
          >
            + New Chat
          </Button>
        )}
      </div>

      {/* Main Conversation Area */}
      <div className="flex-1 py-6 flex flex-col">
        {!hasConversation ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={getMotionTransition(prefersReducedMotion, SMOOTH_SPRING)}
            className="my-auto max-w-2xl mx-auto w-full text-center space-y-6 py-8"
          >
            <img
              src="/placeiq-logo.jpg"
              alt={botName}
              className="w-16 h-16 rounded-3xl object-cover mx-auto shadow-[0_12px_28px_-6px_rgba(27,67,50,0.3)] border border-stone-200/90"
            />
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
                {isStudent
                  ? "Where would you like to focus today?"
                  : isAdmin
                    ? "Portal registrations & active students"
                    : "Placement attendance & round insights"}
              </h2>
              <p className="text-sm text-stone-500 max-w-md mx-auto">
                {isStudent
                  ? "Ask Buddy in plain words — check your eligible companies, scores, or simple weekly steps."
                  : isAdmin
                    ? "See registered portal accounts, active coding profiles, and drive participation."
                    : "Check how many students are sitting in placements, round selections, attendance, and branch growth."}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-left pt-2">
              {prompts.map((item) => (
                <motion.button
                  key={item.prompt}
                  type="button"
                  whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                  transition={getMotionTransition(prefersReducedMotion, SNAPPY_SPRING)}
                  onClick={() => handleSend(item.prompt)}
                  className="p-4 rounded-2xl bg-[#FFFDF9] border border-stone-200/90 border-b-2 border-b-stone-300/80 shadow-[0_4px_14px_-4px_rgba(28,25,23,0.07)] hover:border-emerald-500/70 transition-all cursor-pointer group"
                >
                  <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                    {item.title}
                  </p>
                  <p className="text-sm font-medium text-stone-800 mt-1 group-hover:text-stone-950">
                    {item.prompt}
                  </p>
                </motion.button>
              ))}
            </div>
          </motion.div>
        ) : (
          <div className="space-y-5 max-w-3xl mx-auto w-full">
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={getMotionTransition(prefersReducedMotion, SNAPPY_SPRING)}
                  className={`flex gap-3 ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.sender === "copilot" && (
                    <img
                      src="/placeiq-logo.jpg"
                      alt="Copilot"
                      className="w-8 h-8 rounded-xl object-cover border border-stone-200 shadow-xs shrink-0 mt-1"
                    />
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[78%] space-y-1.5 ${
                      msg.sender === "user" ? "items-end flex flex-col" : ""
                    }`}
                  >
                    <div
                      className={`rounded-2xl px-4 py-3.5 ${
                        msg.sender === "user"
                          ? "bg-[#1B4332] text-white rounded-br-sm shadow-sm"
                          : msg.isError
                            ? "bg-rose-50 text-rose-800 border border-rose-200 rounded-bl-sm"
                            : "bg-[#FFFDF9] text-stone-800 border border-stone-200/90 border-b-2 border-b-stone-300/80 shadow-[0_4px_14px_-4px_rgba(28,25,23,0.07)] rounded-bl-sm"
                      }`}
                    >
                      {msg.sender === "user" ? (
                        <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                      ) : (
                        <div className="space-y-4">
                          <FormattedAnswer text={msg.text} />

                          {msg.metrics?.length > 0 && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                              {msg.metrics.map((m) => (
                                <div
                                  key={m.label}
                                  className="rounded-xl bg-[#FAF6F0] border border-[#E7DFD3] p-3"
                                >
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500 truncate">
                                    {m.label}
                                  </p>
                                  <p className="text-lg font-extrabold font-mono tabular-nums text-[#1B4332] mt-0.5">
                                    {m.value}
                                  </p>
                                  {m.sub && (
                                    <p className="text-[10px] text-stone-500 truncate mt-0.5">
                                      {m.sub}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {msg.charts?.length > 0 && (
                            <div className="space-y-3 pt-1">
                              {msg.charts.map((chart) => (
                                <div
                                  key={chart.title}
                                  className="rounded-2xl bg-[#FAF6F0] border border-[#E7DFD3] p-3.5 sm:p-4"
                                >
                                  <p className="text-xs font-extrabold text-stone-900">
                                    {chart.title}
                                  </p>
                                  {chart.subtitle && (
                                    <p className="text-[11px] text-stone-500 mb-3">
                                      {chart.subtitle}
                                    </p>
                                  )}
                                  <div className="h-52 w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                      <BarChart
                                        data={chart.data}
                                        margin={{ top: 4, right: 8, left: -16, bottom: 0 }}
                                      >
                                        <CartesianGrid strokeDasharray="3 3" stroke="#E7DFD3" />
                                        <XAxis
                                          dataKey="name"
                                          tick={{ fontSize: 10, fill: "#57534e" }}
                                          axisLine={{ stroke: "#E7DFD3" }}
                                          tickLine={false}
                                        />
                                        <YAxis
                                          tick={{ fontSize: 10, fill: "#78716c", fontFamily: "Geist Mono" }}
                                          axisLine={false}
                                          tickLine={false}
                                        />
                                        <Tooltip
                                          contentStyle={{
                                            backgroundColor: "#FFFDF9",
                                            border: "1px solid #DFD4C2",
                                            borderRadius: "12px",
                                            fontSize: "12px",
                                          }}
                                        />
                                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                                        {chart.series?.map((s) => (
                                          <Bar
                                            key={s.key}
                                            dataKey={s.key}
                                            name={s.label}
                                            fill={s.color}
                                            radius={[6, 6, 0, 0]}
                                          />
                                        ))}
                                      </BarChart>
                                    </ResponsiveContainer>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3 px-1 text-[10px] font-mono tabular-nums text-stone-400">
                      <span>{msg.time}</span>
                      {msg.sender === "copilot" && !msg.isError && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.text)}
                            className="font-sans font-semibold text-stone-500 hover:text-stone-900 cursor-pointer"
                          >
                            Copy
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSpeak(msg.id, msg.text)}
                            className={`font-sans font-semibold cursor-pointer ${
                              speakingId === msg.id
                                ? "text-emerald-700"
                                : "text-stone-500 hover:text-stone-900"
                            }`}
                          >
                            {speakingId === msg.id ? "Stop" : "Listen"}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {loading && (
              <div className="flex items-start gap-3">
                <img
                  src="/placeiq-logo.jpg"
                  alt="Copilot"
                  className="w-8 h-8 rounded-xl object-cover border border-stone-200 shadow-xs shrink-0 mt-1"
                />
                <div className="bg-[#FFFDF9] border border-stone-200/90 rounded-2xl rounded-bl-sm px-4 py-3.5 shadow-xs flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 animate-bounce" />
                  <span className="w-2 h-2 rounded-full bg-emerald-600 animate-bounce [animation-delay:0.15s]" />
                  <span className="w-2 h-2 rounded-full bg-emerald-600 animate-bounce [animation-delay:0.3s]" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Sticky ChatGPT-style Composer */}
      <div className="sticky bottom-4 pt-2 max-w-3xl mx-auto w-full">
        {hasConversation && (
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2.5">
            {prompts.map((p) => (
              <button
                key={p.prompt}
                type="button"
                onClick={() => handleSend(p.prompt)}
                disabled={loading}
                className="shrink-0 text-[11px] font-semibold px-3 py-1.5 rounded-full bg-[#FFFDF9] border border-[#DDD3C4] text-stone-700 hover:border-emerald-600 hover:text-[#1B4332] transition-colors cursor-pointer shadow-2xs"
              >
                {p.prompt}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="bg-[#FFFDF9] rounded-[24px] border border-stone-300/90 border-b-2 border-b-stone-300 shadow-[0_10px_28px_-8px_rgba(28,25,23,0.14)] p-2 flex items-end gap-2 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-500/15 transition-all"
        >
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={listening ? "Listening... speak now" : "Ask or tap the mic to speak..."}
            disabled={loading}
            className="flex-1 resize-none bg-transparent px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none max-h-36"
          />
          <motion.button
            type="button"
            onClick={handleToggleVoice}
            disabled={loading}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
              listening
                ? "bg-rose-600 text-white animate-pulse shadow-md shadow-rose-500/30"
                : "bg-[#F3ECE1] text-stone-700 hover:bg-[#E7DFD3] hover:text-stone-900 border border-[#DDD3C4]"
            }`}
            title={listening ? "Stop voice input" : "Speak voice note"}
            aria-label={listening ? "Stop voice input" : "Speak voice note"}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
            </svg>
          </motion.button>
          <motion.button
            type="submit"
            disabled={!input.trim() || loading}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
            className="w-10 h-10 rounded-full bg-[#1B4332] hover:bg-[#143325] text-white flex items-center justify-center shrink-0 transition-colors disabled:opacity-35 cursor-pointer shadow-sm"
            aria-label="Send message"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18" />
            </svg>
          </motion.button>
        </form>
      </div>
    </div>
  );
}
