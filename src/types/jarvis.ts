export type EmotionMode = "sarcastic" | "serious" | "excited" | "calm";

export type ActiveTab = "command" | "devices" | "shield" | "architecture" | "voicelab";

export interface PhoneState {
  locked: boolean;
  wifi: boolean;
  bluetooth: boolean;
  flashlight: boolean;
  dnd: boolean;
  airplaneMode: boolean;
  batterySaver: boolean;
  brightness: number;
  volume: number;
  batteryPercent: number;
}

export interface SmartDevice {
  id: string;
  name: string;
  room: string;
  category: "lighting" | "climate" | "security" | "appliance" | "audio";
  power: boolean;
  level?: number;
  unit?: string;
  min?: number;
  max?: number;
}

export interface DailyTask {
  id: string;
  title: string;
  time: string;
  priority: "high" | "normal" | "low";
  completed: boolean;
  createdAt: string;
}

export interface ExecutedAction {
  tool: string;
  args: Record<string, unknown>;
  summary: string;
}

export interface WebSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: string;
  emotion?: EmotionMode;
  actions?: ExecutedAction[];
  sources?: WebSource[];
  viaVoice?: boolean;
}

export interface ScamAnalysis {
  riskScore: number;
  verdict: "SCAM" | "SUSPICIOUS" | "SAFE";
  scamType: string;
  redFlags: string[];
  autoDisconnect: boolean;
  jarvisShutdownLine: string;
}

export interface ScamCallLog {
  id: string;
  callerNumber: string;
  callerName: string;
  transcript: string;
  timestamp: string;
  analysis: ScamAnalysis;
}

export type VoiceAcousticMode = "human" | "robotic" | "comms";

export interface VoiceProfile {
  voiceName: "Fenrir" | "Charon" | "Puck" | "Orus" | "Zephyr";
  acousticMode: VoiceAcousticMode;
  wit: number;
  gravitas: number;
  pace: number;
}

export interface PermissionItem {
  id: string;
  name: string;
  category: "hardware" | "comms" | "system" | "connectivity";
  scope: string;
  allowed: boolean;
}

export interface ContactItem {
  id: string;
  name: string;
  phone: string;
  label: string;
}

export interface CallAccessConfig {
  outboundDialing: boolean;
  incomingScreening: boolean;
  autoCutScammers: boolean;
  handsFreeSpeaker: boolean;
}

export interface ActivePhoneCall {
  name: string;
  phone: string;
  startedAt: number;
  muted: boolean;
  speaker: boolean;
  status: "dialing" | "connected";
}
