import React, { useEffect, useRef } from 'react';
import { Terminal, Shield, RefreshCw } from 'lucide-react';
import { ConsoleLog } from '../types';

interface LlamaConsoleProps {
  logs: ConsoleLog[];
  onClear: () => void;
}

export default function LlamaConsole({ logs, onClear }: LlamaConsoleProps) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  return (
    <div className="bg-[#111214] rounded-2xl border border-white/5 shadow-2xl flex flex-col h-64 overflow-hidden font-mono text-xs text-[#B2B7BC]">
      {/* Terminal Header */}
      <div className="bg-[#1A1C1F] px-4 py-2.5 flex items-center justify-between border-b border-white/5">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-[#6E9C96]" />
          <span className="font-semibold text-[#ECECEC] text-[11px] uppercase tracking-wider">llama.cpp receiver stream</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 px-2.5 py-0.5 bg-[#6E9C96]/10 border border-[#6E9C96]/25 text-[9px] rounded-full text-[#6E9C96] font-medium tracking-wide uppercase">
            <Shield className="w-3 h-3 text-[#6E9C96]" /> Metal GPU
          </span>
          <button 
            onClick={onClear}
            className="text-[#767C82] hover:text-[#ECECEC] transition-colors"
            title="Clear Stream"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Terminal Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-[#111214]/60">
        {logs.length === 0 ? (
          <div className="text-[#767C82] italic text-center py-12">
            Receiver idle. Calibrate GGUF layer settings.
          </div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="flex gap-2 leading-relaxed text-[11px]">
              <span className="text-[#565B60] select-none">[{log.timestamp}]</span>
              <span className={`
                ${log.type === 'error' ? 'text-[#B66A6A] font-bold' : ''}
                ${log.type === 'warning' ? 'text-[#C9A15A]' : ''}
                ${log.type === 'success' ? 'text-[#5F9B74]' : ''}
                ${log.type === 'info' ? 'text-[#B2B7BC]' : ''}
              `}>
                {log.message}
              </span>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
