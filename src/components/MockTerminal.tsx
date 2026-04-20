"use client";

import { useEffect, useRef } from "react";
import { Terminal, X, Minus } from "lucide-react";

export interface TerminalLine {
  type: "info" | "success" | "error" | "warning" | "system";
  text: string;
  ts?: string;
}

interface Props {
  lines: TerminalLine[];
}

const COLOR: Record<TerminalLine["type"], string> = {
  info: "text-emerald-400",
  success: "text-emerald-400",
  error: "text-red-400",
  warning: "text-amber-400",
  system: "text-violet-400",
};

const PREFIX: Record<TerminalLine["type"], string> = {
  info: "ℹ",
  success: "✔",
  error: "✖",
  warning: "⚠",
  system: "❯",
};

export default function MockTerminal({ lines }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines]);

  return (
    <div className="flex flex-col h-full bg-[#000000] font-mono text-xs">
      {/* Title bar */}
      <div className="flex items-center gap-2 px-3 py-1.5 bg-[#000000] border-b border-[#2d2f33] select-none">
        <Terminal size={11} className="text-slate-500" />
        <span className="text-slate-500 text-[10px] uppercase tracking-widest">
          Terminal — devtrace-env
        </span>
        <div className="ml-auto flex gap-1.5">
          <Minus size={10} className="text-slate-600 cursor-pointer hover:text-slate-400" />
          <X size={10} className="text-slate-600 cursor-pointer hover:text-slate-400" />
        </div>
      </div>

      {/* Output */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-0.5 scrollbar-thin scrollbar-thumb-[#2a2d32]">
        {lines.map((line, i) => (
          <div key={i} className={`flex gap-2 leading-5 ${COLOR[line.type]}`}>
            <span className="flex-shrink-0 w-4 text-center opacity-70">{PREFIX[line.type]}</span>
            <span className="flex-1">{line.text}</span>
            {line.ts && (
              <span className="text-slate-700 flex-shrink-0">{line.ts}</span>
            )}
          </div>
        ))}
        {/* Blinking cursor */}
        <div className="flex gap-2 text-slate-500 mt-1">
          <span className="w-4 text-center">$</span>
          <span className="animate-pulse">▌</span>
        </div>
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
