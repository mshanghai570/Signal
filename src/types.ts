export interface GGUFModel {
  id: string;
  name: string;
  sizeGB: number;
  params: string;
  quantization: string;
  isCustom?: boolean;
  status: 'imported' | 'loading' | 'active' | 'not_imported';
  addedAt?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'model' | 'system';
  text: string;
  timestamp: Date;
  tokensPerSec?: number;
  evalTime?: number; // ms
  isStreaming?: boolean;
  attachment?: {
    type: 'file' | 'photo';
    name: string;
    size?: string;
    url?: string;
  };
}

export interface CodeFile {
  id: string;
  fileName: string;
  language: string;
  path: string;
  description: string;
  code: string;
}

export interface ConsoleLog {
  id: string;
  timestamp: string;
  type: 'info' | 'warning' | 'error' | 'success';
  message: string;
}

export interface SimulatorSettings {
  theme: 'dark' | 'light' | 'system';
  analogIntensity: number;
  filmGrain: number;
  scanlineStrength: number;
  animationSpeed: number;
  accentColor: 'teal' | 'amber' | 'green' | 'purple' | 'gray';
  
  defaultModel: string;
  contextLength: number;
  temperature: number;
  topP: number;
  maxTokens: number;
  seed: number;
  systemPrompt: string;

  metalAcceleration: boolean;
  gpuLayers: number;
  cpuThreads: number;
  memoryUsage: string;
  autoUnload: boolean;

  localOnly: boolean;
  noInternet: boolean;

  hapticFeedback: boolean;
  typingAnimation: boolean;
  soundEffects: boolean;
  autoScroll: boolean;
  dynamicType: boolean;
  modelPrompts?: Record<string, { title: string; prompt: string }>;
  autoSummarizeHistory?: boolean;
  contextWindowTokens?: number;
  summaryInterval?: number;
  keepRecentMessages?: number;
  preserveSystemPrompt?: boolean;
  dynamicContext?: boolean;
}

