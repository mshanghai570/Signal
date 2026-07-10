import React, { useState } from 'react';
import { FileCode, Copy, Check, Info, Code2, Download } from 'lucide-react';
import { CodeFile } from '../types';

interface CodeViewerProps {
  files: CodeFile[];
}

export default function CodeViewer({ files }: CodeViewerProps) {
  const [selectedId, setSelectedId] = useState(files[1].id); // Default to ModelManager.swift
  const [copied, setCopied] = useState(false);

  const activeFile = files.find(f => f.id === selectedId) || files[1];

  const handleCopy = () => {
    navigator.clipboard.writeText(activeFile.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadFile = () => {
    const element = document.createElement("a");
    const file = new Blob([activeFile.code], { type: 'text/plain;charset=utf-8' });
    element.href = URL.createObjectURL(file);
    element.download = activeFile.fileName;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="bg-[#1A1C1F] rounded-2xl border border-white/5 shadow-xl overflow-hidden flex flex-col h-full min-h-[600px] text-[#ECECEC]">
      
      {/* Tab Navigation */}
      <div className="bg-[#111214] p-2 border-b border-white/5 overflow-x-auto flex gap-1.5 scrollbar-thin">
        {files.map((file) => {
          const isActive = file.id === selectedId;
          return (
            <button
              key={file.id}
              onClick={() => {
                setSelectedId(file.id);
                setCopied(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-mono font-medium rounded-lg whitespace-nowrap transition-all ${
                isActive 
                  ? 'bg-[#6E9C96]/15 text-[#6E9C96] border border-[#6E9C96]/30 shadow-xs' 
                  : 'text-[#767C82] hover:text-[#ECECEC] hover:bg-white/5 border border-transparent'
              }`}
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>{file.fileName}</span>
            </button>
          );
        })}
      </div>

      {/* Code Details & Utility bar */}
      <div className="px-5 py-4 border-b border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#1A1C1F]">
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <span className="font-bold text-[#ECECEC] text-sm tracking-tight">{activeFile.fileName}</span>
            <span className="text-[10px] bg-[#111214] border border-white/5 text-[#767C82] rounded-md px-2 py-0.5 font-mono">
              {activeFile.path}
            </span>
          </div>
          <p className="text-xs text-[#B2B7BC] leading-relaxed max-w-xl">{activeFile.description}</p>
        </div>

        {/* Copy / Download Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={downloadFile}
            className="flex items-center gap-1 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-[#ECECEC] border border-white/5 rounded-lg text-xs font-mono font-medium transition-colors"
            title="Download Swift source file"
          >
            <Download className="w-3.5 h-3.5 text-[#70859B]" />
            <span>Download</span>
          </button>
          
          <button
            onClick={handleCopy}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-all border ${
              copied 
                ? 'bg-[#5F9B74]/10 border-[#5F9B74]/40 text-[#5F9B74]' 
                : 'bg-[#6E9C96]/10 hover:bg-[#6E9C96]/20 border-[#6E9C96]/30 text-[#6E9C96]'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Code Editor Preview */}
      <div className="flex-1 bg-[#111214]/90 overflow-auto relative font-mono text-xs text-[#B2B7BC] leading-relaxed p-5 flex">
        <pre className="w-full h-full overflow-x-auto whitespace-pre selection:bg-[#6E9C96]/35 selection:text-white">
          <code className="block w-full">{activeFile.code}</code>
        </pre>
      </div>
    </div>
  );
}
