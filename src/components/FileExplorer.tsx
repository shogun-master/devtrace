"use client";

import { FileText, FileCode2, FileJson, BookOpen } from "lucide-react";

const FILE_ICONS: Record<string, React.ReactNode> = {
  "index.html": <FileCode2 size={13} className="text-orange-400" />,
  "style.css": <FileCode2 size={13} className="text-blue-400" />,
  "script.js": <FileText size={13} className="text-yellow-400" />,
  "README.md": <BookOpen size={13} className="text-emerald-400" />,
};

interface Props {
  files: string[];
  activeFile: string;
  onSelect: (file: string) => void;
  dirtyFiles: Set<string>;
}

export default function FileExplorer({ files, activeFile, onSelect, dirtyFiles }: Props) {
  return (
    <div className="w-[200px] flex-shrink-0 bg-[#1e1e1e] border-r border-[#2d2f33] flex flex-col">
      <div className="px-3 py-2 text-[10px] uppercase tracking-widest text-slate-600 font-semibold border-b border-[#2d2f33]">
        Explorer
      </div>
      <div className="py-1">
        {files.map((file) => (
          <button
            key={file}
            onClick={() => onSelect(file)}
            className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs transition-colors text-left group ${
              activeFile === file
                ? "bg-[#2a2d32] text-slate-100"
                : "text-slate-400 hover:bg-[#1e2125] hover:text-slate-200"
            }`}
          >
            {FILE_ICONS[file] ?? <FileJson size={13} className="text-slate-500" />}
            <span className="flex-1 truncate">{file}</span>
            {dirtyFiles.has(file) && (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
