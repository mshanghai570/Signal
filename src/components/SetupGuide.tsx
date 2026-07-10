import React, { useState } from 'react';
import { 
  Terminal, ShieldCheck, Sparkles, BookOpen, 
  HelpCircle, ChevronRight, CheckSquare, Layers, AlertTriangle 
} from 'lucide-react';

export default function SetupGuide() {
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    {
      title: "1. Swift Package Dependency",
      description: "Integrate llama.cpp directly in your Xcode project or Package.swift.",
      content: (
        <div className="space-y-3.5 text-xs leading-relaxed text-[#B2B7BC]">
          <p>
            You can integrate llama.cpp as a direct dependency within Xcode or via Swift Package Manager:
          </p>
          <div className="bg-[#111214] border border-white/5 rounded-xl p-3.5 space-y-2">
            <h5 className="font-bold text-[#ECECEC] text-xs uppercase tracking-wide">Method A: Xcode GUI Setup</h5>
            <ol className="list-decimal pl-4 space-y-1.5 text-[#B2B7BC]">
              <li>Open your project in Xcode.</li>
              <li>Go to <strong className="text-[#ECECEC]">File &gt; Add Package Dependencies...</strong></li>
              <li>Enter the GitHub repository URL: <code className="bg-[#24272B] border border-white/5 px-1.5 py-0.5 rounded-sm font-mono text-[10px] text-[#6E9C96]">https://github.com/ggerganov/llama.cpp</code></li>
              <li>Set Dependency Rule to <strong className="text-[#ECECEC]">Branch</strong> and type <code className="font-mono text-[#8EA48F]">master</code>.</li>
              <li>Add the package to your iOS target, selecting the <code className="font-mono text-[#8EA48F]">llama</code> library.</li>
            </ol>
          </div>
          <div className="bg-[#111214] border border-white/5 rounded-xl p-3.5 space-y-2">
            <h5 className="font-bold text-[#ECECEC] text-xs uppercase tracking-wide">Method B: Swift Package Interoperability</h5>
            <p>
              If your app is built as a Swift Package, copy and paste the dependency configuration in our <strong className="text-[#6E9C96]">Package.swift</strong> code tab into your Package.swift manifest.
            </p>
          </div>
        </div>
      )
    },
    {
      title: "2. Compiler Flags for Metal Support",
      description: "Enable hardware-accelerated shaders for Apple Silicon A-series chips.",
      content: (
        <div className="space-y-3.5 text-xs leading-relaxed text-[#B2B7BC]">
          <p>
            To activate GPU acceleration on your iPhone, you need to compile the underlying GGML library with Metal parameters enabled:
          </p>
          <div className="bg-[#111214] border border-white/5 rounded-xl p-3.5 space-y-3">
            <p className="font-semibold text-[#ECECEC] uppercase tracking-wide text-[10.5px]">Configuring Target Settings in Xcode:</p>
            <ol className="list-decimal pl-4 space-y-1.5">
              <li>Select your main project file in the Xcode sidebar.</li>
              <li>Choose your application target under the <strong className="text-[#ECECEC]">Targets</strong> section.</li>
              <li>Click the <strong className="text-[#ECECEC]">Build Settings</strong> tab.</li>
              <li>Search for <strong className="text-[#ECECEC]">Other C Flags</strong> (<code className="font-mono">OTHER_CFLAGS</code>) and add:
                <div className="mt-1 font-mono text-[10.5px] bg-[#24272B] text-[#6E9C96] p-2 rounded-md border border-white/5">
                  -DGGML_USE_METAL -DGGML_METAL_NDEBUG
                </div>
              </li>
              <li>Search for <strong className="text-[#ECECEC]">Swift C++ Interoperability</strong> (<code className="font-mono text-[#ECECEC]">SWIFT_CXX_INTEROPERABILITY_MODE</code>) and set it to:
                <div className="mt-1 font-mono font-semibold text-[#8EA48F]">
                  C++ / Objective-C++
                </div>
              </li>
            </ol>
          </div>
        </div>
      )
    },
    {
      title: "3. Importing Models (iPhone Files Sandbox)",
      description: "How to transfer .gguf files to your iPhone and load them using UIDocumentPickerViewController.",
      content: (
        <div className="space-y-3.5 text-xs leading-relaxed text-[#B2B7BC]">
          <p>
            Since iOS applications run in highly secure sandboxed directories, we must copy downloaded models from external locations into our sandbox container.
          </p>
          <div className="bg-[#111214] border border-white/5 rounded-xl p-3.5 space-y-2">
            <h5 className="font-bold text-[#ECECEC] text-[10.5px] uppercase tracking-wide">Setting up sandbox access:</h5>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                Our <code className="font-mono text-[#6E9C96]">ModelManager.swift</code> class is configured to automatically handle security-scoped URLs returned by <code className="font-mono text-[#6E9C96]">UIDocumentPickerViewController</code>.
              </li>
              <li>
                We make sure to invoke <code className="font-mono text-[#6E9C96]">startAccessingSecurityScopedResource()</code> on the picked file URL, perform the copy operation, and always call <code className="font-mono text-[#6E9C96]">stopAccessingSecurityScopedResource()</code> in a <code className="font-mono text-[#6E9C96]">defer</code> block to prevent security leaks.
              </li>
            </ul>
          </div>
          <div className="bg-[#111214] border border-white/5 rounded-xl p-3.5 space-y-2">
            <h5 className="font-bold text-[#ECECEC] text-[10.5px] uppercase tracking-wide">Testing on Device:</h5>
            <ol className="list-decimal pl-4 space-y-1">
              <li>Download a lightweight GGUF model (like Phi-3-Mini Q4 or Gemma-2-2B Q4) on your Mac.</li>
              <li>AirDrop the `.gguf` file to your iPhone and save it to the <strong className="text-[#ECECEC]">Files App</strong>.</li>
              <li>Launch your app, tap <strong className="text-[#6E9C96]">Import</strong>, choose the file, and watch the local copy complete!</li>
            </ol>
          </div>
        </div>
      )
    },
    {
      title: "4. iOS RAM Limits & Metal Tuning",
      description: "Optimizing memory maps and avoiding iOS Jetsam crashes on 6GB or 8GB iPhones.",
      content: (
        <div className="space-y-3.5 text-xs leading-relaxed text-[#B2B7BC]">
          <p>
            Executing local models on mobile devices requires absolute discipline with RAM allocation, as iOS aggressively kills background apps that exceed their budget.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="bg-[#B66A6A]/10 border border-[#B66A6A]/25 p-3.5 rounded-xl">
              <div className="flex items-center gap-1.5 text-[#B66A6A] font-bold mb-1.5 font-mono uppercase text-[10px]">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Memory Thresholds</span>
              </div>
              <ul className="list-disc pl-4 space-y-1.5 text-[#B2B7BC] text-[11px]">
                <li><strong>iPhone 15 Pro / Pro Max</strong>: 8GB RAM (max app limit ~5.5GB). Ideal for 3B-8B models quantized to Q4.</li>
                <li><strong>iPhone 14 / 15 Standard</strong>: 6GB RAM (max app limit ~3.8GB). Best limited to 1.5B-3B quantized models.</li>
              </ul>
            </div>
            <div className="bg-[#5F9B74]/10 border border-[#5F9B74]/25 p-3.5 rounded-xl">
              <div className="flex items-center gap-1.5 text-[#5F9B74] font-bold mb-1.5 font-mono uppercase text-[10px]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Optimization Practices</span>
              </div>
              <ul className="list-disc pl-4 space-y-1.5 text-[#B2B7BC] text-[11px]">
                <li><strong>Memory-Mapped files (mmap)</strong>: Enabled by default in llama.cpp to load weights instantly without loading everything to dirty memory.</li>
                <li><strong>Unload when idle</strong>: Trigger <code className="font-mono text-[#6E9C96]">unloadModel()</code> when the view disappears or background transitions occur.</li>
              </ul>
            </div>
          </div>
        </div>
      )
    }
  ];

  return (
    <div className="bg-[#1A1C1F] rounded-2xl border border-white/5 shadow-xl p-6 space-y-6 h-full flex flex-col justify-between text-[#ECECEC]">
      <div>
        <div className="flex items-center gap-2 mb-4 border-b border-white/5 pb-3.5">
          <BookOpen className="w-5 h-5 text-[#6E9C96]" />
          <h2 className="font-bold text-[#ECECEC] text-base tracking-tight uppercase tracking-wider">iOS llama.cpp Integration Guide</h2>
        </div>

        {/* Steps Side bar & content layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-4 space-y-1.5">
            {steps.map((step, index) => {
              const isActive = index === activeStep;
              return (
                <button
                  key={index}
                  onClick={() => setActiveStep(index)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-all group border ${
                    isActive 
                      ? 'bg-[#6E9C96]/10 text-[#6E9C96] border-[#6E9C96]/30' 
                      : 'text-[#767C82] hover:text-[#ECECEC] hover:bg-white/5 border-transparent'
                  }`}
                >
                  <div className="flex flex-col">
                    <span className="font-medium">{step.title.split('. ')[1]}</span>
                    <span className="text-[10px] font-normal text-[#565B60] group-hover:text-[#767C82] line-clamp-1 mt-0.5 font-mono">
                      {step.description}
                    </span>
                  </div>
                  <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isActive ? 'translate-x-0.5 text-[#6E9C96]' : 'text-[#565B60]'}`} />
                </button>
              );
            })}
          </div>

          <div className="md:col-span-8 bg-[#111214]/65 border border-white/5 rounded-2xl p-4.5 min-h-[250px] flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-3.5">
                <span className="text-[9px] font-mono uppercase font-bold text-[#6E9C96] bg-[#6E9C96]/10 px-2 py-0.5 rounded-md border border-[#6E9C96]/20">
                  Step {activeStep + 1}
                </span>
                <h4 className="font-bold text-[#ECECEC] text-sm">{steps[activeStep].title}</h4>
              </div>
              <div className="mt-3">
                {steps[activeStep].content}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Integration Tips footer */}
      <div className="bg-[#111214] rounded-xl p-4 mt-6 text-xs text-[#B2B7BC] flex items-start gap-3 border border-white/5 font-mono">
        <Terminal className="w-5 h-5 text-[#6E9C96] flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <span className="font-bold text-[#ECECEC] text-xs uppercase tracking-wide">A17 Pro SoC / Metal Performance Expectation</span>
          <p className="text-[11px] leading-relaxed text-[#767C82]">
            When compiled with <code className="text-[#6E9C96]">-DGGML_USE_METAL</code>, local evaluation on the iPhone 15 Pro GPU runs at approximately 26-30 tokens per second for Phi-3-Mini (3.8B parameters quantized to 4-bit) or Gemma-2-2B-IT, matching standard cloud LLM latency with perfect security, complete privacy, and zero operational API costs.
          </p>
        </div>
      </div>
    </div>
  );
}
