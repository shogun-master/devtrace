"use client";

import { useEffect, useRef, useState } from "react";
import { Hash, Circle } from "lucide-react";
import { useTelemetryStore } from "@/store/telemetryStore";

interface SlackMessage {
  id: string;
  author: string;
  avatar: string;
  time: string;
  text: string;
  delayMs: number;
  relatedFile?: string;
}

const SLACK_MESSAGES: SlackMessage[] = [
  {
    id: "msg-0",
    author: "Senior Dev (Lead)",
    avatar: "SD",
    time: "1 min",
    text: "Check the z-index in style.css",
    delayMs: 60_000,
    relatedFile: "style.css",
  }
];

interface Props {
  onHintRelatedFile?: (file: string) => void;
}

function formatMsg(text: string) {
  // Bold **text**
  const parts = text.split(/\*\*(.*?)\*\*/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="text-violet-300 font-semibold">
        {part}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

const playPopSound = () => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.5, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.1);
  } catch(e) {}
};

export default function SlackPanel({ onHintRelatedFile }: Props) {
  const [visibleMessages, setVisibleMessages] = useState<SlackMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const { logEvent, setLastHintTime } = useTelemetryStore();

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    SLACK_MESSAGES.forEach((msg) => {
      const typingDelay = Math.max(0, msg.delayMs - 1500);

      const t1 = setTimeout(() => {
        setTyping(true);
      }, typingDelay);

      const t2 = setTimeout(() => {
        setTyping(false);
        playPopSound();
        setVisibleMessages((prev) => [
          ...prev,
          { ...msg, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) },
        ]);

        // Log HINT_RECEIVED
        logEvent({
          type: "HINT_RECEIVED",
          meta: {
            sender: "Senior Dev",
            text: msg.text.replace(/\*\*/g, ""),
            related_file: msg.relatedFile,
          },
        });
        setLastHintTime(Date.now());

        if (msg.relatedFile && onHintRelatedFile) {
          // Don't auto-switch — just surface it as available
        }
      }, msg.delayMs);

      timers.push(t1, t2);
    });

    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [visibleMessages, typing]);

  const avatarColor: Record<string, string> = {
    AL: "bg-violet-600",
    PD: "bg-emerald-600",
  };

  return (
    <div className="flex flex-col h-full bg-transparent text-sm font-sans">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-[#2d2f33] bg-[#350d36]">
        <span className="text-slate-100 font-bold tracking-wide text-xs">
          Direct Messages
        </span>
      </div>
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4 scrollbar-thin scrollbar-thumb-[#3a3d42]">
        {visibleMessages.length === 0 && !typing && (
          <p className="text-slate-600 text-xs text-center mt-8">
            Waiting for your team…
          </p>
        )}

        {visibleMessages.map((msg) => (
          <div key={msg.id} className="flex gap-3 group">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white flex-shrink-0 ${
                avatarColor[msg.avatar] ?? "bg-slate-600"
              }`}
            >
              {msg.avatar}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-slate-200 font-semibold text-xs">
                  {msg.author}
                </span>
                <span className="text-slate-600 text-[10px]">{msg.time}</span>
              </div>
              <p className="text-slate-300 text-xs leading-relaxed">
                {formatMsg(msg.text)}
              </p>
              {msg.relatedFile && (
                <button
                  onClick={() => onHintRelatedFile?.(msg.relatedFile!)}
                  className="mt-1.5 text-[10px] text-violet-400 hover:text-violet-300 underline underline-offset-2 transition-colors"
                >
                  → open {msg.relatedFile}
                </button>
              )}
            </div>
          </div>
        ))}

        {typing && (
          <div className="flex gap-3 items-center">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
              SD
            </div>
            <div className="flex gap-1 items-center">
              <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:0ms]" />
              <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:150ms]" />
              <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:300ms]" />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input stub */}
      <div className="px-3 pb-3 pt-2 border-t border-[#2d2f33]">
        <div className="bg-[#350d36] border border-[#2d2f33] rounded px-3 py-2 text-slate-400 text-xs select-none cursor-not-allowed">
          Message Senior Dev (Lead) (read-only)
        </div>
      </div>
    </div>
  );
}
