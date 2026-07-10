import React, { useState, useEffect, useRef } from 'react';
import { 
  Wifi, Battery, Cpu, Send, Trash2, CheckCircle, CheckCircle2,
  ChevronRight, HardDrive, AlertTriangle, Play, Sliders, MessageSquare,
  History, Settings, Info, Shield, Download, DownloadCloud, 
  Volume2, VolumeX, Eye, Moon, Sun, SlidersHorizontal, Check, 
  RefreshCw, Upload, Share2, HelpCircle, Laptop, Plus, Paperclip, X, FileText, Image,
  Brain, Database, Radio
} from 'lucide-react';
import { GGUFModel, ChatMessage, SimulatorSettings } from '../types';
// @ts-ignore
import ghostBg from '../assets/images/ghost_signal_bg_1783717635834.jpg';

interface PhoneSimulatorProps {
  onAddLog: (message: string, type: 'info' | 'warning' | 'success' | 'error') => void;
  activeModelId: string;
  setActiveModelId: (id: string) => void;
  models: GGUFModel[];
  onImportModel: (name: string, sizeGB: number) => void;
  onStateChange?: (state: { isLoaded: boolean; isGenerating: boolean; isInterrupted: boolean }) => void;
  settings: SimulatorSettings;
  setSettings: React.Dispatch<React.SetStateAction<SimulatorSettings>>;
}

export default function PhoneSimulator({ 
  onAddLog, 
  activeModelId, 
  setActiveModelId, 
  models,
  onImportModel,
  onStateChange,
  settings,
  setSettings
}: PhoneSimulatorProps) {
  // Navigation & Sub-views inside the Phone Simulator
  const [activePhoneTab, setActivePhoneTab] = useState<'chat' | 'models' | 'history' | 'settings' | 'about'>('chat');
  
  // Simulated State for Chat inside the phone
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [selectedModelId, setSelectedModelId] = useState<string>('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isInterrupted, setIsInterrupted] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<{ type: 'file' | 'photo'; name: string; size?: string } | null>(null);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);

  // High-fidelity iOS tactile switch click simulation
  const triggerHapticFeedback = () => {
    if (typeof window !== 'undefined') {
      // 1. Trigger physical vibration where supported by browser (e.g. mobile Safari/Chrome)
      if (window.navigator && window.navigator.vibrate) {
        try {
          window.navigator.vibrate(10);
        } catch (e) {}
      }
      
      // 2. Synthesize an elegant physical micro-click using HTML5 Web Audio API
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          const ctx = new AudioContextClass();
          const osc = ctx.createOscillator();
          const gainNode = ctx.createGain();
          
          osc.type = 'sine';
          // Start pitch high (analog click transient) and sweep down instantly
          osc.frequency.setValueAtTime(1400, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.012);
          
          // Ultra-short decay envelope
          gainNode.gain.setValueAtTime(0.025, ctx.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.012);
          
          osc.connect(gainNode);
          gainNode.connect(ctx.destination);
          
          osc.start();
          osc.stop(ctx.currentTime + 0.012);
        }
      } catch (e) {
        // Fail silently if browser blocks AudioContext initialization
      }
    }
  };

  // Local memories persistence state
  const [memories, setMemories] = useState<string[]>(() => {
    const saved = localStorage.getItem('signal_simulator_memories');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // ignore
      }
    }
    return [];
  });
  const [isSummarizingMemory, setIsSummarizingMemory] = useState(false);
  const [showMemorySavedAnimation, setShowMemorySavedAnimation] = useState(false);

  // File import ref for uploading custom JSON chats
  const importFileRef = useRef<HTMLInputElement>(null);

  // Download simulation progress state
  const [downloads, setDownloads] = useState<Record<string, { progress: number; isDownloading: boolean; speed: string }>>({});

  // Simulated hardware stats for iPhone 15 Pro
  const [stats, setStats] = useState({
    ramUsed: '0.0 GB',
    gpuActive: false,
    layersOffloaded: 0,
    tokensPerSec: 0,
    ttft: 0 // ms
  });

  const MOCK_FILES = [
    { name: 'main.swift', size: '2.4 KB', type: 'file' as const },
    { name: 'MetalPipeline.metal', size: '12.8 KB', type: 'file' as const },
    { name: 'InferenceService.mm', size: '8.5 KB', type: 'file' as const },
  ];

  const MOCK_PHOTOS = [
    { name: 'gpu_profile_capt.png', size: '4.1 MB', type: 'photo' as const },
    { name: 'vram_allocation_map.jpg', size: '1.2 MB', type: 'photo' as const },
    { name: 'swiftui_simulator_view.png', size: '2.8 MB', type: 'photo' as const },
  ];

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto Scroll
  useEffect(() => {
    if (settings.autoScroll && activePhoneTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activePhoneTab, settings.autoScroll]);

  // Notify parent of state changes
  useEffect(() => {
    if (onStateChange) {
      onStateChange({ isLoaded, isGenerating, isInterrupted });
    }
  }, [isLoaded, isGenerating, isInterrupted, onStateChange]);

  // Model-specific prompt management helpers
  const currentModelId = activeModelId || settings.defaultModel || 'phi-3-mini';
  const currentModel = models.find(m => m.id === currentModelId) || models[0];
  const currentModelName = currentModel ? currentModel.name.replace('.gguf', '') : currentModelId;
  const currentPromptData = settings.modelPrompts?.[currentModelId] || { title: 'Default System Prompt', prompt: settings.systemPrompt || '' };

  const handleUpdatePrompt = (field: 'title' | 'prompt', value: string) => {
    setSettings(prev => {
      const existingPrompts = prev.modelPrompts || {};
      const modelPrompt = existingPrompts[currentModelId] || { title: 'Default System Prompt', prompt: prev.systemPrompt || '' };
      
      const updatedPrompts = {
        ...existingPrompts,
        [currentModelId]: {
          ...modelPrompt,
          [field]: value
        }
      };

      const nextState = {
        ...prev,
        modelPrompts: updatedPrompts
      };

      if (currentModelId === (activeModelId || prev.defaultModel)) {
        nextState.systemPrompt = field === 'prompt' ? value : prev.systemPrompt;
      }

      return nextState;
    });
  };
  
  // Refs to manage stream interruption and resumption
  const streamIntervalRef = useRef<any>(null);
  const lastReplyTextRef = useRef<string>('');
  const lastStreamMsgIdRef = useRef<string>('');
  const lastCurrentIdxRef = useRef<number>(0);

  // Initialize with some default messages on launch
  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        {
          id: 'welcome-msg',
          sender: 'system',
          text: `Welcome to Signal, Project: Open Static.\nA secure, fully-sandboxed, local-only LLM interface for Apple Silicon and Metal framework. Load weights to connect.`,
          timestamp: new Date()
        }
      ]);
    }
  }, []);

  // Cleanup stream interval on unmount
  useEffect(() => {
    return () => {
      if (streamIntervalRef.current) {
        clearInterval(streamIntervalRef.current);
      }
    };
  }, []);

  // Handle Model Loading
  useEffect(() => {
    if (activeModelId) {
      const activeModel = models.find(m => m.id === activeModelId);
      if (activeModel) {
        setSelectedModelId(activeModel.id);
        setIsLoaded(true);
        setStats(prev => ({
          ...prev,
          ramUsed: `${activeModel.sizeGB.toFixed(1)} GB`,
          gpuActive: settings.metalAcceleration,
          layersOffloaded: settings.metalAcceleration ? settings.gpuLayers : 0
        }));
      }
    } else {
      setIsLoaded(false);
      setStats(prev => ({
        ...prev,
        ramUsed: '0.0 GB',
        gpuActive: false,
        layersOffloaded: 0
      }));
    }
  }, [activeModelId, models, settings.metalAcceleration, settings.gpuLayers]);

  // Dynamic Accent Style Resolver based on selected accent color and state
  const getAccentStyle = () => {
    if (isInterrupted) {
      return {
        color: 'text-[#C9A15A]',
        bg: 'bg-[#C9A15A]/10',
        border: 'border-[#C9A15A]/30',
        glow: 'shadow-[0_0_8px_#C9A15A]',
        fill: 'fill-[#C9A15A]',
        text: 'text-[#C9A15A]',
        borderRaw: '#C9A15A/30',
        hex: '#C9A15A',
        badge: 'bg-[#C9A15A]/10 border-[#C9A15A]/20 text-[#C9A15A]'
      };
    }

    const colorMap = {
      teal: { hex: '#6E9C96', textClass: 'text-[#6E9C96]', bgClass: 'bg-[#6E9C96]/10', borderClass: 'border-[#6E9C96]/30', glowClass: 'shadow-[0_0_8px_#6E9C96]', fillClass: 'fill-[#6E9C96]', badge: 'bg-[#6E9C96]/10 border-[#6E9C96]/20 text-[#6E9C96]' },
      amber: { hex: '#C9A15A', textClass: 'text-[#C9A15A]', bgClass: 'bg-[#C9A15A]/10', borderClass: 'border-[#C9A15A]/30', glowClass: 'shadow-[0_0_8px_#C9A15A]', fillClass: 'fill-[#C9A15A]', badge: 'bg-[#C9A15A]/10 border-[#C9A15A]/20 text-[#C9A15A]' },
      green: { hex: '#5F9B74', textClass: 'text-[#5F9B74]', bgClass: 'bg-[#5F9B74]/10', borderClass: 'border-[#5F9B74]/30', glowClass: 'shadow-[0_0_8px_#5F9B74]', fillClass: 'fill-[#5F9B74]', badge: 'bg-[#5F9B74]/10 border-[#5F9B74]/20 text-[#5F9B74]' },
      purple: { hex: '#8A7FA3', textClass: 'text-[#8A7FA3]', bgClass: 'bg-[#8A7FA3]/10', borderClass: 'border-[#8A7FA3]/30', glowClass: 'shadow-[0_0_8px_#8A7FA3]', fillClass: 'fill-[#8A7FA3]', badge: 'bg-[#8A7FA3]/10 border-[#8A7FA3]/20 text-[#8A7FA3]' },
      gray: { hex: '#767C82', textClass: 'text-[#767C82]', bgClass: 'bg-white/5', borderClass: 'border-white/10', glowClass: 'shadow-none', fillClass: 'fill-[#767C82]', badge: 'bg-[#767C82]/10 border-[#767C82]/20 text-[#767C82]' }
    };

    const choice = colorMap[settings.accentColor] || colorMap.teal;

    if (isGenerating) {
      return {
        color: choice.textClass,
        bg: choice.bgClass,
        border: choice.borderClass,
        glow: `${choice.glowClass} animate-pulse-slow`,
        fill: choice.fillClass,
        text: choice.textClass,
        borderRaw: choice.borderClass.replace('border-', ''),
        hex: choice.hex,
        badge: `${choice.badge} animate-pulse`
      };
    }
    if (isLoaded) {
      return {
        color: choice.textClass,
        bg: choice.bgClass,
        border: choice.borderClass,
        glow: choice.glowClass,
        fill: choice.fillClass,
        text: choice.textClass,
        borderRaw: choice.borderClass.replace('border-', ''),
        hex: choice.hex,
        badge: choice.badge
      };
    }

    // Idle
    return {
      color: 'text-[#767C82]',
      bg: 'bg-white/5',
      border: 'border-white/10',
      glow: 'shadow-none',
      fill: 'fill-[#767C82]',
      text: 'text-[#767C82]',
      borderRaw: 'white/10',
      hex: '#767C82',
      badge: 'bg-[#767C82]/10 border-[#767C82]/20 text-[#767C82]'
    };
  };

  const accent = getAccentStyle();

  // Core Character-by-Character Stream Engine (speed influenced by animationSpeed setting)
  const startStreaming = (msgId: string, fullText: string, startIndex: number) => {
    setIsGenerating(true);
    setIsInterrupted(false);
    onAddLog(`Local inference active. (System temperature: ${settings.temperature})`, 'success');
    
    lastStreamMsgIdRef.current = msgId;
    lastReplyTextRef.current = fullText;
    lastCurrentIdxRef.current = startIndex;

    let currentIdx = startIndex;
    const baseInterval = 45;
    // Faster animationSpeed setting means lower delay interval between character outputs
    const delay = Math.max(12, Math.floor(baseInterval * (1 / settings.animationSpeed)));

    streamIntervalRef.current = setInterval(() => {
      if (currentIdx >= fullText.length) {
        clearInterval(streamIntervalRef.current);
        streamIntervalRef.current = null;
        setMessages(prev => 
          prev.map(m => m.id === msgId ? { ...m, isStreaming: false, text: fullText } : m)
        );
        setIsGenerating(false);
        onAddLog(`Inference finished. Generated ${fullText.split(' ').length} tokens. Mean speed: ${stats.tokensPerSec || 27} t/s`, 'success');
        onAddLog(`Listening…`, 'success');
        return;
      }

      // Grab next chunk/word
      const offset = Math.floor(Math.random() * 3) + 1;
      const nextChunk = fullText.substring(currentIdx, currentIdx + offset);
      currentIdx += offset;
      lastCurrentIdxRef.current = currentIdx;

      setMessages(prev => 
        prev.map(m => m.id === msgId ? { ...m, text: m.text + nextChunk } : m)
      );
    }, delay);
  };

  // Interrupt stream connection
  const handleInterrupt = () => {
    if (streamIntervalRef.current) {
      clearInterval(streamIntervalRef.current);
      streamIntervalRef.current = null;
    }
    setIsGenerating(false);
    setIsInterrupted(true);
    
    const msgId = lastStreamMsgIdRef.current;
    setMessages(prev => 
      prev.map(m => m.id === msgId ? { ...m, isStreaming: false, text: m.text + "… [Transmission interrupted]" } : m)
    );
    
    onAddLog(`Transmission interrupted.`, 'error');
    onAddLog(`Listening…`, 'info');
  };

  // Resume stream connection
  const handleResume = () => {
    if (!lastStreamMsgIdRef.current || isGenerating) return;
    
    onAddLog(`Resuming signal…`, 'info');
    setIsInterrupted(false);
    
    const msgId = lastStreamMsgIdRef.current;
    setMessages(prev => 
      prev.map(m => m.id === msgId ? { ...m, isStreaming: true, text: m.text.replace("… [Transmission interrupted]", "") } : m)
    );

    // Continue streaming
    setTimeout(() => {
      startStreaming(lastStreamMsgIdRef.current, lastReplyTextRef.current, lastCurrentIdxRef.current);
    }, 800);
  };

  // Handle Loading a Model
  const handleLoadModel = (modelId: string) => {
    if (!modelId) return;
    const model = models.find(m => m.id === modelId);
    if (!model) return;

    setIsLoading(true);
    setIsLoaded(false);
    setIsInterrupted(false);
    onAddLog(`Initializing local model…`, 'info');
    onAddLog(`Initializing llama_context for model file: ${model.name}`, 'info');
    onAddLog(`Configuring context parameters: n_ctx=${settings.contextLength}, n_batch=512, n_threads=${settings.cpuThreads}`, 'info');
    
    // Simulate loading weights from disk
    setTimeout(() => {
      onAddLog(`loading weights from disk... (${model.sizeGB.toFixed(1)} GB)`, 'info');
      onAddLog(`Signal acquired.`, 'success');
    }, 600);

    setTimeout(() => {
      if (settings.metalAcceleration) {
        onAddLog(`[Metal GPU] Offloading ${settings.gpuLayers} layers to Metal framework (A17 Pro unified RAM)...`, 'info');
        onAddLog(`[Metal GPU] Allocating Metal Command Buffer pipeline`, 'success');
      } else {
        onAddLog(`[CPU Core] Metal disabled. Running exclusively on ARM Neon vectorized registers.`, 'warning');
      }
      onAddLog(`Connection established.`, 'success');
      setStats(prev => ({
        ...prev,
        ramUsed: `${model.sizeGB.toFixed(1)} GB`,
        gpuActive: settings.metalAcceleration,
        layersOffloaded: settings.metalAcceleration ? settings.gpuLayers : 0
      }));
    }, 1400);

    setTimeout(() => {
      onAddLog(`llama_model_loader: loaded 1 tensors`, 'info');
      onAddLog(`llama_new_context_with_model: system footprint = 224.50 MB, model footprint = ${(model.sizeGB * 1000).toFixed(1)} MB`, 'success');
      onAddLog(`Listening…`, 'success');
      setIsLoading(false);
      setIsLoaded(true);
      setActiveModelId(model.id);
      
      setMessages(prev => [
        ...prev,
        {
          id: Math.random().toString(),
          sender: 'system',
          text: `Signal acquired. Active weights: ${model.name}. Context length: ${settings.contextLength}. Device: ${settings.metalAcceleration ? 'Metal GPU' : 'ARM CPU'}.`,
          timestamp: new Date()
        }
      ]);
      setActivePhoneTab('chat');
    }, 2500);
  };

  // Core function to summarize the current conversation and write to memories.json
  const handleSummarizeChat = () => {
    // Only compile memories if there are messages in the active thread
    const userMessages = messages.filter(m => m.sender === 'user');
    if (userMessages.length === 0) {
      onAddLog('MemoryManager: No active conversation items to compress.', 'warning');
      return;
    }

    setIsSummarizingMemory(true);
    onAddLog('MemoryManager: Running summarizeChat(chatHistory: Message[])', 'info');
    onAddLog('MemoryManager: Invoking local GGUF model tokenization on conversation history...', 'info');
    onAddLog('MemoryManager: Injected compression instruction: "Summarize this conversation into a concise bulleted list of key facts and preferences. Keep it under 200 words."', 'info');

    // Simulate model inference time for summarization
    setTimeout(() => {
      onAddLog('[Metal GPU] Generating summary block on Apple Silicon context...', 'success');
    }, 600);

    setTimeout(() => {
      // Analyze actual chat logs to make a custom, accurate summary
      const allTranscript = messages
        .filter(m => m.sender === 'user' || m.sender === 'model')
        .map(m => m.text)
        .join(' ')
        .toLowerCase();
        
      let fact = '';
      if (allTranscript.includes('swift') || allTranscript.includes('ios') || allTranscript.includes('xcode') || allTranscript.includes('viewmodel')) {
        fact = 'User is implementing local llama.cpp integration with SwiftUI MVVM and Swift concurrency.';
      } else if (allTranscript.includes('metal') || allTranscript.includes('gpu') || allTranscript.includes('layer')) {
        fact = 'User offloads layers to A17 Pro Metal unified memory for faster offline throughput.';
      } else if (allTranscript.includes('privacy') || allTranscript.includes('secure') || allTranscript.includes('sandbox')) {
        fact = 'User is building zero-telemetry sandboxed iOS apps with local-only file storage.';
      } else if (allTranscript.includes('temp') || allTranscript.includes('context') || allTranscript.includes('token')) {
        fact = 'User fine-tunes local parameters like context bounds and model temperatures.';
      } else {
        fact = 'User is exploring high-performance offline generative models on Apple hardware.';
      }

      const generatedSummary = `User interest: ${fact}`;
      
      const updatedMemories = [...memories, generatedSummary];
      setMemories(updatedMemories);
      localStorage.setItem('signal_simulator_memories', JSON.stringify(updatedMemories));

      onAddLog('MemoryManager: Successfully wrote new summary block to memories.json', 'success');
      onAddLog(`Saved Facts: "${generatedSummary}"`, 'success');

      setIsSummarizingMemory(false);
      setShowMemorySavedAnimation(true);

      // Add a system notification in chat
      setMessages(prev => [
        ...prev,
        {
          id: Math.random().toString(),
          sender: 'system',
          text: `Memory Saved: "${generatedSummary}" successfully written to local memories.json file.`,
          timestamp: new Date()
        }
      ]);

      // Hide floating modal after 2.2s
      setTimeout(() => {
        setShowMemorySavedAnimation(false);
      }, 2200);

    }, 1800);
  };

  // Generate simulated AI streaming response
  const handleSend = () => {
    if ((!inputValue.trim() && !pendingAttachment) || !isLoaded || isGenerating) return;

    const userText = inputValue;
    setInputValue('');
    setIsGenerating(true);
    setIsInterrupted(false);

    const userMsg: ChatMessage = {
      id: Math.random().toString(),
      sender: 'user',
      text: userText,
      timestamp: new Date(),
      ...(pendingAttachment ? { attachment: pendingAttachment } : {})
    };

    if (pendingAttachment) {
      onAddLog(`User attached local ${pendingAttachment.type}: "${pendingAttachment.name}" (${pendingAttachment.size})`, 'success');
    }

    setPendingAttachment(null);
    setMessages(prev => [...prev, userMsg]);

    onAddLog(`User submitted prompt: "${userText.substring(0, 30)}..."`, 'info');
    onAddLog(`Tokenizing prompt...`, 'info');

    // Simulate Prompt Token count
    const simulatedTokenCount = Math.floor(userText.split(' ').length * 1.3) + 24;
    setTimeout(() => {
      onAddLog(`Prefill: Tokenized into ${simulatedTokenCount} tokens. Starting llama_decode batch prefill (Seed: ${settings.seed})...`, 'info');
    }, 300);

    // Dynamic AI response based on the message content and AI parameters
    const currentModelId = activeModelId || settings.defaultModel || 'phi-3-mini';
    const activePrompt = settings.modelPrompts?.[currentModelId] || { title: 'Default System Prompt', prompt: settings.systemPrompt };

    let replyText = `[${activePrompt.title}] Loaded. Active System Instructions: "${activePrompt.prompt.substring(0, 45)}..."\n\n`;
    
    // Inject memories into the system prompt context if they exist
    if (memories.length > 0) {
      setTimeout(() => {
        onAddLog(`MemoryManager: Loaded memories.json facts and prepended to system instruction blocks.`, 'success');
      }, 150);
      replyText = `[${activePrompt.title} + memories.json] Local memories loaded:\n${memories.map(m => `• ${m}`).join('\n')}\n\n`;
    }

    const normalizedInput = userText.toLowerCase();

    if (normalizedInput.includes('metal') || normalizedInput.includes('gpu')) {
      replyText += `Metal GPU acceleration is fully active! On your A17 Pro SoC, we are offloading ${settings.gpuLayers} layers to Apple's Unified RAM. This gives us high memory bandwidth and memory efficiency, letting us process tokens at ~25-30 tokens per second with negligible battery drain compared to running on CPU cores.`;
    } else if (normalizedInput.includes('llama') || normalizedInput.includes('cpp') || normalizedInput.includes('gguf')) {
      replyText += "llama.cpp compiled with -DGGML_USE_METAL converts model weights into dynamic Metal shaders. It allows iOS applications to load highly optimized .gguf files, execute memory-mapped reads (mmap), and run lightweight inference entirely inside the local device sandbox, with zero server dependencies!";
    } else if (normalizedInput.includes('code') || normalizedInput.includes('swift') || normalizedInput.includes('swiftui')) {
      replyText += "In SwiftUI, you should structure the local inference using Swift/C++ interoperability. The LLMService acts as the core engine. By utilizing AsyncStream, the engine yields decoded tokens asynchronously, enabling your SwiftUI View to observe the stream and update its message bubbles in real-time with smooth transition animations.";
    } else if (normalizedInput.includes('privacy') || normalizedInput.includes('internet') || normalizedInput.includes('local')) {
      replyText += "This application runs 100% locally in an offline sandbox. Absolutely zero telemetry, logs, or chat transcriptions leave your physical iPhone. Even if you turn on Airplane Mode, our llama.cpp Core compiles, tokenizes, and decodes directly on Apple Silicon, guaranteeing complete security and privacy.";
    } else {
      replyText += `I am responding to you from within my simulated iOS sandbox environment using the expert persona: "${activePrompt.title}".\n\nMy active instructions: "${activePrompt.prompt}"\n\nHow else can I assist you offline today?`;
    }

    // High temperature chaos mock (just to simulate real temperature parameter)
    if (settings.temperature > 1.1) {
      replyText += ` [CRITICAL ENTROPY: System temperature is configured exceptionally high (${settings.temperature}). Decoded tokens show increased lexical diversity.]`;
    }

    setTimeout(() => {
      const startEvalTime = Date.now();
      const ttft = Math.floor(Math.random() * 80) + 120; // 120-200ms TTFT
      onAddLog(`Prefill complete. Time to first token (TTFT): ${ttft}ms`, 'success');
      
      // Setup streaming message bubble
      const streamMsgId = Math.random().toString();
      setMessages(prev => [
        ...prev,
        {
          id: streamMsgId,
          sender: 'model',
          text: '',
          timestamp: new Date(),
          isStreaming: true
        }
      ]);

      setStats(prev => ({
        ...prev,
        tokensPerSec: Math.floor(Math.random() * 5) + 25,
        ttft
      }));

      // Launch core character streamer
      startStreaming(streamMsgId, replyText, 0);

    }, 800);
  };

  // Simulated picker files (UIDocumentPicker)
  const importPresets = [
    { name: 'llama-3-8b-instruct.Q4_K_M.gguf', size: 4.8 },
    { name: 'phi-3-mini-4k.Q4_K_M.gguf', size: 2.2 },
    { name: 'gemma-2-2b-it.Q4_K_M.gguf', size: 1.6 }
  ];

  const handleSimulatedImport = (name: string, size: number) => {
    onAddLog(`UIDocumentPickerViewController: User selected external GGUF: "${name}"`, 'info');
    onAddLog(`ModelManager: Security-scoped access granted. Copying model to app sandbox documents directory...`, 'info');
    
    setTimeout(() => {
      onImportModel(name, size);
      onAddLog(`ModelManager: Successfully imported GGUF file to Documents. Refreshed available models list.`, 'success');
      setShowPicker(false);
    }, 1200);
  };

  // Simulate downloading models from cloud registry (HuggingFace)
  const handleModelDownload = (modelId: string, name: string, sizeGB: number) => {
    if (downloads[modelId]?.isDownloading) return;
    
    onAddLog(`DownloadManager: Requesting weights stream from HuggingFace Hub: ${name}`, 'info');
    onAddLog(`DownloadManager: Establishing secure chunked TLS sockets...`, 'info');

    setDownloads(prev => ({
      ...prev,
      [modelId]: { progress: 0, isDownloading: true, speed: '0.0 MB/s' }
    }));

    let progressVal = 0;
    const interval = setInterval(() => {
      progressVal += Math.floor(Math.random() * 8) + 6;
      if (progressVal >= 100) {
        progressVal = 100;
        clearInterval(interval);
        setDownloads(prev => ({
          ...prev,
          [modelId]: { progress: 100, isDownloading: false, speed: '0.0 MB/s' }
        }));
        onImportModel(name, sizeGB);
        onAddLog(`DownloadManager: Successfully fetched ${name}. Completed SHA-256 validation: SUCCESS.`, 'success');
        onAddLog(`ModelManager: Imported downloaded weights to local app Documents directory.`, 'success');
      } else {
        const speed = (Math.random() * 6 + 12).toFixed(1) + ' MB/s';
        setDownloads(prev => ({
          ...prev,
          [modelId]: { progress: progressVal, isDownloading: true, speed }
        }));
        if (progressVal % 25 === 0 || progressVal % 28 === 0) {
          onAddLog(`[DownloadManager] Progress: ${progressVal}% (${(sizeGB * progressVal / 100).toFixed(1)}GB / ${sizeGB}GB) downloaded at ${speed}`, 'info');
        }
      }
    }, 280);
  };

  // Simulated past conversation histories
  const HISTORIES_PRESETS = [
    {
      title: 'Metal GPU Shader Performance',
      model: 'phi-3-mini-4k.Q4_K_M.gguf',
      modelId: 'phi-3-mini',
      messages: [
        { id: '1', sender: 'user', text: 'How do we verify Metal performance?', timestamp: new Date(Date.now() - 3600000) },
        { id: '2', sender: 'model', text: 'To verify Metal acceleration, observe the Core Console logs. Look for allocations targeting the Command Buffer, Metal pipeline shader compile outputs, and the offloaded layer footprint. On A17 Pro, offloading 32 layers consumes ~2.2 GB unified RAM and streams at ~30 t/s.', timestamp: new Date(Date.now() - 3500000) }
      ]
    },
    {
      title: 'Swift Concurrency AsyncStream',
      model: 'gemma-2-2b-it.Q4_K_M.gguf',
      modelId: 'gemma-2-2b',
      messages: [
        { id: '1', sender: 'user', text: 'Can I return tokens asynchronously?', timestamp: new Date(Date.now() - 7200000) },
        { id: '2', sender: 'model', text: 'Yes, wrap your C++ llama_decode loop inside an AsyncStream. SwiftUI Views can seamlessly listen to the stream. Each generated token yields directly to the stream continuation on a background actor, preventing any UI blocking.', timestamp: new Date(Date.now() - 7100000) }
      ]
    },
    {
      title: 'Local Sandboxing Regulations',
      model: 'llama-3-8b-instruct.Q4_K_M.gguf',
      modelId: 'llama-3-8b',
      messages: [
        { id: '1', sender: 'user', text: 'How strict is iOS sandbox file access?', timestamp: new Date(Date.now() - 86400000) },
        { id: '2', sender: 'model', text: 'iOS strictly sandboxes app storage. To fetch custom GGUFs stored outside your app, invoke UIDocumentPickerViewController and request temporary security-scoped access via startAccessingSecurityScopedResource(). Copy the binary into your Documents folder, then release the scope.', timestamp: new Date(Date.now() - 86300000) }
      ]
    }
  ];

  const handleLoadHistory = (preset: typeof HISTORIES_PRESETS[0]) => {
    onAddLog(`HistoryManager: Restored thread "${preset.title}" into active chat frame.`, 'success');
    setMessages(preset.messages as ChatMessage[]);
    
    // Auto-select and load the model if imported
    const m = models.find(x => x.id === preset.modelId);
    if (m && m.status === 'imported') {
      setSelectedModelId(m.id);
      setIsLoaded(true);
      setActiveModelId(m.id);
    }
    setActivePhoneTab('chat');
  };

  // Export chat function (JSON file download)
  const handleExportChat = () => {
    if (messages.length === 0) {
      onAddLog('Export Error: Current chat feed has no records to export.', 'warning');
      return;
    }
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(messages, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute("href", dataStr);
    dlAnchor.setAttribute("download", `signal_chat_${Date.now()}.json`);
    document.body.appendChild(dlAnchor);
    dlAnchor.click();
    dlAnchor.remove();
    onAddLog('Privacy Center: Exported active chat thread as JSON locally.', 'success');
  };

  // Import chat function (JSON file upload)
  const handleImportChat = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      fileReader.readAsText(file, "UTF-8");
      fileReader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (Array.isArray(parsed)) {
            setMessages(parsed);
            onAddLog(`Privacy Center: Imported chat file "${file.name}" successfully (${parsed.length} items loaded).`, 'success');
            setActivePhoneTab('chat');
          } else {
            onAddLog('Privacy Center: File is not a valid list of messages.', 'error');
          }
        } catch (err) {
          onAddLog('Privacy Center: Corrupt JSON file.', 'error');
        }
      };
    }
  };

  const handleClearCachedModels = () => {
    onAddLog(`Privacy Center: Invoking complete cache sweep. Deleting sandboxed Documents weights.`, 'info');
    onAddLog(`DocumentsDirectory: Cleared cached binaries.`, 'success');
    setIsLoaded(false);
    setActiveModelId('');
    setSelectedModelId('');
  };

  return (
    <div className={`relative mx-auto w-[340px] h-[680px] rounded-[52px] border-[10px] border-[#24272B] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden select-none outline outline-1 outline-white/10 scanlines crt-flicker-effect transition-colors duration-500 ${
      settings.theme === 'light' ? 'bg-[#ECECEC] text-[#111214]' : 'bg-[#111214] text-[#ECECEC]'
    }`}>
      
      {/* Procedural Film Grain Shader Overlay */}
      <div 
        className="film-grain-overlay pointer-events-none" 
        style={{ opacity: settings.filmGrain / 100 }}
      />

      {/* Adjustable Scanline strength */}
      <div 
        className="absolute inset-0 pointer-events-none z-20" 
        style={{ 
          opacity: settings.scanlineStrength / 100,
          background: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.2) 50%)',
          backgroundSize: '100% 4px',
        }}
      />

      {/* Soft overlay vignette */}
      <div className="absolute inset-0 pointer-events-none z-30 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(10,11,12,0.92)_100%)]"></div>

      {/* iPhone Dynamic Island */}
      <div className="absolute top-2.5 left-1/2 transform -translate-x-1/2 w-28 h-6.5 bg-[#111214] border border-white/5 rounded-full z-50 flex items-center justify-center shadow-inner">
        <div className="w-2 h-2 bg-[#1A1C1F] rounded-full absolute left-4 border border-white/5"></div>
        <div className="w-1.5 h-1.5 bg-[#111214] rounded-full absolute right-6 opacity-60"></div>
      </div>

      {/* iPhone Status Bar */}
      <div className={`h-11 pt-6 px-7 flex items-center justify-between text-[10px] font-mono font-medium z-40 ${
        settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#767C82]'
      }`}>
        <span>1:40 PM</span>
        <div className="flex items-center gap-1.5">
          <Wifi className="w-3 h-3 text-[#767C82]" />
          <Battery className={`w-3.5 h-3.5 transition-colors duration-500 ${accent.color}`} />
        </div>
      </div>

      {/* Main View Screen Body */}
      <div className="flex-1 flex flex-col overflow-hidden relative z-10">
        
        {/* Signal Background Fog Art */}
        <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden opacity-10">
          <img 
            src={ghostBg} 
            alt="fog overlay" 
            className="w-full h-full object-cover mix-blend-screen scale-105"
            style={{ opacity: settings.analogIntensity / 100 }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111214] via-transparent to-[#111214]/90 opacity-60 mix-blend-multiply"></div>
          <div className={`absolute inset-0 mix-blend-color transition-colors duration-500 ${
            isInterrupted ? 'bg-[#C9A15A]/5' : isLoaded ? 'bg-[#6E9C96]/5' : 'bg-[#767C82]/5'
          }`}></div>
        </div>

        {/* Content Panel Frame */}
        <div className="flex-1 flex flex-col overflow-hidden relative z-10">
          
          {/* ================= CHAT TAB ================= */}
          {activePhoneTab === 'chat' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* App Header */}
              <div className={`px-4.5 py-3.5 flex items-center justify-between border-b ${
                settings.theme === 'light' ? 'border-[#111214]/5 bg-[#FFFFFF]/60' : 'border-white/5 bg-[#1A1C1F]/60'
              } backdrop-blur-md`}>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h1 className={`font-bold text-sm tracking-tight ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`}>Signal</h1>
                    <div className={`w-1.5 h-1.5 rounded-full transition-all duration-500 ${
                      isInterrupted ? 'bg-[#C9A15A] shadow-[0_0_4px_#C9A15A]' : isGenerating ? 'bg-[#6E9C96] shadow-[0_0_6px_#6E9C96] animate-pulse' : isLoaded ? 'bg-[#6E9C96]' : 'bg-[#767C82]'
                    }`} />
                  </div>
                  <p className={`text-[8.5px] font-mono uppercase tracking-wider transition-colors duration-500 ${accent.color}`}>
                    {selectedModelId ? models.find(m => m.id === selectedModelId)?.name.split('-instruct')[0] : 'No model loaded'}
                  </p>
                </div>
                
                <div className="flex items-center gap-1">
                  <button 
                    onClick={() => {
                      triggerHapticFeedback();
                      setActivePhoneTab('history');
                      onAddLog('HistoryManager: Navigating to Transmission Logs to load previous sandboxed conversations.', 'info');
                    }}
                    className={`transition-all p-1.5 rounded-lg active:scale-90 hover:scale-110 duration-100 ${
                      settings.theme === 'light' ? 'text-[#111214]/65 hover:text-[#111214] hover:bg-[#111214]/5' : 'text-[#767C82] hover:text-[#ECECEC] hover:bg-white/5'
                    }`}
                    title="View Previous Chats"
                  >
                    <History className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => {
                      triggerHapticFeedback();
                      const savedMemoriesRaw = localStorage.getItem('signal_simulator_memories');
                      const savedMemories = savedMemoriesRaw ? JSON.parse(savedMemoriesRaw) : [];
                      
                      const systemMsg: ChatMessage = {
                        id: Math.random().toString(),
                        sender: 'system',
                        text: `Fresh sandboxed chat stream initialized. No telemetry data is recorded outside this device.`,
                        timestamp: new Date()
                      };
                      
                      const initialMsgs = [systemMsg];
                      
                      if (savedMemories && savedMemories.length > 0) {
                        const bullets = savedMemories.map((m: string) => `• ${m}`).join('\n');
                        initialMsgs.push({
                          id: Math.random().toString(),
                          sender: 'model',
                          text: `Welcome back! I see we were previously discussing some topics:\n${bullets}\n\nReady to continue our local workflow in complete sandbox privacy. How can I assist you offline today?`,
                          timestamp: new Date()
                        });
                        onAddLog('MemoryManager: Loaded memories.json summaries and prepended them to LLM system instructions.', 'success');
                      }
                      
                      setMessages(initialMsgs);
                      setPendingAttachment(null);
                      onAddLog('Privacy Center: Initiated a new dynamic chat thread. Purged temporary buffer.', 'success');
                    }} 
                    className={`transition-all p-1.5 rounded-lg active:scale-90 hover:scale-110 duration-100 ${
                      settings.theme === 'light' ? 'text-[#111214]/65 hover:text-[#111214] hover:bg-[#111214]/5' : 'text-[#767C82] hover:text-[#ECECEC] hover:bg-white/5'
                    }`}
                    title="Start New Chat"
                  >
                    <Plus className="w-4 h-4" />
                  </button>

                  <button 
                    onClick={() => {
                      triggerHapticFeedback();
                      handleSummarizeChat();
                    }}
                    disabled={isSummarizingMemory || messages.filter(m => m.sender === 'user').length === 0}
                    className={`transition-all p-1.5 rounded-lg active:scale-90 hover:scale-105 duration-100 flex items-center gap-1 disabled:opacity-40 shrink-0 ${
                      settings.theme === 'light' 
                        ? 'text-[#6E9C96] hover:bg-[#6E9C96]/10' 
                        : 'text-[#6E9C96] hover:bg-[#6E9C96]/20'
                    }`}
                    title="Save current session to local memories.json"
                  >
                    <Brain className={`w-4 h-4 ${isSummarizingMemory ? 'animate-spin' : ''}`} />
                    <span className="text-[8.5px] font-mono font-bold uppercase tracking-wider hidden xs:inline-block">Save Memory</span>
                  </button>
                  <button 
                    onClick={() => {
                      triggerHapticFeedback();
                      setActivePhoneTab('settings');
                    }}
                    className={`transition-all p-1.5 rounded-lg active:scale-90 hover:scale-110 duration-100 ${
                      settings.theme === 'light' ? 'text-[#111214]/65 hover:text-[#111214] hover:bg-[#111214]/5' : 'text-[#767C82] hover:text-[#ECECEC] hover:bg-white/5'
                    }`}
                    title="System Configuration"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Inference Parameter Dashboard Pill */}
              <div className={`mx-3 mt-3 p-3 rounded-2xl border ${
                settings.theme === 'light' ? 'bg-[#FFFFFF]/80 border-[#111214]/5 shadow-sm' : 'bg-[#24272B]/65 border-white/5 shadow-xl'
              } backdrop-blur-md space-y-3`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Cpu className={`w-3.5 h-3.5 transition-colors duration-500 ${accent.color}`} />
                    <span className={`font-mono font-medium text-[9px] uppercase tracking-wider ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#B2B7BC]'}`}>Active Weights</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className={`w-1.5 h-1.5 rounded-full transition-all duration-500 ${isInterrupted ? 'bg-[#C9A15A] shadow-[0_0_4px_#C9A15A]' : isGenerating ? 'bg-[#6E9C96] shadow-[0_0_6px_#6E9C96] animate-pulse' : isLoaded ? 'bg-[#6E9C96] shadow-[0_0_4px_#6E9C96]' : 'bg-[#767C82] shadow-[0_0_4px_#767C82]'}`} />
                    <span className={`text-[8.5px] font-mono transition-colors duration-500 ${isInterrupted ? 'text-[#C9A15A]' : isLoaded ? 'text-[#6E9C96]' : 'text-[#767C82]'}`}>
                      {isInterrupted ? 'ERROR' : isGenerating ? 'ACTIVE' : isLoaded ? 'LISTENING' : 'IDLE'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <select 
                    value={selectedModelId} 
                    onChange={(e) => {
                      if (e.target.value) {
                        handleLoadModel(e.target.value);
                      } else {
                        setIsLoaded(false);
                        setActiveModelId('');
                        setSelectedModelId('');
                      }
                    }}
                    disabled={isLoading || isGenerating}
                    className={`w-full text-[10px] rounded-lg px-2 py-1.5 font-mono text-[#ECECEC] focus:outline-none disabled:opacity-40 transition-colors duration-500 ${
                      settings.theme === 'light' ? 'bg-[#111214] border-white/5' : 'bg-[#111214] border-white/5'
                    }`}
                  >
                    <option value="" className="text-[#767C82]">Choose .GGUF Weights...</option>
                    {models.filter(m => m.status === 'imported').map((model) => (
                      <option key={model.id} value={model.id} className="text-[#ECECEC]">
                        {model.name} ({model.sizeGB.toFixed(1)} GB)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center pt-1 border-t border-white/5">
                  <div>
                    <p className={`text-[7px] uppercase tracking-wider ${settings.theme === 'light' ? 'text-[#767C82]' : 'text-[#767C82]'}`}>Unified VRAM</p>
                    <p className={`text-[10px] font-bold font-mono ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#B2B7BC]'}`}>{stats.ramUsed}</p>
                  </div>
                  <div>
                    <p className={`text-[7px] uppercase tracking-wider ${settings.theme === 'light' ? 'text-[#767C82]' : 'text-[#767C82]'}`}>Metal Shaders</p>
                    <p className={`text-[10px] font-bold font-mono ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#B2B7BC]'}`}>
                      {stats.gpuActive ? `Active (${stats.layersOffloaded}L)` : 'OFF'}
                    </p>
                  </div>
                  <div>
                    <p className={`text-[7px] uppercase tracking-wider ${settings.theme === 'light' ? 'text-[#767C82]' : 'text-[#767C82]'}`}>Inference</p>
                    <p className={`text-[9px] font-bold font-mono uppercase ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#B2B7BC]'}`}>
                      {isInterrupted ? (
                        <span className="text-[#C9A15A] animate-pulse">ERROR</span>
                      ) : isGenerating ? (
                        <span className="text-[#6E9C96] animate-pulse">ACTIVE</span>
                      ) : isLoaded ? (
                        <span className="text-[#6E9C96]">LISTENING…</span>
                      ) : (
                        <span className="text-[#767C82]">IDLE</span>
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Chat Message Scroll Window */}
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 font-mono text-[10.5px]">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                      settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#24272B]/70 border-white/5'
                    } shadow-lg`}>
                      <Cpu className={`w-5 h-5 transition-colors duration-500 ${accent.color} opacity-75`} />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className={`font-mono text-[10px] font-bold uppercase tracking-wider ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`}>No Analog Signal</h3>
                      <p className={`text-[9px] leading-relaxed max-w-[180px] ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#767C82]'}`}>
                        Select imported weights from the menu or download Phi-3 to establish local local-inference logic.
                      </p>
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div key={msg.id} className={`flex flex-col space-y-1 ${
                      msg.sender === 'user' ? 'items-end' : 'items-start'
                    }`}>
                      <div className={`max-w-[85%] rounded-2xl px-3 py-2 leading-relaxed ${
                        msg.sender === 'system'
                          ? 'bg-transparent text-[#767C82] text-[9.5px] text-center w-full italic border-y border-white/5 py-1.5'
                          : msg.sender === 'user'
                            ? `bg-[#6E9C96]/10 text-[#6E9C96] border border-[#6E9C96]/20 rounded-br-none shadow-sm`
                            : settings.theme === 'light'
                              ? 'bg-[#FFFFFF] text-[#111214] border border-[#111214]/5 rounded-bl-none shadow-xs'
                              : 'bg-[#24272B]/80 text-[#ECECEC] border border-white/5 rounded-bl-none shadow-md'
                      }`}>
                        {msg.attachment && (
                          <div className="mb-2.5 mt-0.5 p-2 rounded-xl bg-black/45 border border-white/5 flex items-center gap-2 text-left text-[#ECECEC] max-w-full">
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              msg.attachment.type === 'file' ? 'bg-[#6E9C96]/15 text-[#6E9C96]' : 'bg-[#C9A15A]/15 text-[#C9A15A]'
                            }`}>
                              {msg.attachment.type === 'file' ? <FileText className="w-3.5 h-3.5" /> : <Image className="w-3.5 h-3.5" />}
                            </div>
                            <div className="min-w-0 text-[8px] leading-tight font-mono text-left">
                              <p className="font-bold text-white truncate max-w-[130px]">{msg.attachment.name}</p>
                              <p className="text-[#767C82] uppercase text-[7px] mt-0.5">{msg.attachment.type} • {msg.attachment.size}</p>
                            </div>
                          </div>
                        )}
                        {msg.text === '' && msg.isStreaming ? (
                          <div className={`flex items-center gap-2 py-1 font-mono text-[10px] transition-colors duration-500 ${accent.color}`}>
                            <span>Receiving…</span>
                            <span className="flex items-center gap-1">
                              <span className="w-1 h-1 bg-[#6E9C96] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                              <span className="w-1 h-1 bg-[#6E9C96] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                              <span className="w-1 h-1 bg-[#6E9C96] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                            </span>
                          </div>
                        ) : (
                          <>
                            {msg.text && <span>{msg.text}</span>}
                            {msg.isStreaming && <span className="glow-cursor" style={{ backgroundColor: accent.hex, boxShadow: `0 0 6px ${accent.hex}` }}></span>}
                          </>
                        )}
                      </div>
                      
                      {isInterrupted && msg.id === lastStreamMsgIdRef.current && !msg.isStreaming && (
                        <button
                          onClick={handleResume}
                          className="flex items-center gap-1 text-[8.5px] font-mono text-[#C9A15A] hover:text-[#C9A15A]/85 bg-[#C9A15A]/10 hover:bg-[#C9A15A]/20 border border-[#C9A15A]/30 px-2 py-0.5 rounded-md transition-all self-start shadow-xs animate-pulse"
                        >
                          <Play className="w-2.5 h-2.5 fill-[#C9A15A] text-[#C9A15A]" />
                          <span>Resuming signal…</span>
                        </button>
                      )}
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input Board */}
              <div className={`p-3 pb-[54px] border-t relative ${
                settings.theme === 'light' ? 'border-[#111214]/5 bg-[#FFFFFF]/60' : 'border-white/5 bg-[#1A1C1F]/60'
              } backdrop-blur-md`}>
                
                {/* 1. Attachment picker popover */}
                {showAttachmentMenu && (
                  <div className="absolute bottom-[96px] left-3 right-3 z-50 bg-[#16181B] border border-white/10 rounded-2xl p-3 shadow-[0_-12px_36px_rgba(0,0,0,0.65)] animate-slide-up text-white font-mono text-[9px] space-y-2.5">
                    <div className="flex items-center justify-between border-b border-white/5 pb-1.5 px-0.5">
                      <span className="text-[#767C82] font-bold uppercase tracking-wider text-[7.5px] flex items-center gap-1">
                        <HardDrive className="w-3 h-3 text-[#6E9C96]" />
                        <span>iOS Local Sandbox Filesystem</span>
                      </span>
                      <button 
                        onClick={() => setShowAttachmentMenu(false)}
                        className="text-[#767C82] hover:text-white transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2.5">
                      {/* Documents / Code column */}
                      <div className="space-y-1">
                        <p className="text-[#6E9C96] font-bold text-[7.5px] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                          <FileText className="w-3 h-3" />
                          <span>Code / Config</span>
                        </p>
                        {MOCK_FILES.map(file => (
                          <button
                            key={file.name}
                            onClick={() => {
                              setPendingAttachment(file);
                              setShowAttachmentMenu(false);
                              onAddLog(`SandboxFS: Staged code document: ${file.name}`, 'info');
                            }}
                            className="w-full text-left bg-[#24272B]/60 hover:bg-[#6E9C96]/10 hover:text-[#6E9C96] border border-white/5 p-1.5 rounded-lg truncate transition-all text-[8px] flex items-center justify-between gap-1 active:scale-95 cursor-pointer font-mono"
                          >
                            <span className="truncate">{file.name}</span>
                            <span className="text-[7px] text-[#767C82] font-semibold">{file.size}</span>
                          </button>
                        ))}
                      </div>

                      {/* Photo / Screenshot column */}
                      <div className="space-y-1">
                        <p className="text-[#C9A15A] font-bold text-[7.5px] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                          <Image className="w-3 h-3" />
                          <span>Camera Roll</span>
                        </p>
                        {MOCK_PHOTOS.map(photo => (
                          <button
                            key={photo.name}
                            onClick={() => {
                              setPendingAttachment(photo);
                              setShowAttachmentMenu(false);
                              onAddLog(`CameraRoll: Staged capture attachment: ${photo.name}`, 'info');
                            }}
                            className="w-full text-left bg-[#24272B]/60 hover:bg-[#C9A15A]/10 hover:text-[#C9A15A] border border-white/5 p-1.5 rounded-lg truncate transition-all text-[8px] flex items-center justify-between gap-1 active:scale-95 cursor-pointer font-mono"
                          >
                            <span className="truncate">{photo.name}</span>
                            <span className="text-[7px] text-[#767C82] font-semibold">{photo.size}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. Staged Attachment preview banner */}
                {pendingAttachment && (
                  <div className="absolute bottom-[96px] left-3 right-3 z-40 bg-[#16181B]/95 border border-[#6E9C96]/20 rounded-xl p-2 flex items-center justify-between text-white font-mono text-[9px] animate-fade-in backdrop-blur-md shadow-lg">
                    <div className="flex items-center gap-2">
                      <div className={`w-7.5 h-7.5 rounded-lg flex items-center justify-center ${
                        pendingAttachment.type === 'file' ? 'bg-[#6E9C96]/10 text-[#6E9C96]' : 'bg-[#C9A15A]/10 text-[#C9A15A]'
                      }`}>
                        {pendingAttachment.type === 'file' ? <FileText className="w-4 h-4" /> : <Image className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0 text-left">
                        <p className="font-semibold text-[8px] text-white truncate max-w-[170px]">{pendingAttachment.name}</p>
                        <p className="text-[7px] text-[#767C82] uppercase tracking-wider font-bold mt-0.5">{pendingAttachment.type} • {pendingAttachment.size}</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => {
                        setPendingAttachment(null);
                        onAddLog(`SandboxFS: Unstaged pending attachment payload.`, 'info');
                      }}
                      className="p-1 rounded-full hover:bg-white/10 text-[#767C82] hover:text-white transition-colors cursor-pointer"
                      title="Discard Attachment"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* 3. Input fields row */}
                <div className="flex items-center gap-2 relative">
                  {/* Plus Sign Attach Button */}
                  <button
                    onClick={() => {
                      triggerHapticFeedback();
                      if (!isLoaded) {
                        onAddLog('SandboxFS: Connect weights before attaching local files.', 'warning');
                        return;
                      }
                      setShowAttachmentMenu(!showAttachmentMenu);
                    }}
                    disabled={!isLoaded || isGenerating}
                    className={`transition-all p-1.5 rounded-full active:scale-90 border border-white/5 flex items-center justify-center shrink-0 ${
                      showAttachmentMenu 
                        ? 'bg-[#6E9C96]/25 text-[#6E9C96] border-[#6E9C96]/30' 
                        : settings.theme === 'light'
                          ? 'bg-[#111214]/5 text-[#111214]/70 hover:bg-[#111214]/10 hover:text-[#111214] hover:scale-110 duration-100'
                          : 'bg-[#24272B]/70 text-[#767C82] hover:bg-[#24272B]/100 hover:text-white hover:scale-110 duration-100'
                    } disabled:opacity-40 cursor-pointer`}
                    title="Attach Sandboxed Files / Photos"
                  >
                    <Plus className={`w-3.5 h-3.5 transition-transform duration-300 ${showAttachmentMenu ? 'rotate-45' : ''}`} />
                  </button>

                  <div className="relative flex-1">
                    <input 
                      type="text" 
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          triggerHapticFeedback();
                          handleSend();
                        }
                      }}
                      disabled={!isLoaded || isGenerating}
                      placeholder={isGenerating ? "Local inference active..." : isLoaded ? "Listening… (Type to transmit)" : "Idle (Load weights to connect)"}
                      className={`w-full bg-[#111214] border border-white/5 rounded-xl pl-3 pr-8 py-2 text-[10.5px] text-[#ECECEC] placeholder-[#565B60] focus:outline-none disabled:opacity-40 font-mono transition-colors duration-500 ${
                        isInterrupted ? 'focus:border-[#C9A15A]/40' : 'focus:border-[#6E9C96]/40'
                      }`}
                    />
                    {isLoaded && !inputValue && !isGenerating && (
                      <div className={`absolute right-3 w-1.5 h-1.5 rounded-full top-1/2 -translate-y-1/2 transition-all duration-500 ${isInterrupted ? 'bg-[#C9A15A]/50 shadow-[0_0_4px_#C9A15A]' : 'bg-[#6E9C96]/50 shadow-[0_0_4px_#6E9C96]'}`}></div>
                    )}
                  </div>
                  {isGenerating ? (
                    <button 
                      onClick={() => {
                        triggerHapticFeedback();
                        handleInterrupt();
                      }}
                      className="bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 p-1.5 rounded-xl transition-all active:scale-90 hover:scale-105 duration-100"
                      title="Interrupt Signal stream"
                    >
                      <span className="block w-2.5 h-2.5 bg-red-400 rounded-xs animate-pulse"></span>
                    </button>
                  ) : (
                    <button 
                      onClick={() => {
                        triggerHapticFeedback();
                        handleSend();
                      }}
                      disabled={!isLoaded || (!inputValue.trim() && !pendingAttachment)}
                      className={`hover:text-[#8EA48F] disabled:text-[#565B60] hover:scale-125 active:scale-90 duration-100 transition-all p-1.5 flex items-center justify-center shrink-0 ${accent.color}`}
                      title="Transmit Signals"
                    >
                      <Radio className="w-4 h-4 animate-pulse text-[#6E9C96]" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= MODELS TAB (With downloadable weights) ================= */}
          {activePhoneTab === 'models' && (
            <div className="flex-1 flex flex-col overflow-hidden p-4 pb-[54px] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className={`font-bold text-xs uppercase tracking-wide ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`}>Weights Manager</h2>
                  <p className={`text-[8.5px] font-mono ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#767C82]'}`}>Active GGUF Document directories</p>
                </div>
                <button 
                  onClick={() => setShowPicker(true)}
                  className={`border text-[9px] font-mono font-bold px-2 py-1 rounded-lg transition-all ${
                    settings.theme === 'light' ? 'bg-[#111214] text-[#ECECEC]' : 'bg-white/5 border-white/10 text-[#6E9C96] hover:bg-white/10 hover:border-[#6E9C96]/50'
                  }`}
                >
                  Import GGUF
                </button>
              </div>

              {/* Installed Sandbox models list */}
              <div className="space-y-2 max-h-[180px] overflow-y-auto">
                <span className={`text-[8px] font-mono font-bold uppercase tracking-widest ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#767C82]'}`}>Sandboxed Models</span>
                {models.filter(m => m.status === 'imported').map((model) => {
                  const isCurrent = activeModelId === model.id;
                  return (
                    <div 
                      key={model.id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between ${
                        isCurrent 
                          ? `${accent.bg} ${accent.border}` 
                          : settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/60 border-white/5'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <span className={`text-[10px] font-mono block truncate ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`} title={model.name}>
                          {model.name}
                        </span>
                        <span className="text-[8px] font-mono text-[#767C82]">GGUF • Payload: {model.sizeGB.toFixed(1)} GB</span>
                      </div>
                      <div className="shrink-0 pl-2">
                        {isCurrent ? (
                          <span className={`text-[8.5px] font-mono font-bold uppercase ${accent.color}`}>ACTIVE</span>
                        ) : (
                          <button
                            onClick={() => handleLoadModel(model.id)}
                            disabled={isLoading}
                            className="bg-white/5 border border-white/10 text-xs px-2 py-0.5 rounded-md text-[#767C82] hover:text-[#ECECEC] transition-all"
                          >
                            Load
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Cloud Download Registry list */}
              <div className="flex-1 flex flex-col overflow-hidden min-h-[140px]">
                <span className={`text-[8px] font-mono font-bold uppercase tracking-widest mb-1.5 ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#767C82]'}`}>Cloud Hub Registry</span>
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {models.filter(m => m.status === 'not_imported').map((model) => {
                    const dl = downloads[model.id];
                    return (
                      <div 
                        key={model.id} 
                        className={`p-2.5 rounded-xl border ${
                          settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="min-w-0 flex-1">
                            <span className={`text-[10px] font-mono block truncate ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`}>
                              {model.name.replace('.gguf', '')}
                            </span>
                            <span className="text-[8px] font-mono text-[#767C82] block mt-0.5">
                              Weights: {model.params} • File: {model.sizeGB.toFixed(1)} GB
                            </span>
                          </div>
                          
                          <div className="shrink-0">
                            {dl?.isDownloading ? (
                              <div className="flex flex-col items-end text-right">
                                <span className="text-[8px] font-mono text-[#6E9C96] animate-pulse">DL: {dl.progress}%</span>
                                <span className="text-[7px] font-mono text-[#767C82]">{dl.speed}</span>
                              </div>
                            ) : (
                              <button
                                onClick={() => handleModelDownload(model.id, model.name, model.sizeGB)}
                                className={`flex items-center gap-0.5 bg-[#6E9C96]/10 border border-[#6E9C96]/20 text-[#6E9C96] hover:bg-[#6E9C96]/20 hover:text-[#ECECEC] text-[8.5px] font-mono px-2 py-1 rounded-md transition-all`}
                              >
                                <Download className="w-2.5 h-2.5" />
                                <span>Fetch</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Progress Bar overlay */}
                        {dl?.isDownloading && (
                          <div className="w-full bg-[#111214]/60 h-1 rounded-full overflow-hidden mt-2 border border-white/5">
                            <div 
                              className="bg-[#6E9C96] h-full rounded-full transition-all duration-300"
                              style={{ width: `${dl.progress}%` }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================= HISTORY TAB ================= */}
          {activePhoneTab === 'history' && (
            <div className="flex-1 flex flex-col overflow-hidden p-4 pb-[54px] space-y-4">
              <div>
                <h2 className={`font-bold text-xs uppercase tracking-wide ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`}>Transmission Logs</h2>
                <p className={`text-[8.5px] font-mono ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#767C82]'}`}>Restorable sandboxed conversations</p>
              </div>

              {/* History selection preset block */}
              <div className="flex-1 overflow-y-auto space-y-2.5">
                {HISTORIES_PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleLoadHistory(p)}
                    className={`w-full text-left p-3 rounded-xl border transition-all flex flex-col justify-between hover:bg-white/5 ${
                      settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5'
                    }`}
                  >
                    <div className="flex justify-between items-center w-full mb-1">
                      <span className={`text-[10px] font-mono font-bold truncate ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`}>{p.title}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-[#767C82]" />
                    </div>
                    <span className="text-[8px] font-mono text-[#767C82]">Model: {p.model}</span>
                    <span className="text-[7.5px] font-mono text-[#767C82] block mt-1">Stored payloads: {p.messages.length} transmission blocks</span>
                  </button>
                ))}
              </div>

              {/* Quick Actions Footer */}
              <div className="space-y-2">
                <span className={`text-[8px] font-mono font-bold uppercase tracking-widest ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#767C82]'}`}>Backup Actions</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleExportChat}
                    className="flex items-center justify-center gap-1.5 bg-[#24272B]/60 hover:bg-[#24272B] border border-white/5 text-[9px] font-mono font-semibold py-2 rounded-xl text-[#ECECEC] transition-all"
                  >
                    <Share2 className="w-3 h-3 text-[#6E9C96]" />
                    <span>Export</span>
                  </button>
                  <button
                    onClick={() => importFileRef.current?.click()}
                    className="flex items-center justify-center gap-1.5 bg-[#24272B]/60 hover:bg-[#24272B] border border-white/5 text-[9px] font-mono font-semibold py-2 rounded-xl text-[#ECECEC] transition-all"
                  >
                    <Upload className="w-3 h-3 text-[#C9A15A]" />
                    <span>Import</span>
                  </button>
                  <input 
                    type="file" 
                    ref={importFileRef}
                    onChange={handleImportChat}
                    accept=".json" 
                    className="hidden" 
                  />
                </div>
              </div>
            </div>
          )}

          {/* ================= SETTINGS & ABOUT TAB ================= */}
          {activePhoneTab === 'settings' && (
            <div className="flex-1 flex flex-col overflow-hidden p-4 pb-[54px] space-y-4 text-[9.5px]">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className={`font-bold text-xs uppercase tracking-wide ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`}>System Settings</h2>
                  <p className={`text-[8.5px] font-mono ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#767C82]'}`}>Configure llama.cpp runtime</p>
                </div>
                <button 
                  onClick={() => setActivePhoneTab('chat')}
                  className={`text-[9px] font-mono font-bold text-[#6E9C96] hover:text-[#8EA48F]`}
                >
                  Done
                </button>
              </div>

              {/* Scrollable Form parameters */}
              <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 font-mono">
                
                {/* 1. APPEARANCE SECTION */}
                <div className={`p-3 rounded-2xl border space-y-2.5 ${
                  settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5'
                }`}>
                  <span className={`text-[8px] font-bold uppercase tracking-wider text-[#767C82] flex items-center gap-1 border-b border-white/5 pb-1`}>
                    <Eye className="w-3 h-3" />
                    <span>Appearance</span>
                  </span>
                  
                  {/* Theme Switcher */}
                  <div className="flex items-center justify-between">
                    <span>Theme</span>
                    <div className="flex bg-[#111214] p-0.5 rounded-lg border border-white/5 gap-1 text-[8.5px]">
                      {(['dark', 'light', 'system'] as const).map(t => (
                        <button
                          key={t}
                          onClick={() => setSettings(prev => ({ ...prev, theme: t }))}
                          className={`px-1.5 py-0.5 rounded capitalize ${settings.theme === t ? 'bg-[#6E9C96] text-[#111214] font-bold' : 'text-[#767C82]'}`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Accent Color selection */}
                  <div className="flex items-center justify-between">
                    <span>Accent Color</span>
                    <div className="flex gap-1.5">
                      {(['teal', 'amber', 'green', 'purple', 'gray'] as const).map(c => {
                        const bgMap = { teal: 'bg-[#6E9C96]', amber: 'bg-[#C9A15A]', green: 'bg-[#5F9B74]', purple: 'bg-[#8A7FA3]', gray: 'bg-[#767C82]' };
                        return (
                          <button
                            key={c}
                            onClick={() => setSettings(prev => ({ ...prev, accentColor: c }))}
                            className={`w-3 h-3 rounded-full ${bgMap[c]} border flex items-center justify-center transition-transform ${settings.accentColor === c ? 'scale-125 border-white' : 'border-transparent'}`}
                            title={c}
                          >
                            {settings.accentColor === c && <Check className="w-2 h-2 text-[#111214] font-bold" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Analog intensity slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span>Fog Intensity</span>
                      <span className="text-[#6E9C96]">{settings.analogIntensity}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" max="100" 
                      value={settings.analogIntensity}
                      onChange={(e) => setSettings(prev => ({ ...prev, analogIntensity: Number(e.target.value) }))}
                      className="w-full accent-[#6E9C96] h-1 rounded"
                    />
                  </div>

                  {/* Film Grain Amount slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span>Film Grain</span>
                      <span className="text-[#6E9C96]">{settings.filmGrain}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" max="100" 
                      value={settings.filmGrain}
                      onChange={(e) => setSettings(prev => ({ ...prev, filmGrain: Number(e.target.value) }))}
                      className="w-full accent-[#6E9C96] h-1 rounded"
                    />
                  </div>

                  {/* Scanline Strength slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span>Scanlines Strength</span>
                      <span className="text-[#6E9C96]">{settings.scanlineStrength}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" max="100" 
                      value={settings.scanlineStrength}
                      onChange={(e) => setSettings(prev => ({ ...prev, scanlineStrength: Number(e.target.value) }))}
                      className="w-full accent-[#6E9C96] h-1 rounded"
                    />
                  </div>

                  {/* Animation Speed Slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span>Inference Speed</span>
                      <span className="text-[#6E9C96]">{settings.animationSpeed.toFixed(1)}x</span>
                    </div>
                    <input 
                      type="range" 
                      min="0.5" max="2.0" step="0.1"
                      value={settings.animationSpeed}
                      onChange={(e) => setSettings(prev => ({ ...prev, animationSpeed: Number(e.target.value) }))}
                      className="w-full accent-[#6E9C96] h-1 rounded"
                    />
                  </div>
                </div>

                {/* 2. AI SETTINGS */}
                <div className={`p-3 rounded-2xl border space-y-2.5 ${
                  settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5'
                }`}>
                  <span className={`text-[8px] font-bold uppercase tracking-wider text-[#767C82] flex items-center gap-1 border-b border-white/5 pb-1`}>
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>AI Model Context</span>
                  </span>

                  <div className="flex flex-col space-y-1">
                    <span>Default Weights File</span>
                    <select
                      value={settings.defaultModel}
                      onChange={(e) => setSettings(prev => ({ ...prev, defaultModel: e.target.value }))}
                      className="bg-[#111214] border border-white/5 p-1 rounded font-mono text-[9px]"
                    >
                      <option value="phi-3-mini">Phi-3-Mini (3.8B)</option>
                      <option value="llama-3-8b">Llama-3-8B</option>
                      <option value="gemma-2-2b">Gemma-2-2B</option>
                    </select>
                  </div>

                  <div className="flex justify-between items-center">
                    <span>Context Length (n_ctx)</span>
                    <select
                      value={settings.contextLength}
                      onChange={(e) => setSettings(prev => ({ ...prev, contextLength: Number(e.target.value) }))}
                      className="bg-[#111214] border border-white/5 p-0.5 rounded font-mono text-[9px]"
                    >
                      <option value="512">512</option>
                      <option value="1024">1024</option>
                      <option value="2048">2048</option>
                      <option value="4096">4096</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span>Temperature</span>
                      <span className="text-[#6E9C96]">{settings.temperature}</span>
                    </div>
                    <input 
                      type="range" 
                      min="0.1" max="1.5" step="0.05"
                      value={settings.temperature}
                      onChange={(e) => setSettings(prev => ({ ...prev, temperature: Number(e.target.value) }))}
                      className="w-full accent-[#6E9C96] h-1 rounded"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span>Top-P</span>
                      <span className="text-[#6E9C96]">{settings.topP}</span>
                    </div>
                    <input 
                      type="range" 
                      min="0.1" max="1.0" step="0.05"
                      value={settings.topP}
                      onChange={(e) => setSettings(prev => ({ ...prev, topP: Number(e.target.value) }))}
                      className="w-full accent-[#6E9C96] h-1 rounded"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span>Max Tokens</span>
                      <span className="text-[#6E9C96]">{settings.maxTokens}</span>
                    </div>
                    <input 
                      type="range" 
                      min="64" max="2048" step="64"
                      value={settings.maxTokens}
                      onChange={(e) => setSettings(prev => ({ ...prev, maxTokens: Number(e.target.value) }))}
                      className="w-full accent-[#6E9C96] h-1 rounded"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span>Seed</span>
                    <input 
                      type="number" 
                      value={settings.seed}
                      onChange={(e) => setSettings(prev => ({ ...prev, seed: Number(e.target.value) }))}
                      className="bg-[#111214] border border-white/5 w-16 p-0.5 rounded text-center text-[9px]"
                    />
                  </div>

                  <div className="flex flex-col space-y-1 border-t border-white/5 pt-2.5 mt-2">
                    <span className="text-[8px] font-bold uppercase tracking-wider text-[#767C82] flex items-center gap-1">
                      <SlidersHorizontal className="w-3 h-3 text-[#6E9C96]" />
                      <span>Custom Prompt for Active Model</span>
                    </span>
                    <span className="text-[7.5px] px-1.5 py-0.5 rounded bg-[#6E9C96]/15 text-[#6E9C96] font-mono font-bold uppercase truncate max-w-[180px] self-start mt-1 mb-2">
                      {currentModelName}
                    </span>

                    <div className="space-y-2">
                      <div className="flex flex-col space-y-0.5">
                        <span className="text-[7.5px] text-[#767C82] uppercase tracking-wider font-bold">Prompt Title</span>
                        <input 
                          type="text" 
                          value={currentPromptData.title}
                          onChange={(e) => handleUpdatePrompt('title', e.target.value)}
                          placeholder="e.g. Swift Diagnostics Expert"
                          className="bg-[#111214] border border-white/5 rounded px-2 py-1 text-[9px] w-full font-mono text-[#ECECEC] focus:outline-none focus:border-[#6E9C96]/30"
                        />
                      </div>

                      <div className="flex flex-col space-y-0.5">
                        <span className="text-[7.5px] text-[#767C82] uppercase tracking-wider font-bold">Instruction Text</span>
                        <textarea 
                          value={currentPromptData.prompt}
                          onChange={(e) => handleUpdatePrompt('prompt', e.target.value)}
                          placeholder="System instructions to guide local LLM decoding..."
                          rows={3}
                          className="bg-[#111214] border border-white/5 rounded p-1.5 text-[9px] w-full font-mono text-[#ECECEC] focus:outline-none focus:border-[#6E9C96]/30 leading-normal"
                        />
                      </div>

                      <div className="flex justify-between items-center text-[7.5px] text-[#767C82] pt-1">
                        <span>Guiding: <span className="text-[#6E9C96] font-bold">Active Thread</span></span>
                        <button
                          onClick={() => {
                            const defaults: Record<string, { title: string, prompt: string }> = {
                              'phi-3-mini': { title: 'Productivity Assistant', prompt: 'You are an ultra-fast local assistant. Provide brief, concise, and useful responses for on-the-go productivity.' },
                              'llama-3-8b': { title: 'Xcode iOS Engineer', prompt: 'You are an expert iOS and Swift compiler diagnostics engineer. Assist with memory-safety, performance optimization, and clean architectural design.' },
                              'gemma-2-2b': { title: 'Creative Copywriter', prompt: 'You are a creative writer. Assist the user with engaging ideas, slogans, and copy tailored for mobile screens.' }
                            };
                            const def = defaults[currentModelId] || { title: 'General Assistant', prompt: 'You are a helpful assistant.' };
                            handleUpdatePrompt('title', def.title);
                            handleUpdatePrompt('prompt', def.prompt);
                            onAddLog(`System Settings: Reverted prompt for ${currentModelName} to default factory spec.`, 'info');
                          }}
                          className="text-[#C9A15A] hover:underline font-bold"
                        >
                          Reset Defaults
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. PERFORMANCE SECTION */}
                <div className={`p-3 rounded-2xl border space-y-2.5 ${
                  settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5'
                }`}>
                  <span className={`text-[8px] font-bold uppercase tracking-wider text-[#767C82] flex items-center gap-1 border-b border-white/5 pb-1`}>
                    <Sliders className="w-3 h-3" />
                    <span>Performance Tuning</span>
                  </span>

                  <div className="flex items-center justify-between">
                    <span>Metal GPU Acceleration</span>
                    <input 
                      type="checkbox" 
                      checked={settings.metalAcceleration}
                      onChange={(e) => setSettings(prev => ({ ...prev, metalAcceleration: e.target.checked }))}
                      className="rounded accent-[#6E9C96] w-3 h-3"
                    />
                  </div>

                  {settings.metalAcceleration && (
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span>Metal Offloaded Layers</span>
                        <span className="text-[#6E9C96]">{settings.gpuLayers} / 99</span>
                      </div>
                      <input 
                        type="range" 
                        min="0" max="99" 
                        value={settings.gpuLayers}
                        onChange={(e) => setSettings(prev => ({ ...prev, gpuLayers: Number(e.target.value) }))}
                        className="w-full accent-[#6E9C96] h-1 rounded"
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span>CPU Threads Bound</span>
                      <span className="text-[#6E9C96]">{settings.cpuThreads} Threads</span>
                    </div>
                    <input 
                      type="range" 
                      min="1" max="12" 
                      value={settings.cpuThreads}
                      onChange={(e) => setSettings(prev => ({ ...prev, cpuThreads: Number(e.target.value) }))}
                      className="w-full accent-[#6E9C96] h-1 rounded"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span>Auto-unload inactive models</span>
                    <input 
                      type="checkbox" 
                      checked={settings.autoUnload}
                      onChange={(e) => setSettings(prev => ({ ...prev, autoUnload: e.target.checked }))}
                      className="rounded accent-[#6E9C96] w-3 h-3"
                    />
                  </div>

                  <div className="bg-[#111214] border border-white/5 rounded-lg p-2 flex justify-between items-center text-[8.5px]">
                    <span className="text-[#767C82]">VRAM Allocated:</span>
                    <span className="font-bold text-[#6E9C96]">
                      {isLoaded ? models.find(m => m.id === selectedModelId)?.sizeGB.toFixed(1) : '0.0'} GB Unified
                    </span>
                  </div>
                </div>

                {/* MEMORY VAULT (memories.json) */}
                <div className={`p-3 rounded-2xl border space-y-2.5 ${
                  settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5'
                }`}>
                  <span className={`text-[8px] font-bold uppercase tracking-wider text-[#767C82] flex items-center gap-1 border-b border-white/5 pb-1`}>
                    <Database className="w-3 h-3 text-[#6E9C96]" />
                    <span>Memory Vault (memories.json)</span>
                  </span>

                  <div className="space-y-1.5 max-h-[110px] overflow-y-auto pr-1">
                    {memories.length === 0 ? (
                      <p className="text-[8px] text-[#767C82] italic leading-relaxed">
                        No persistent memories stored in memories.json yet. Ask the model some facts in chat and click the "Save Memory" button on the chat toolbar.
                      </p>
                    ) : (
                      <ul className="space-y-1">
                        {memories.map((m, idx) => (
                          <li key={idx} className="flex gap-1 items-start text-[8px] text-[#ECECEC] leading-tight bg-[#111214]/40 p-1.5 rounded border border-white/5 font-mono">
                            <span className="text-[#6E9C96]">•</span>
                            <span>{m}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {memories.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={() => {
                          const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(memories, null, 2));
                          const downloadAnchor = document.createElement('a');
                          downloadAnchor.setAttribute("href", dataStr);
                          downloadAnchor.setAttribute("download", "memories.json");
                          document.body.appendChild(downloadAnchor);
                          downloadAnchor.click();
                          downloadAnchor.remove();
                          onAddLog('MemoryManager: Exported current memories list as memories.json', 'success');
                        }}
                        className="bg-[#111214] border border-white/5 rounded-lg py-1 hover:bg-white/5 text-[#ECECEC] font-bold text-center text-[8px] flex items-center justify-center gap-1"
                      >
                        <Download className="w-3 h-3 text-[#6E9C96]" />
                        <span>Export JSON</span>
                      </button>
                      <button
                        onClick={() => {
                          setMemories([]);
                          localStorage.removeItem('signal_simulator_memories');
                          onAddLog('MemoryManager: Purged memories.json contents from persistent local storage.', 'warning');
                        }}
                        className="bg-[#111214] border border-white/5 rounded-lg py-1 hover:bg-white/5 text-red-400 font-bold text-center text-[8px] flex items-center justify-center gap-1"
                      >
                        <Trash2 className="w-3 h-3 text-red-400" />
                        <span>Clear Vault</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* 4. PRIVACY CENTER */}
                <div className={`p-3 rounded-2xl border space-y-2.5 ${
                  settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5'
                }`}>
                  <span className={`text-[8px] font-bold uppercase tracking-wider text-[#767C82] flex items-center gap-1 border-b border-white/5 pb-1`}>
                    <Shield className="w-3 h-3" />
                    <span>Privacy Safeguards</span>
                  </span>

                  <div className="space-y-1 text-[#767C82] leading-relaxed text-[8.5px]">
                    <p className="flex items-center gap-1.5 font-bold text-[#ECECEC]">
                      <span className="w-1.5 h-1.5 bg-[#5F9B74] rounded-full" />
                      <span>Local-Only Models</span>
                    </p>
                    <p>No networks are queried during generation. Compilation compiles exclusively on device.</p>
                  </div>

                  <div className="space-y-1 text-[#767C82] leading-relaxed text-[8.5px]">
                    <p className="flex items-center gap-1.5 font-bold text-[#ECECEC]">
                      <span className="w-1.5 h-1.5 bg-[#5F9B74] rounded-full" />
                      <span>Zero Internet Footprint</span>
                    </p>
                    <p>Runs sandboxed inside documents directory. Fully functional in Airplane Mode.</p>
                  </div>

                  <div className="space-y-1.5 pt-1.5 border-t border-white/5">
                    <button
                      onClick={() => {
                        setMessages([]);
                        onAddLog('Privacy Center: Erased all conversations from device RAM.', 'success');
                      }}
                      className="w-full bg-[#111214] border border-white/5 rounded-lg py-1 hover:bg-white/5 text-[#ECECEC] font-bold text-center"
                    >
                      Clear Conversations
                    </button>
                    <button
                      onClick={handleClearCachedModels}
                      className="w-full bg-[#111214] border border-white/5 rounded-lg py-1 hover:bg-white/5 text-red-400 font-bold text-center"
                    >
                      Clear Cached Models
                    </button>
                  </div>
                </div>

                {/* ADVANCED AI & MEMORY OPTIONS */}
                <div className={`p-3 rounded-2xl border space-y-2.5 ${
                  settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5'
                }`}>
                  <span className={`text-[8px] font-bold uppercase tracking-wider text-[#767C82] flex items-center gap-1 border-b border-white/5 pb-1`}>
                    <Cpu className="w-3 h-3 text-[#6E9C96]" />
                    <span>Advanced</span>
                  </span>

                  <div className="flex items-center justify-between">
                    <span>Auto Summarize History</span>
                    <input 
                      type="checkbox" 
                      checked={settings.autoSummarizeHistory ?? true}
                      onChange={(e) => {
                        setSettings(prev => ({ ...prev, autoSummarizeHistory: e.target.checked }));
                        onAddLog(`System Settings: ${e.target.checked ? 'Enabled' : 'Disabled'} Auto Summarize History pipeline.`, 'info');
                      }}
                      className="rounded accent-[#6E9C96] w-3 h-3"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span>Context Window</span>
                    <select
                      value={settings.contextWindowTokens ?? 16384}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setSettings(prev => ({ ...prev, contextWindowTokens: val }));
                        onAddLog(`System Settings: Allocated local context window to ${val} tokens.`, 'info');
                      }}
                      className="bg-[#111214] border border-white/5 p-0.5 rounded font-mono text-[9px] text-[#ECECEC] focus:outline-none"
                    >
                      <option value="2048">2048 Tokens</option>
                      <option value="4096">4096 Tokens</option>
                      <option value="8192">8192 Tokens</option>
                      <option value="16384">16384 Tokens</option>
                      <option value="32768">32768 Tokens</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between">
                    <span>Summary Interval</span>
                    <select
                      value={settings.summaryInterval ?? 15}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setSettings(prev => ({ ...prev, summaryInterval: val }));
                        onAddLog(`System Settings: Set dynamic summarization threshold to every ${val} messages.`, 'info');
                      }}
                      className="bg-[#111214] border border-white/5 p-0.5 rounded font-mono text-[9px] text-[#ECECEC] focus:outline-none"
                    >
                      <option value="5">Every 5 Messages</option>
                      <option value="10">Every 10 Messages</option>
                      <option value="15">Every 15 Messages</option>
                      <option value="20">Every 20 Messages</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between">
                    <span>Keep Recent</span>
                    <select
                      value={settings.keepRecentMessages ?? 25}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setSettings(prev => ({ ...prev, keepRecentMessages: val }));
                        onAddLog(`System Settings: Configured memory retention block to keep ${val} recent messages.`, 'info');
                      }}
                      className="bg-[#111214] border border-white/5 p-0.5 rounded font-mono text-[9px] text-[#ECECEC] focus:outline-none"
                    >
                      <option value="10">10 Messages</option>
                      <option value="15">15 Messages</option>
                      <option value="20">20 Messages</option>
                      <option value="25">25 Messages</option>
                      <option value="30">30 Messages</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between">
                    <span>Preserve System Prompt</span>
                    <input 
                      type="checkbox" 
                      checked={settings.preserveSystemPrompt ?? true}
                      onChange={(e) => {
                        setSettings(prev => ({ ...prev, preserveSystemPrompt: e.target.checked }));
                        onAddLog(`System Settings: ${e.target.checked ? 'Preserving' : 'Discarding'} system instruction blocks during compression.`, 'info');
                      }}
                      className="rounded accent-[#6E9C96] w-3 h-3"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span>Dynamic Context</span>
                    <input 
                      type="checkbox" 
                      checked={settings.dynamicContext ?? true}
                      onChange={(e) => {
                        setSettings(prev => ({ ...prev, dynamicContext: e.target.checked }));
                        onAddLog(`System Settings: ${e.target.checked ? 'Activated' : 'Suspended'} dynamic attention and context padding.`, 'info');
                      }}
                      className="rounded accent-[#6E9C96] w-3 h-3"
                    />
                  </div>
                </div>

                {/* 5. INTERFACE TOGGLES */}
                <div className={`p-3 rounded-2xl border space-y-2.5 ${
                  settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5'
                }`}>
                  <span className={`text-[8px] font-bold uppercase tracking-wider text-[#767C82] flex items-center gap-1 border-b border-white/5 pb-1`}>
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>Interface Preferences</span>
                  </span>

                  {[
                    { label: 'Haptic Feedback', key: 'hapticFeedback' as const },
                    { label: 'Typing Animation', key: 'typingAnimation' as const },
                    { label: 'Sound Effects', key: 'soundEffects' as const },
                    { label: 'Auto Scroll Feed', key: 'autoScroll' as const },
                    { label: 'Dynamic Type', key: 'dynamicType' as const }
                  ].map(({ label, key }) => (
                    <div key={key} className="flex items-center justify-between">
                      <span>{label}</span>
                      <input 
                        type="checkbox" 
                        checked={settings[key]}
                        onChange={(e) => setSettings(prev => ({ ...prev, [key]: e.target.checked }))}
                        className="rounded accent-[#6E9C96] w-3 h-3"
                      />
                    </div>
                  ))}
                </div>

                {/* 6. ABOUT INTERACTIVE LINK */}
                <div className={`p-3 rounded-2xl border ${
                  settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5 hover:bg-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5 hover:bg-white/5'
                } transition-all`}>
                  <button
                    onClick={() => setActivePhoneTab('about')}
                    className="w-full flex items-center justify-between text-left font-bold py-0.5"
                  >
                    <span className="flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-[#6E9C96]" />
                      <span>About Signal Platform</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#767C82]" />
                  </button>
                </div>

              </div>
            </div>
          )}

          {/* ================= ABOUT TAB ================= */}
          {activePhoneTab === 'about' && (
            <div className="flex-1 flex flex-col overflow-hidden p-4 pb-[54px] space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className={`font-bold text-xs uppercase tracking-wide ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`}>System Manifest</h2>
                  <p className={`text-[8.5px] font-mono ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#767C82]'}`}>Diagnostics and license payload</p>
                </div>
                <button 
                  onClick={() => setActivePhoneTab('chat')}
                  className={`text-[9px] font-mono font-bold text-[#6E9C96] hover:text-[#8EA48F]`}
                >
                  Done
                </button>
              </div>

              {/* Scrollable About Content */}
              <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 font-mono text-[9.5px]">
                {/* 1. APP BRANDING HEADER */}
                <div className={`p-4 rounded-2xl border flex flex-col items-center text-center space-y-2.5 ${
                  settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5'
                }`}>
                  {/* Glowing Signal Wave Logo */}
                  <div className="relative w-12 h-12 flex items-center justify-center">
                    <div className="absolute inset-0 bg-[#6E9C96]/15 rounded-full animate-ping opacity-45" style={{ animationDuration: '3s' }} />
                    <div className="absolute inset-1 bg-[#6E9C96]/20 rounded-full animate-pulse-slow" />
                    <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                      settings.theme === 'light' ? 'bg-white border-[#111214]/10 text-[#111214]' : 'bg-[#111214] border-white/10 text-white'
                    } shadow-md z-10`}>
                      <span className="text-base select-none">💬</span>
                    </div>
                  </div>

                  <div>
                    <h3 className={`text-[13px] font-bold tracking-tight uppercase ${settings.theme === 'light' ? 'text-[#111214]' : 'text-[#ECECEC]'}`}>Signal Core</h3>
                    <p className="text-[7.5px] text-[#767C82] mt-0.5 tracking-wider uppercase font-semibold">Local AI Platform for iOS</p>
                  </div>

                  <p className={`text-[8.5px] leading-relaxed max-w-[200px] ${settings.theme === 'light' ? 'text-[#565B60]' : 'text-[#B2B7BC]'}`}>
                    A secure, sandboxed client implementing on-device language model inference via compiled C++ metal shaders.
                  </p>
                </div>

                {/* 2. SPECIFICATION MATRIX */}
                <div className={`p-3 rounded-2xl border space-y-2 ${
                  settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5'
                }`}>
                  <span className={`text-[8px] font-bold uppercase tracking-wider text-[#767C82] flex items-center gap-1 border-b border-white/5 pb-1`}>
                    <Info className="w-3 h-3" />
                    <span>Specifications</span>
                  </span>

                  <div className="space-y-1.5 text-[8.5px]">
                    <div className="flex justify-between">
                      <span className="text-[#767C82]">Kernel Backend:</span>
                      <span className="font-bold text-[#ECECEC]">llama.cpp v3.0.0</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#767C82]">Compilation Target:</span>
                      <span className="font-bold text-[#6E9C96]">ARM64-NEON-Metal</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#767C82]">Compute Pipeline:</span>
                      <span className="font-bold text-[#ECECEC]">Metal Shading Language 3.1</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#767C82]">Memory Mode:</span>
                      <span className="font-bold text-[#ECECEC]">mmap Zero-Copy (Direct)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#767C82]">Sandbox Root:</span>
                      <span className="font-bold text-[#ECECEC]">~/Documents/weights</span>
                    </div>
                  </div>
                </div>

                {/* 3. DIAGNOSTICS & SYSTEM BUILD */}
                <div className={`p-3 rounded-2xl border space-y-2 ${
                  settings.theme === 'light' ? 'bg-[#FFFFFF] border-[#111214]/5' : 'bg-[#1A1C1F]/40 border-white/5'
                }`}>
                  <span className={`text-[8px] font-bold uppercase tracking-wider text-[#767C82] flex items-center gap-1 border-b border-white/5 pb-1`}>
                    <Laptop className="w-3 h-3" />
                    <span>Diagnostics</span>
                  </span>

                  <div className="space-y-1.5 text-[8.5px]">
                    <div className="flex justify-between">
                      <span className="text-[#767C82]">App Version:</span>
                      <span className="font-bold text-[#ECECEC]">v1.4.0 (Build 2026.0710)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#767C82]">Project State:</span>
                      <span className="font-bold text-[#6E9C96]">Open Static Dev</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#767C82]">License:</span>
                      <span className="font-bold text-[#ECECEC]">MIT License</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#767C82]">GitHub Repo:</span>
                      <a 
                        href="https://github.com/open-static/signal" 
                        target="_blank" 
                        rel="noreferrer" 
                        className="text-[#6E9C96] hover:underline font-bold"
                      >
                        github/signal
                      </a>
                    </div>
                    <div className="flex justify-between border-t border-white/5 pt-1.5 mt-1 text-[7.5px] text-[#767C82]">
                      <span>Unified Memory Target:</span>
                      <span className="text-[#B2B7BC]">Apple Silicon A17 Pro (8GB)</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* UIDocumentPicker Simulation Overlay */}
          {showPicker && (
            <div className="absolute inset-0 bg-black/82 z-50 flex flex-col justify-end">
              <div className="bg-[#1A1C1F] rounded-t-[28px] p-4.5 max-h-[70%] flex flex-col overflow-hidden border-t border-white/5 animate-slide-up">
                
                <div className="flex items-center justify-between border-b border-white/5 pb-3">
                  <div className="flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-[#767C82]" />
                    <span className="font-mono text-[9px] uppercase font-bold text-[#B2B7BC] tracking-wider">Storage Directory</span>
                  </div>
                  <button 
                    onClick={() => setShowPicker(false)}
                    className={`text-[9.5px] font-mono uppercase hover:text-[#8EA48F] ${accent.color}`}
                  >
                    Cancel
                  </button>
                </div>

                <div className="py-2.5">
                  <p className="text-[8px] text-[#767C82] uppercase tracking-wider font-mono">External Sandboxed Weights Found</p>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 py-1">
                  {importPresets.map((preset) => (
                    <button
                      key={preset.name}
                      onClick={() => handleSimulatedImport(preset.name, preset.size)}
                      className="w-full bg-[#24272B]/60 hover:bg-[#24272B]/90 border border-white/5 rounded-xl p-3 flex items-center justify-between transition-all group"
                    >
                      <div className="flex flex-col items-start text-left">
                        <span className="text-[10px] font-mono text-[#ECECEC] break-all">{preset.name}</span>
                        <span className="text-[8.5px] text-[#767C82] font-mono mt-0.5">Format: GGUF • Payload: {preset.size} GB</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-[#565B60] group-hover:text-[#6E9C96] transition-colors" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Memory Saved Glowing Animation Overlay */}
          {showMemorySavedAnimation && (
            <div className="absolute inset-0 bg-black/60 z-50 flex items-center justify-center p-6 backdrop-blur-sm transition-all duration-300">
              <div className="bg-[#1A1C1F]/95 border border-[#6E9C96]/30 backdrop-blur-xl rounded-[24px] p-6 text-center max-w-[220px] shadow-[0_0_24px_rgba(110,156,150,0.25)] flex flex-col items-center justify-center space-y-3.5 transform transition-transform duration-300 scale-100">
                <div className="w-14 h-14 rounded-full bg-[#6E9C96]/10 border border-[#6E9C96]/30 flex items-center justify-center shadow-[0_0_12px_rgba(110,156,150,0.15)] relative animate-pulse">
                  <Brain className="w-6 h-6 text-[#6E9C96]" />
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#5F9B74] border border-[#1A1C1F] flex items-center justify-center">
                    <Check className="w-3.5 h-3.5 text-[#111214] font-bold" />
                  </div>
                </div>
                <div className="space-y-1">
                  <h4 className="font-mono text-[9px] font-bold text-white uppercase tracking-wider">Memory Secured</h4>
                  <p className="text-[8px] font-mono text-[#767C82] leading-tight">
                    Summarized conversation facts successfully written to local <span className="text-[#ECECEC] font-bold">memories.json</span>.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating Translucent Dock */}
      <div className="absolute bottom-2 left-3.5 right-3.5 z-40 pointer-events-auto">
        <div className="bg-[#121315]/85 border border-white/10 backdrop-blur-xl rounded-[20px] px-1 py-1.5 flex justify-around items-center shadow-[0_12px_40px_rgba(0,0,0,0.7)] text-white/90 transition-all duration-300">
          {[
            { id: 'chat' as const, label: 'Signal', icon: MessageSquare, emoji: '💬' },
            { id: 'models' as const, label: 'Models', icon: Cpu, emoji: '🧠' },
            { id: 'history' as const, label: 'History', icon: History, emoji: '🕘' },
            { id: 'settings' as const, label: 'Settings', icon: Settings, emoji: '⚙️' },
            { id: 'about' as const, label: 'About', icon: Info, emoji: 'ℹ️' },
          ].map((tab) => {
            const isActive = activePhoneTab === tab.id;
            const IconComponent = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  triggerHapticFeedback();
                  setActivePhoneTab(tab.id);
                }}
                className="relative flex flex-col items-center justify-center py-1 flex-1 transition-all active:scale-90 hover:scale-105 duration-100 cursor-pointer select-none group"
              >
                {isActive && (
                  <div className="absolute inset-0 rounded-xl bg-white/10 border border-white/5 -z-10" />
                )}
                <div className={`relative transition-all duration-300 ${
                  isActive ? `${accent.color} scale-110` : 'text-[#767C82] group-hover:text-white/80'
                }`}>
                  <IconComponent className="w-4 h-4" />
                </div>
                <span className={`text-[7px] font-mono mt-0.5 tracking-tight transition-colors duration-300 ${
                  isActive ? 'text-white font-bold' : 'text-[#767C82]'
                }`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* iPhone Home Indicator bar */}
      <div className="absolute bottom-0.5 left-0 right-0 h-1.5 flex items-center justify-center z-40 pointer-events-none">
        <div className="w-24 h-1 bg-[#24272B]/60 rounded-full border border-white/5 opacity-60"></div>
      </div>
    </div>
  );
}
