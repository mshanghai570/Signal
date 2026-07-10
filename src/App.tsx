import React, { useState, useEffect } from 'react';
import { 
  Terminal, ShieldCheck, Cpu, Layers, Code2, 
  BookOpen, HelpCircle, HardDrive, Smartphone, CheckCircle, Plus, 
  History, Settings, Info, Shield, Download, DownloadCloud,
  ChevronRight, Share2, Upload, Trash2, Eye, SlidersHorizontal, Sliders, Check
} from 'lucide-react';
import { GGUFModel, CodeFile, ConsoleLog, SimulatorSettings } from './types';
import { swiftCodeFiles } from './data/swiftCode';
import PhoneSimulator from './components/PhoneSimulator';
import CodeViewer from './components/CodeViewer';
import SetupGuide from './components/SetupGuide';
import LlamaConsole from './components/LlamaConsole';

const DEFAULT_SETTINGS: SimulatorSettings = {
  theme: 'dark',
  analogIntensity: 80,
  filmGrain: 15,
  scanlineStrength: 25,
  animationSpeed: 1.0,
  accentColor: 'teal',
  defaultModel: 'phi-3-mini',
  contextLength: 2048,
  temperature: 0.7,
  topP: 0.9,
  maxTokens: 512,
  seed: 42,
  systemPrompt: 'You are a helpful assistant on iPhone.',
  metalAcceleration: true,
  gpuLayers: 32,
  cpuThreads: 6,
  memoryUsage: 'Unified VRAM: 2.2 GB active',
  autoUnload: true,
  localOnly: true,
  noInternet: true,
  hapticFeedback: true,
  typingAnimation: true,
  soundEffects: false,
  autoScroll: true,
  dynamicType: true,
  modelPrompts: {
    'phi-3-mini': { title: 'Productivity Assistant', prompt: 'You are an ultra-fast local assistant. Provide brief, concise, and useful responses for on-the-go productivity.' },
    'llama-3-8b': { title: 'Xcode iOS Engineer', prompt: 'You are an expert iOS and Swift compiler diagnostics engineer. Assist with memory-safety, performance optimization, and clean architectural design.' },
    'gemma-2-2b': { title: 'Creative Copywriter', prompt: 'You are a creative writer. Assist the user with engaging ideas, slogans, and copy tailored for mobile screens.' }
  },
  autoSummarizeHistory: true,
  contextWindowTokens: 16384,
  summaryInterval: 15,
  keepRecentMessages: 25,
  preserveSystemPrompt: true,
  dynamicContext: true
};

export default function App() {
  const [activeTab, setActiveTab] = useState<'simulator' | 'models' | 'history' | 'settings' | 'code' | 'setup' | 'about'>('simulator');
  const [activeModelId, setActiveModelId] = useState<string>('phi-3-mini');
  
  const [simulatorState, setSimulatorState] = useState({
    isLoaded: true,
    isGenerating: false,
    isInterrupted: false
  });

  // Load and save settings to LocalStorage
  const [settings, setSettings] = useState<SimulatorSettings>(() => {
    const saved = localStorage.getItem('signal_simulator_settings');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // ignore
      }
    }
    return DEFAULT_SETTINGS;
  });

  useEffect(() => {
    localStorage.setItem('signal_simulator_settings', JSON.stringify(settings));
  }, [settings]);

  // Synchronize top-level theme with settings
  useEffect(() => {
    if (settings.theme === 'light') {
      document.body.classList.add('light-vibe');
      document.body.style.backgroundColor = '#ECECEC';
      document.body.style.color = '#111214';
    } else {
      document.body.classList.remove('light-vibe');
      document.body.style.backgroundColor = '#111214';
      document.body.style.color = '#ECECEC';
    }
  }, [settings.theme]);

  const getAppAccent = () => {
    if (simulatorState.isInterrupted) {
      return {
        color: 'text-[#C9A15A]',
        bg: 'bg-[#C9A15A]/10',
        border: 'border-[#C9A15A]/30',
        borderRaw: '#C9A15A/30',
        glow: 'shadow-[0_0_8px_#C9A15A]',
        badge: 'bg-[#C9A15A]/10 border-[#C9A15A]/20 text-[#C9A15A]',
        text: 'text-[#C9A15A]',
        hex: '#C9A15A'
      };
    }

    const choiceColor = settings.accentColor;
    const colorMap = {
      teal: { hex: '#6E9C96', textClass: 'text-[#6E9C96]', bgClass: 'bg-[#6E9C96]/10', borderClass: 'border-[#6E9C96]/30', badge: 'bg-[#6E9C96]/10 border-[#6E9C96]/20 text-[#6E9C96]' },
      amber: { hex: '#C9A15A', textClass: 'text-[#C9A15A]', bgClass: 'bg-[#C9A15A]/10', borderClass: 'border-[#C9A15A]/30', badge: 'bg-[#C9A15A]/10 border-[#C9A15A]/20 text-[#C9A15A]' },
      green: { hex: '#5F9B74', textClass: 'text-[#5F9B74]', bgClass: 'bg-[#5F9B74]/10', borderClass: 'border-[#5F9B74]/30', badge: 'bg-[#5F9B74]/10 border-[#5F9B74]/20 text-[#5F9B74]' },
      purple: { hex: '#8A7FA3', textClass: 'text-[#8A7FA3]', bgClass: 'bg-[#8A7FA3]/10', borderClass: 'border-[#8A7FA3]/30', badge: 'bg-[#8A7FA3]/10 border-[#8A7FA3]/20 text-[#8A7FA3]' },
      gray: { hex: '#B2B7BC', textClass: 'text-[#B2B7BC]', bgClass: 'bg-white/5', borderClass: 'border-white/10', badge: 'bg-[#767C82]/10 border-[#767C82]/20 text-[#767C82]' }
    };

    const choice = colorMap[choiceColor] || colorMap.teal;

    if (simulatorState.isGenerating) {
      return {
        color: choice.textClass,
        bg: choice.bgClass,
        border: choice.borderClass,
        borderRaw: choice.borderClass.replace('border-', ''),
        glow: `shadow-[0_0_12px_${choice.hex}] animate-pulse`,
        badge: `${choice.badge} animate-pulse`,
        text: choice.textClass,
        hex: choice.hex
      };
    }
    if (simulatorState.isLoaded) {
      return {
        color: choice.textClass,
        bg: choice.bgClass,
        border: choice.borderClass,
        borderRaw: choice.borderClass.replace('border-', ''),
        glow: `shadow-[0_0_8px_${choice.hex}]`,
        badge: choice.badge,
        text: choice.textClass,
        hex: choice.hex
      };
    }
    // Idle (grayscale)
    return {
      color: 'text-[#767C82]',
      bg: 'bg-white/5',
      border: 'border-white/10',
      borderRaw: 'white/10',
      glow: 'shadow-none',
      badge: 'bg-[#767C82]/10 border-[#767C82]/20 text-[#767C82]',
      text: 'text-[#767C82]',
      hex: '#767C82'
    };
  };

  const appAccent = getAppAccent();
  
  // Console logs state
  const [logs, setLogs] = useState<ConsoleLog[]>([
    {
      id: 'log-1',
      timestamp: '13:39:07',
      type: 'info',
      message: 'SwiftUI llama.cpp local development workspace initialized.'
    },
    {
      id: 'log-2',
      timestamp: '13:39:08',
      type: 'info',
      message: 'Hardware Target: iPhone 15 Pro (A17 Pro SoC, 8GB Unified RAM).'
    },
    {
      id: 'log-3',
      timestamp: '13:39:09',
      type: 'success',
      message: 'System capabilities verified: SWIFT_CXX_INTEROPERABILITY = true'
    },
    {
      id: 'log-4',
      timestamp: '13:39:10',
      type: 'warning',
      message: 'No custom model in sandbox. Click "Import GGUF" in weights center to copy weights.'
    }
  ]);

  // Models database state
  const [models, setModels] = useState<GGUFModel[]>([
    {
      id: 'llama-3-8b',
      name: 'llama-3-8b-instruct.Q4_K_M.gguf',
      sizeGB: 4.8,
      params: '8B',
      quantization: 'Q4_K_M (4-bit)',
      status: 'not_imported'
    },
    {
      id: 'phi-3-mini',
      name: 'phi-3-mini-4k.Q4_K_M.gguf',
      sizeGB: 2.2,
      params: '3.8B',
      quantization: 'Q4_K_M (4-bit)',
      status: 'imported' // Pre-imported for immediate out-of-the-box convenience
    },
    {
      id: 'gemma-2-2b',
      name: 'gemma-2-2b-it.Q4_K_M.gguf',
      sizeGB: 1.6,
      params: '2.6B',
      quantization: 'Q4_K_M (4-bit)',
      status: 'not_imported'
    }
  ]);

  const handleAddLog = (message: string, type: 'info' | 'warning' | 'success' | 'error') => {
    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];
    setLogs(prev => [
      ...prev,
      {
        id: Math.random().toString(),
        timestamp: timeStr,
        type,
        message
      }
    ]);
  };

  const handleImportModel = (name: string, sizeGB: number) => {
    const exists = models.find(m => m.name === name);
    if (exists) {
      setModels(prev => prev.map(m => m.name === name ? { ...m, status: 'imported' } : m));
    } else {
      const customId = `custom-${Math.random().toString()}`;
      setModels(prev => [
        ...prev,
        {
          id: customId,
          name,
          sizeGB,
          params: 'Custom',
          quantization: 'GGUF',
          isCustom: true,
          status: 'imported',
          addedAt: new Date().toLocaleTimeString()
        }
      ]);
    }
  };

  const NAVIGATION_ITEMS = [
    { id: 'simulator' as const, label: 'Device Simulator', icon: Smartphone },
    { id: 'models' as const, label: 'GGUF Weights Matrix', icon: Cpu },
    { id: 'history' as const, label: 'Historical Sessions', icon: History },
    { id: 'settings' as const, label: 'System Settings', icon: Settings },
    { id: 'code' as const, label: 'Source Code', icon: Code2 },
    { id: 'setup' as const, label: 'Xcode Setup Guide', icon: BookOpen },
    { id: 'about' as const, label: 'About Project', icon: Info },
  ];

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-500 relative overflow-hidden ${
      settings.theme === 'light' ? 'bg-[#ECECEC] text-[#111214]' : 'bg-[#111214] text-[#ECECEC]'
    }`}>
      
      {/* Global CRT tube-style deep vignette overlay around the entire viewport */}
      <div className="absolute inset-0 pointer-events-none z-50 bg-[radial-gradient(circle_at_center,transparent_45%,rgba(10,11,12,0.92)_100%)]"></div>

      {/* Header Panel */}
      <header className={`border-b sticky top-0 z-40 transition-colors duration-500 ${
        settings.theme === 'light' ? 'bg-[#FFFFFF]/70 border-[#111214]/10' : 'bg-[#1A1C1F] border-white/5'
      } backdrop-blur-md`}>
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 border rounded-xl flex items-center justify-center transition-all duration-500 ${
              simulatorState.isInterrupted 
                ? 'bg-[#C9A15A]/10 border-[#C9A15A]/30 text-[#C9A15A] shadow-md shadow-[#C9A15A]/5' 
                : `${appAccent.bg} ${appAccent.border} ${appAccent.color} shadow-md`
            }`}>
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className={`font-bold text-lg tracking-tight uppercase tracking-wider ${
                  settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'
                }`}>Signal</h1>
                <span className={`text-[9px] border font-mono font-bold px-2 py-0.5 rounded uppercase tracking-wider transition-all duration-500 ${
                  simulatorState.isInterrupted 
                    ? 'bg-[#C9A15A]/10 border-[#C9A15A]/20 text-[#C9A15A]' 
                    : appAccent.badge
                }`}>
                  {simulatorState.isInterrupted ? 'Transmission interrupted' : simulatorState.isGenerating ? 'Local inference active' : simulatorState.isLoaded ? 'Signal Acquired' : 'Idle'}
                </span>
              </div>
              <p className={`text-xs font-medium transition-colors duration-500 ${
                settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#B2B7BC]'
              }`}>Production-grade SwiftUI files, Xcode manuals, and live Metal GPU token-streaming simulator.</p>
            </div>
          </div>

          {/* Quick Hardware Spec Board */}
          <div className={`flex items-center gap-4 px-4 py-2.5 rounded-xl border text-xs font-mono transition-colors duration-500 ${
            settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/10' : 'bg-[#111214] border-white/5'
          }`}>
            <div className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full transition-all duration-500 ${
                simulatorState.isInterrupted ? 'bg-[#C9A15A]' : simulatorState.isGenerating ? 'bg-[#6E9C96] animate-pulse shadow-[0_0_4px_#6E9C96]' : simulatorState.isLoaded ? 'bg-[#6E9C96] shadow-[0_0_4px_#6E9C96]' : 'bg-[#767C82]'
              }`} />
              <span className="text-[#767C82]">Arch:</span>
              <span className={`font-bold ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`}>Apple Silicon GPU</span>
            </div>
            <div className="h-4 w-px bg-white/5" />
            <div className="flex items-center gap-1.5">
              <span className="text-[#767C82]">Acceleration:</span>
              <span className={`font-bold transition-colors duration-500 ${appAccent.color}`}>-DGGML_USE_METAL</span>
            </div>
          </div>

        </div>
      </header>

      {/* Native Split View Workspace */}
      <main className="flex-grow max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10">
        
        {/* Left Sidebar Pane - Native iPad Split navigation */}
        <aside className="lg:col-span-3 flex flex-col gap-4">
          <div className={`border rounded-2xl p-4 space-y-1.5 shadow-sm transition-colors duration-500 ${
            settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/10' : 'bg-[#1A1C1F] border-white/5'
          }`}>
            <span className="text-[9px] font-mono font-bold uppercase tracking-widest text-[#767C82] block px-2.5 pb-2 border-b border-white/5">
              SwiftUI Navigation
            </span>
            {NAVIGATION_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-mono font-semibold transition-all duration-300 ${
                    isActive 
                      ? `${appAccent.bg} ${appAccent.color} border border-transparent` 
                      : `text-[#767C82] hover:bg-white/5 border border-transparent ${
                          settings.theme === 'light' ? 'hover:text-[#111214]' : 'hover:text-[#ECECEC]'
                        }`
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Stats sidebar pill */}
          <div className={`border rounded-2xl p-4 space-y-3 font-mono text-[10.5px] transition-colors duration-500 ${
            settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/10' : 'bg-[#1A1C1F] border-white/5'
          }`}>
            <span className="text-[8px] font-bold uppercase tracking-widest text-[#767C82]">Device Sandbox</span>
            <div className="flex justify-between">
              <span className="text-[#767C82]">SoC:</span>
              <span className={`font-semibold ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`}>A17 Pro</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#767C82]">Active GGUFs:</span>
              <span className={`font-semibold ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`}>
                {models.filter(m => m.status === 'imported').length} Documents
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#767C82]">Thread Pool:</span>
              <span className="font-semibold text-[#6E9C96]">{settings.cpuThreads} bound</span>
            </div>
          </div>
        </aside>

        {/* Center Detail Panel - Width shifts on code tabs to give widescreen space */}
        <div className={`flex flex-col gap-6 ${
          activeTab === 'code' || activeTab === 'setup' ? 'lg:col-span-9' : 'lg:col-span-5'
        }`}>
          
          {/* 1. SIMULATOR PANEL */}
          {activeTab === 'simulator' && (
            <div className={`rounded-2xl border p-6 space-y-6 shadow-xl transition-colors duration-500 ${
              settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/10' : 'bg-[#1A1C1F] border-white/5'
            }`}>
              <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-white/5 pb-4 gap-4">
                <div>
                  <h2 className={`font-bold text-base tracking-tight uppercase tracking-wider ${
                    settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'
                  }`}>iOS Sandbox Simulator</h2>
                  <p className={`text-xs ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#B2B7BC]'}`}>
                    Simulate loading local GGUFs and executing character streaming utilizing Apple Metal hardware shaders.
                  </p>
                </div>
              </div>

              {/* iPhone simulated preview wrapper */}
              <div className={`rounded-2xl p-6 border flex items-center justify-center transition-colors duration-500 ${
                settings.theme === 'light' ? 'bg-[#F4F5F6] border-[#111214]/10' : 'bg-[#111214] border-white/5'
              }`}>
                <PhoneSimulator 
                  onAddLog={handleAddLog}
                  activeModelId={activeModelId}
                  setActiveModelId={setActiveModelId}
                  models={models}
                  onImportModel={handleImportModel}
                  onStateChange={setSimulatorState}
                  settings={settings}
                  setSettings={setSettings}
                />
              </div>
            </div>
          )}

          {/* 2. MODELS TAB */}
          {activeTab === 'models' && (
            <div className={`rounded-2xl border p-6 space-y-6 shadow-xl transition-colors duration-500 ${
              settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/10' : 'bg-[#1A1C1F] border-white/5'
            }`}>
              <div>
                <h2 className={`font-bold text-base tracking-tight uppercase tracking-wider ${
                  settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'
                }`}>GGUF Weights Matrix</h2>
                <p className={`text-xs ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#B2B7BC]'}`}>
                  Choose weight archives to load into your iOS application memory footprint. Import external binaries via the pickers.
                </p>
              </div>

              {/* Matrix List Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {models.map((model) => {
                  const isImported = model.status === 'imported';
                  return (
                    <div 
                      key={model.id}
                      className={`border rounded-xl p-4 flex flex-col justify-between h-32 transition-all ${
                        isImported 
                          ? (simulatorState.isInterrupted 
                              ? 'bg-[#111214]/50 border-[#C9A15A]/30 shadow-[0_0_6px_rgba(201,161,90,0.1)]' 
                              : 'bg-[#111214]/50 border-[#6E9C96]/30 shadow-[0_0_6px_rgba(110,156,150,0.1)]'
                            )
                          : 'bg-[#111214]/20 border-white/5 opacity-60 hover:opacity-80'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className={`font-mono text-xs truncate ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`} title={model.name}>
                            {model.name.split('.gguf')[0]}
                          </span>
                          <span className="text-[8px] font-mono font-bold bg-[#1A1C1F] text-[#767C82] border border-white/5 px-1.5 py-0.5 rounded shrink-0">
                            {model.params}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#B2B7BC] font-mono">Payload: {model.sizeGB} GB • Q4_K_M</p>
                      </div>

                      <div className="flex items-center justify-between mt-2.5">
                        {isImported ? (
                          <div className="flex items-center gap-1.5 text-[10px] text-[#8EA48F] font-mono font-bold uppercase tracking-wider">
                            <CheckCircle className="w-3.5 h-3.5 text-[#5F9B74]" />
                            <span>Documents Sandboxed</span>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              handleImportModel(model.name, model.sizeGB);
                              handleAddLog(`Workspace: User manually bypassed HF fetch. Mounted weights to Documents: ${model.name}`, 'success');
                            }}
                            className="bg-white/5 border border-white/10 text-[#6E9C96] hover:border-[#6E9C96]/30 hover:text-[#ECECEC] hover:bg-[#6E9C96]/10 text-[9px] font-mono uppercase font-bold px-2.5 py-1 rounded-md transition-all flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Import Binary</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bg-[#111214] border border-white/5 rounded-xl p-4.5 space-y-2 text-xs text-[#767C82] font-mono">
                <span className="text-[9px] font-bold uppercase tracking-widest text-[#B2B7BC] block">Local Sandboxing rules</span>
                <p>Because iOS prohibits executable downloads from running, GGUF model parameters are treated strictly as data arrays. Thus, we parse, map, and buffer them entirely in the memory footprint without breaching sandboxing codes.</p>
              </div>
            </div>
          )}

          {/* 3. HISTORY TAB */}
          {activeTab === 'history' && (
            <div className={`rounded-2xl border p-6 space-y-6 shadow-xl transition-colors duration-500 ${
              settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/10' : 'bg-[#1A1C1F] border-white/5'
            }`}>
              <div>
                <h2 className={`font-bold text-base tracking-tight uppercase tracking-wider ${
                  settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'
                }`}>Historical Conversations</h2>
                <p className={`text-xs ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#B2B7BC]'}`}>
                  Access previous logs cached in your simulator. Clear cached threads or import external JSON message lists.
                </p>
              </div>

              <div className="space-y-4 font-mono text-xs">
                <div className="bg-[#111214] border border-white/5 rounded-xl p-4 space-y-3">
                  <span className="text-[9px] font-bold uppercase text-[#B2B7BC] block">Stored Conversations</span>
                  <p className="text-[#767C82]">Stored logs are mapped strictly to LocalStorage. Turn off the simulator or delete active messages to purge threads completely.</p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                    <div className="p-3 bg-[#1A1C1F] border border-white/5 rounded-xl flex flex-col justify-between h-20">
                      <span className="font-bold text-[#ECECEC] block">Metal Performance Thread</span>
                      <span className="text-[9px] text-[#767C82]">Created 2 hours ago • Phi-3-Mini</span>
                    </div>
                    <div className="p-3 bg-[#1A1C1F] border border-white/5 rounded-xl flex flex-col justify-between h-20">
                      <span className="font-bold text-[#ECECEC] block">Swift Concurrency Stream</span>
                      <span className="text-[9px] text-[#767C82]">Created Yesterday • Gemma-2-2B</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-[#111214] border border-white/5 p-4 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="font-bold text-[#ECECEC] block text-[11px]">Chat JSON Export</span>
                      <span className="text-[10px] text-[#767C82]">Download active transcripts locally</span>
                    </div>
                    <button
                      onClick={() => handleAddLog('Manual Export requested. Please use the simulator Export button to fetch raw JSON buffers.', 'info')}
                      className="bg-[#6E9C96]/10 hover:bg-[#6E9C96]/20 text-[#6E9C96] border border-[#6E9C96]/20 px-3 py-1.5 rounded-lg font-bold uppercase text-[9px]"
                    >
                      Export
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4. SETTINGS TAB */}
          {activeTab === 'settings' && (
            <div className={`rounded-2xl border p-6 space-y-6 shadow-xl transition-colors duration-500 ${
              settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/10' : 'bg-[#1A1C1F] border-white/5'
            }`}>
              <div>
                <h2 className={`font-bold text-base tracking-tight uppercase tracking-wider ${
                  settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'
                }`}>Developer Configuration Dashboard</h2>
                <p className={`text-xs ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#B2B7BC]'}`}>
                  Fine-tune system settings of your llama.cpp compiler and Metal compilation parameters. Synced immediately with the iPhone simulator.
                </p>
              </div>

              {/* Complex Settings form */}
              <div className="space-y-6 font-mono text-xs">
                
                {/* Section A */}
                <div className="bg-[#111214] border border-white/5 rounded-xl p-4.5 space-y-4">
                  <span className="text-[9px] font-bold text-[#B2B7BC] uppercase tracking-widest block border-b border-white/5 pb-2">Appearance & CRT Effects</span>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[#767C82] block text-[10px]">Accent Theme</label>
                      <select 
                        value={settings.accentColor}
                        onChange={(e) => setSettings(prev => ({ ...prev, accentColor: e.target.value as any }))}
                        className="bg-[#1A1C1F] border border-white/5 w-full p-2 rounded text-[#ECECEC] text-[11px]"
                      >
                        <option value="teal">Dusty Teal</option>
                        <option value="amber">Amber Glow</option>
                        <option value="green">Forest Green</option>
                        <option value="purple">Cosmic Purple</option>
                        <option value="gray">Grayscale</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[#767C82] block text-[10px]">Theme Mode</label>
                      <select 
                        value={settings.theme}
                        onChange={(e) => setSettings(prev => ({ ...prev, theme: e.target.value as any }))}
                        className="bg-[#1A1C1F] border border-white/5 w-full p-2 rounded text-[#ECECEC] text-[11px]"
                      >
                        <option value="dark">Matte Dark</option>
                        <option value="light">Paper Light</option>
                        <option value="system">System Dependent</option>
                      </select>
                    </div>

                    <div className="space-y-1.5 col-span-2">
                      <div className="flex justify-between text-[11px]">
                        <span>Phosphor Glow Intensity</span>
                        <span>{settings.analogIntensity}%</span>
                      </div>
                      <input 
                        type="range" min="0" max="100" 
                        value={settings.analogIntensity}
                        onChange={(e) => setSettings(prev => ({ ...prev, analogIntensity: Number(e.target.value) }))}
                        className="w-full accent-[#6E9C96]"
                      />
                    </div>
                  </div>
                </div>

                {/* Section B */}
                <div className="bg-[#111214] border border-white/5 rounded-xl p-4.5 space-y-4">
                  <span className="text-[9px] font-bold text-[#B2B7BC] uppercase tracking-widest block border-b border-white/5 pb-2">llama.cpp Performance Bindings</span>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <div className="flex justify-between">
                        <span>CPU Thread Pool</span>
                        <span>{settings.cpuThreads} Threads</span>
                      </div>
                      <input 
                        type="range" min="1" max="12" 
                        value={settings.cpuThreads}
                        onChange={(e) => setSettings(prev => ({ ...prev, cpuThreads: Number(e.target.value) }))}
                        className="w-full accent-[#6E9C96]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between">
                        <span>GPU Layers Offloaded</span>
                        <span>{settings.gpuLayers} / 99</span>
                      </div>
                      <input 
                        type="range" min="0" max="99" 
                        value={settings.gpuLayers}
                        onChange={(e) => setSettings(prev => ({ ...prev, gpuLayers: Number(e.target.value) }))}
                        className="w-full accent-[#6E9C96]"
                      />
                    </div>

                    <div className="flex items-center justify-between col-span-2 pt-2 border-t border-white/5">
                      <span>Enable Metal Shader Acceleration</span>
                      <input 
                        type="checkbox" 
                        checked={settings.metalAcceleration}
                        onChange={(e) => setSettings(prev => ({ ...prev, metalAcceleration: e.target.checked }))}
                        className="w-4 h-4 rounded accent-[#6E9C96]"
                      />
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {activeTab === 'code' && (
            <CodeViewer files={swiftCodeFiles} />
          )}

          {activeTab === 'setup' && (
            <SetupGuide />
          )}

          {/* 5. ABOUT PROJECT TAB */}
          {activeTab === 'about' && (
            <div className={`rounded-2xl border p-6 space-y-6 shadow-xl transition-colors duration-500 ${
              settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/10' : 'bg-[#1A1C1F] border-white/5'
            }`}>
              <div className="space-y-2">
                <h2 className={`font-bold text-base tracking-tight uppercase tracking-wider ${
                  settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'
                }`}>About Signal Project</h2>
                <p className={`text-xs ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#B2B7BC]'}`}>
                  Information, licensing, and credits for Signal: Open Static.
                </p>
              </div>

              <div className="space-y-4 font-mono text-xs leading-relaxed">
                <div className="bg-[#111214] border border-white/5 rounded-xl p-4 space-y-3 text-[#B2B7BC]">
                  <p><strong className="text-[#ECECEC]">Signal</strong> is an offline-first mobile assistant and Swift runtime dashboard designed for integrating local LLMs directly inside the secure iOS sandboxed container. By harnessing llama.cpp and compiling specialized metal pipelines, local GGUF models achieve near zero overhead execution.</p>
                  <p>All core compiler manual guides, shader parameters, and thread pool configurations are documented inside the Xcode setup files and SPM package manifests.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-[#111214] border border-white/5 rounded-xl">
                    <span className="font-bold text-[#ECECEC] block mb-1">MIT License</span>
                    <span className="text-[10px] text-[#767C82]">Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated manuals.</span>
                  </div>
                  <div className="p-4 bg-[#111214] border border-white/5 rounded-xl">
                    <span className="font-bold text-[#ECECEC] block mb-1">Hardware Optimization</span>
                    <span className="text-[10px] text-[#767C82]">Configured targeting unified RAM of Apple A17 Pro and M-series architectures with direct SIMD neon execution.</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Diagnostics Column - only rendered if not showing full-width code viewer panels */}
        {activeTab !== 'code' && activeTab !== 'setup' && (
          <div className="lg:col-span-4 flex flex-col gap-6">
            
            {/* Diagnostic Console Box */}
            <div className="space-y-3">
              <h3 className="font-bold text-[#ECECEC] text-[10px] font-mono uppercase tracking-wider flex items-center gap-1.5 px-1">
                <Terminal className={`w-4 h-4 transition-colors duration-500 ${appAccent.color}`} />
                <span>Diagnostic Feed</span>
              </h3>
              <LlamaConsole 
                logs={logs} 
                onClear={() => setLogs([])} 
              />
            </div>

            {/* Quick Architecture Summary Card */}
            <div className={`rounded-2xl border shadow-sm p-5 space-y-4 transition-colors duration-500 ${
              settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/10' : 'bg-[#1A1C1F] border-white/5'
            }`}>
              <div className="flex items-center gap-2 border-b border-white/5 pb-3">
                <Layers className="w-4 h-4 text-[#6E9C96]" />
                <h4 className={`font-bold text-[10px] font-mono uppercase tracking-wider ${
                  settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'
                }`}>MVVM Framework Model</h4>
              </div>

              <div className="space-y-4 text-xs leading-relaxed text-[#B2B7BC]">
                <div className="border-l-2 border-[#6E9C96]/50 pl-3">
                  <span className="font-bold text-[#ECECEC] block text-[11px] font-mono uppercase tracking-wide">App (SwiftUI Views)</span>
                  <p className="text-[11px] text-[#767C82]">Observe `ChatViewModel` state changes. Render message bubbles dynamically. Capture file picks via UI wrappers.</p>
                </div>

                <div className="border-l-2 border-[#70859B]/50 pl-3">
                  <span className="font-bold text-[#ECECEC] block text-[11px] font-mono uppercase tracking-wide">ViewModel (ChatViewModel)</span>
                  <p className="text-[11px] text-[#767C82]">Core coordinator holding message lists, input states, and active loaded files. Consumes `AsyncStream` from the engine.</p>
                </div>

                <div className="border-l-2 border-[#8EA48F]/50 pl-3">
                  <span className="font-bold text-[#ECECEC] block text-[11px] font-mono uppercase tracking-wide">Service (LLMService)</span>
                  <p className="text-[11px] text-[#767C82]">Executes underlying C++ llama.cpp logic. Initialises pointers, binds threads, loads shaders, and streams characters back via Swift concurrency.</p>
                </div>
              </div>
            </div>

            {/* Security & Sandbox reminder */}
            <div className={`rounded-2xl p-5 space-y-3 border font-mono text-[11px] transition-colors duration-500 ${
              settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/10 text-[#565B60]' : 'bg-[#1A1C1F] border-white/5 text-[#B2B7BC]'
            }`}>
              <span className="font-bold text-[10.5px] uppercase tracking-wide block text-[#8A7FA3]">⚡️ LLM Integration Best Practice</span>
              <p className="leading-relaxed text-[#767C82]">
                Ensure you configure the `SWIFT_CXX_INTEROPERABILITY_MODE` in Xcode build settings. Swift 5.9+ allows direct import of C++ modules without wrapping everything in Objective-C++ bridging headers, saving compile time and keeping your codebase clean.
              </p>
            </div>

          </div>
        )}

      </main>

      {/* Footer Banner */}
      <footer className={`border-t py-6 text-center text-xs text-[#767C82] font-medium font-mono uppercase tracking-wider transition-colors duration-500 ${
        settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/10' : 'bg-[#111214] border-white/5'
      }`}>
        <p>SwiftUI Local LLM Coordinator • Crafted for high performance on Apple Silicon/Metal frameworks • 2026</p>
      </footer>

    </div>
  );
}
