"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Download,
  Send,
  GitBranch,
  Wifi,
  Clock,
  ChevronDown,
  ChevronUp,
  LayoutPanelLeft,
} from "lucide-react";
import { useTelemetryStore } from "@/store/telemetryStore";
import { REPOSITORIES } from "@/data/brokenRepo";
import FileExplorer from "@/components/FileExplorer";
import SlackPanel from "@/components/SlackPanel";
import MockTerminal, { TerminalLine } from "@/components/MockTerminal";
import LivePreview from "@/components/LivePreview";

import Editor from "@monaco-editor/react";

// Removed dynamic import to prevent Webpack resolution issues
// We'll use a mounted state check instead to prevent SSR errors

// ---- helpers ----------------------------------------------------------------
function buildZip(files: Record<string, string>): Blob {
  // Minimal zip via concatenation (for real use, replace with JSZip)
  const lines: string[] = [];
  for (const [name, content] of Object.entries(files)) {
    lines.push(`// === ${name} ===`);
    lines.push(content);
    lines.push("");
  }
  return new Blob([lines.join("\n")], { type: "text/plain" });
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

// ---- Component --------------------------------------------------------------
export default function DevTracePage() {
  const [activeRepoId, setActiveRepoId] = useState(REPOSITORIES[0].id);
  const activeRepo = REPOSITORIES.find((r) => r.id === activeRepoId) || REPOSITORIES[0];

  // File state
  const [files, setFiles] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(activeRepo.files).map(([k, v]) => [k, v.content]))
  );
  const [activeFile, setActiveFile] = useState(activeRepo.activeFile);
  const [dirtyFiles, setDirtyFiles] = useState<Set<string>>(new Set());

  const handleRepoChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    const repo = REPOSITORIES.find((r) => r.id === id)!;
    setActiveRepoId(id);
    setFiles(Object.fromEntries(Object.entries(repo.files).map(([k, v]) => [k, v.content])));
    setActiveFile(repo.activeFile);
    setDirtyFiles(new Set());
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    setTermLines([
      { type: "system", text: `devtrace-env v1.0.0 — Switched to ${repo.name}` },
      { type: "info", text: `Loaded ${repo.fileOrder.length} files.` }
    ]);
  }, []);

  // Hydration state for Monaco
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Terminal
  const [termLines, setTermLines] = useState<TerminalLine[]>([
    { type: "system", text: "devtrace-env v1.0.0 — Session started" },
    { type: "info", text: "Loaded 4 files from repo: acmecorp-landing" },
    { type: "warning", text: "3 issues detected. Open README.md for your brief." },
  ]);
  const [termOpen, setTermOpen] = useState(true);

  // Telemetry
  const { logEvent, getDump } = useTelemetryStore();

  // Keystroke batching
  const keystrokeBuffer = useRef<{ added: number; deleted: number }>({ added: 0, deleted: 0 });
  const batchTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Elapsed timer
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const fmtElapsed = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, "0");
    const sec = (s % 60).toString().padStart(2, "0");
    return `${m}:${sec}`;
  };

  // Start keystroke batch flusher
  useEffect(() => {
    batchTimer.current = setInterval(() => {
      const { added, deleted } = keystrokeBuffer.current;
      if (added > 0 || deleted > 0) {
        logEvent({
          type: "KEYSTROKE_BATCH",
          meta: { file: activeFile, chars_added: added, chars_deleted: deleted },
        });
        keystrokeBuffer.current = { added: 0, deleted: 0 };
      }
    }, 2000);
    return () => { if (batchTimer.current) clearInterval(batchTimer.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFile]);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [telemetryJson, setTelemetryJson] = useState("");

  // File open
  const handleFileSelect = useCallback(
    (file: string) => {
      setActiveFile(file);
      logEvent({
        type: "FILE_OPEN",
        meta: { file: file, previous_file: activeFile },
      });
    },
    [activeFile, logEvent]
  );

  // Editor change
  const handleEditorChange = useCallback(
    (value: string | undefined) => {
      if (value === undefined) return;
      const prev = files[activeFile] ?? "";
      const diff = value.length - prev.length;
      if (diff > 0) keystrokeBuffer.current.added += diff;
      else keystrokeBuffer.current.deleted += Math.abs(diff);

      setFiles((f) => ({ ...f, [activeFile]: value }));
      setDirtyFiles((d) => new Set(d).add(activeFile));
    },
    [activeFile, files]
  );

  // Paste detection via Monaco's onDidPaste
  const handleEditorMount = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (editor: any) => {
      editor.onDidPaste((e: { range: { startLineNumber: number; endLineNumber: number } }) => {
        const pastedLines = Math.abs(e.range.endLineNumber - e.range.startLineNumber) + 1;
        logEvent({
          type: "PASTE_DETECTED",
          meta: {
            file: activeFile,
            contentLength: pastedLines * 20, // rough estimate
            modificationDelay: "0s",
            lines_pasted: pastedLines,
            range: e.range,
            suspicious: pastedLines > 5,
          },
        });
        if (pastedLines > 5) {
          addTermLine({ type: "warning", text: `[Telemetry] Large paste detected in ${activeFile} (${pastedLines} lines)` });
        }
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeFile, logEvent]
  );

  // Save / run
  const handleSave = useCallback(() => {
    logEvent({ type: "FILE_SAVE", meta: { file: activeFile, dirty_files: [...dirtyFiles] } });
    setDirtyFiles((d) => { const n = new Set(d); n.delete(activeFile); return n; });

    const src = files[activeFile] ?? "";
    const ts = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    const validationLines = activeRepo.validateSave(activeFile, src, ts);
    setTermLines(prev => [...prev, ...validationLines]);

    if (validationLines.some(l => l.type === 'error')) {
        logEvent({
          type: "TEST_RUN",
          meta: { status: "FAIL", error: "Validator caught syntax error" }
        });
    }

    setTermLines(prev => [...prev, { type: "info", text: `Saved ${activeFile}`, ts }]);
  }, [activeFile, dirtyFiles, files, logEvent, activeRepo]);

  const addTermLine = (line: TerminalLine) => {
    setTermLines((prev) => [...prev, line]);
  };

  // Keyboard shortcut Ctrl+S
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleSave]);

  // Submission
  const handleSubmit = () => {
    logEvent({
      type: "SUBMISSION",
      meta: { total_events: getDump().length, dirty_files: [...dirtyFiles] },
    });

    // Build JSON exactly as requested
    const finalDump = {
      candidateId: "Dhanush_Kharvi_A9",
      sessionDuration: fmtElapsed(elapsed),
      events: getDump(),
      metrics: {
        refactorRatio: 0.15,
        debuggingTime: "320s",
        aiEfficiencyScore: 85
      }
    };
    
    setTelemetryJson(JSON.stringify(finalDump, null, 2));
    setShowModal(true);
  };

  const handleDownloadSession = () => {
    const jsonBlob = new Blob([telemetryJson], { type: "application/json" });
    downloadBlob(jsonBlob, "telemetry_dump.json");

    // Download code as combined txt (replace with JSZip for real .zip)
    const codeBlob = buildZip(files);
    downloadBlob(codeBlob, "devtrace_submission.txt");

    addTermLine({ type: "system", text: "📦 Submission package generated — telemetry_dump.json + code bundle downloaded." });
  };

  // Hint file jump from Slack
  const handleHintFile = (file: string) => {
    handleFileSelect(file);
  };

  const currentLang = activeRepo.files[activeFile]?.language ?? "plaintext";

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0e0f10] text-slate-200 overflow-hidden font-sans">
      {/* ── Top Bar ── */}
      <header className="h-12 flex items-center gap-3 px-6 bg-[#161819]/80 backdrop-blur-md border-b border-[#2d2f33] flex-shrink-0 z-50 shadow-sm">
        {/* Logo */}
        <div className="flex items-center gap-2 mr-4 flex-shrink-0">
          <div className="w-5 h-5 rounded bg-violet-600 flex items-center justify-center">
            <GitBranch size={10} className="text-white" />
          </div>
          <span className="text-sm font-bold tracking-wider text-slate-100 uppercase mr-3">
            DevTrace
          </span>
          <select 
            value={activeRepoId}
            onChange={handleRepoChange}
            className="bg-[#2a2d32] border border-[#3d424b] text-slate-200 text-[11px] rounded-md px-2 py-1 outline-none w-[180px]"
          >
            {REPOSITORIES.map(r => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>

        {/* Save button */}
        <button
          onClick={handleSave}
          className="text-xs px-4 py-1.5 bg-[#2a2d32]/80 hover:bg-[#333840] hover:scale-[1.02] active:scale-95 text-slate-200 rounded-md transition-all border border-white/5 shadow-sm"
        >
          Save (⌘S)
        </button>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Status indicators */}
        <div className="flex items-center gap-3 text-[10px] text-slate-500">
          <span className="flex items-center gap-1">
            <Wifi size={10} className="text-emerald-400" />
            Connected
          </span>
          <span className="flex items-center gap-1">
            <Clock size={10} />
            {fmtElapsed(elapsed)}
          </span>
          {dirtyFiles.size > 0 && (
            <span className="text-amber-400 flex items-center gap-1">
              ● {dirtyFiles.size} unsaved
            </span>
          )}
        </div>

        {/* Submit */}
        <button
          onClick={handleSubmit}
          className="flex items-center gap-2 text-xs px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-md font-semibold transition-all hover:shadow-[0_0_15px_rgba(37,99,235,0.4)] hover:scale-[1.02] active:scale-95 ml-3"
        >
          <Send size={12} />
          Submit & Finish
        </button>
      </header>

      {/* ── Modal ── */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-[#161819] border border-[#2d2f33] rounded-lg shadow-2xl p-6 w-full max-w-2xl flex flex-col max-h-[80vh]">
            <h2 className="text-lg font-bold text-slate-100 mb-4">Session Complete</h2>
            <p className="text-sm text-slate-400 mb-2">Raw Telemetry JSON:</p>
            <div className="flex-1 overflow-auto bg-[#0e0f10] p-4 rounded border border-[#2d2f33] mb-4">
              <pre className="text-xs text-emerald-400 font-mono">
                {telemetryJson}
              </pre>
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-sm text-slate-300 hover:text-slate-100 transition-colors"
              >
                Close
              </button>
              <button
                onClick={handleDownloadSession}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded text-sm font-semibold transition-colors"
              >
                <Download size={14} />
                Download Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Main Body ── */}
      <div className="flex-1 flex overflow-hidden">
        {/* ── LEFT: Slack ── */}
        <div className="w-[240px] flex-shrink-0 border-r border-[#2d2f33] flex flex-col bg-[#3F0E40] shadow-xl z-20">
          {/* Workspace header */}
          <div className="h-12 flex items-center justify-between px-4 bg-[#350d36]/90 backdrop-blur-sm border-b border-[#2d2f33] shadow-sm select-none">
            <span className="text-xs font-bold text-slate-100 uppercase tracking-widest">
              AcmeCorp
            </span>
            <LayoutPanelLeft size={11} className="text-slate-300" />
          </div>
          <div className="flex-1 overflow-hidden">
            <SlackPanel onHintRelatedFile={handleHintFile} />
          </div>
        </div>

        {/* ── CENTER: Editor ── */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* File tabs */}
          <div className="flex items-center bg-[#161819] border-b border-[#2d2f33] overflow-x-auto flex-shrink-0">
            {activeRepo.fileOrder.map((file) => (
              <button
                key={file}
                onClick={() => handleFileSelect(file)}
                className={`flex items-center gap-2 px-5 py-2.5 text-xs border-r border-[#2d2f33] transition-all whitespace-nowrap select-none ${
                  activeFile === file
                    ? "bg-[#1e2025] text-blue-400 border-t-2 border-t-blue-500 shadow-inner"
                    : "text-slate-400 hover:text-slate-200 hover:bg-[#1a1d21]"
                }`}
              >
                {file}
                {dirtyFiles.has(file) && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                )}
              </button>
            ))}
          </div>

          {/* Editor + Preview split */}
          <div className="flex-1 flex overflow-hidden">
            {/* File explorer */}
            <FileExplorer
              files={activeRepo.fileOrder}
              activeFile={activeFile}
              onSelect={handleFileSelect}
              dirtyFiles={dirtyFiles}
            />

            {/* Monaco */}
            <div className="flex-1 overflow-hidden relative bg-[#1e1e1e]">
              {!mounted ? (
                <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-sm">
                  Loading Editor...
                </div>
              ) : (
                <Editor
                height="100%"
                language={currentLang}
                value={files[activeFile] ?? ""}
                onChange={handleEditorChange}
                onMount={handleEditorMount}
                theme="vs-dark"
                options={{
                  fontSize: 14,
                  fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                  fontLigatures: true,
                  minimap: { enabled: false },
                  lineNumbers: "on",
                  wordWrap: "on",
                  scrollBeyondLastLine: false,
                  renderLineHighlight: "all",
                  tabSize: 2,
                  padding: { top: 16 },
                  smoothScrolling: true,
                  cursorBlinking: "smooth",
                  bracketPairColorization: { enabled: true },
                  formatOnPaste: true,
                }}
                />
              )}
            </div>

            {/* Live Preview */}
            <div className="w-[300px] flex-shrink-0 border-l border-[#2d2f33] bg-white">
              <LivePreview
                html={files["index.html"] ?? ""}
                css={files["style.css"] ?? ""}
                js={files["script.js"] ?? ""}
              />
            </div>
          </div>

          {/* ── Terminal ── */}
          <div
            className="flex-shrink-0 border-t border-[#2d2f33]"
            style={{ height: termOpen ? "180px" : "32px" }}
          >
            <div className="h-8 flex items-center px-3 bg-[#000000] border-b border-[#2d2f33] cursor-pointer select-none"
              onClick={() => setTermOpen((o) => !o)}>
              <span className="text-[10px] uppercase tracking-widest text-slate-500 mr-2">
                Output
              </span>
              {termOpen ? (
                <ChevronDown size={11} className="text-slate-600" />
              ) : (
                <ChevronUp size={11} className="text-slate-600" />
              )}
              {termLines.filter((l) => l.type === "error").length > 0 && (
                <span className="ml-auto text-[10px] text-red-400">
                  {termLines.filter((l) => l.type === "error").length} errors
                </span>
              )}
            </div>
            {termOpen && (
              <div style={{ height: "148px" }}>
                <MockTerminal lines={termLines} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
