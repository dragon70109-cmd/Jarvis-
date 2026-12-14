import { useEffect, useRef, useState, type FormEvent, type MutableRefObject } from "react";
import {
  ArrowUp,
  ExternalLink,
  Lock,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Unlock,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { ChatMessage, EmotionMode, PhoneState, VoiceAcousticMode } from "../types/jarvis";
import type { LiveCallStatus } from "../hooks/useJarvisLive";
import { ArcCoreVisualizer } from "./ArcCoreVisualizer";

interface CommandConsoleProps {
  messages: ChatMessage[];
  emotion: EmotionMode;
  onEmotionChange: (mode: EmotionMode) => void;
  acousticMode: VoiceAcousticMode;
  onAcousticModeChange: (mode: VoiceAcousticMode) => void;
  callStatus: LiveCallStatus;
  callError: string | null;
  isModelSpeaking: boolean;
  isThinking: boolean;
  autoSpeakText: boolean;
  onToggleAutoSpeak: () => void;
  wakeWordEnabled: boolean;
  wakeWordListening: boolean;
  wakeWordSupported: boolean;
  wakeWordError: string | null;
  lastHeardWake: string;
  onToggleWakeWord: () => void;
  onSimulateWakeWord: () => void;
  onStartCall: () => void;
  onEndCall: () => void;
  onSendMessage: (text: string) => void;
  onSpeakMessage: (text: string, emotion: EmotionMode) => void;
  speakingMessageId: string | null;
  phoneState: PhoneState;
  onToggleLock: () => void;
  inputLevelRef: MutableRefObject<number>;
  outputLevelRef: MutableRefObject<number>;
  liveDraftUser: string;
  liveDraftModel: string;
}

const EMOTIONS: Array<{ id: EmotionMode; label: string; tone: string }> = [
  { id: "sarcastic", label: "व्यंग्य", tone: "तेज़ मज़ाकिया अंदाज़" },
  { id: "serious", label: "गंभीर", tone: "सटीक और सतर्क लहज़ा" },
  { id: "excited", label: "उत्साहित", tone: "जोश और नई ऊर्जा" },
  { id: "calm", label: "शांत", tone: "संतुलित और सहज" },
];

const EMOTION_LABELS: Record<EmotionMode, string> = {
  sarcastic: "व्यंग्य",
  serious: "गंभीर",
  excited: "उत्साहित",
  calm: "शांत",
};

const QUICK_PROMPTS = [
  "हे जार्विस, मेरा फ़ोन अनलॉक करो और वर्कशॉप की लाइट 85% कर दो",
  "आज की सबसे बड़ी टेक और स्पेस न्यूज़ टोनी स्टार्क स्टाइल में बताओ",
  "मॉम को स्पीकर पर फ़ोन कॉल लगाओ",
  "शाम 6 बजे के लिए ज़रूरी कार्य जोड़ो: सिस्टम बैटरी चेक करना",
];

export function CommandConsole({
  messages,
  emotion,
  onEmotionChange,
  acousticMode,
  onAcousticModeChange,
  callStatus,
  callError,
  isModelSpeaking,
  isThinking,
  autoSpeakText,
  onToggleAutoSpeak,
  wakeWordEnabled,
  wakeWordListening,
  wakeWordSupported,
  wakeWordError,
  lastHeardWake,
  onToggleWakeWord,
  onSimulateWakeWord,
  onStartCall,
  onEndCall,
  onSendMessage,
  onSpeakMessage,
  speakingMessageId,
  phoneState,
  onToggleLock,
  inputLevelRef,
  outputLevelRef,
  liveDraftUser,
  liveDraftModel,
}: CommandConsoleProps) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, liveDraftUser, liveDraftModel, isThinking]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setInput("");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left Control Column */}
      <aside className="lg:col-span-4 bg-[#0D121C] border border-slate-800/80 rounded-xl p-6 flex flex-col justify-between gap-6">
        <div>
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800/70">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                वॉइस कोर
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                केवल हिंदी · लाइव वेब जानकारी
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleLock}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#141B29] hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {phoneState.locked ? (
                <Unlock className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-cyan-400" />
              )}
              {phoneState.locked ? "फ़ोन अनलॉक करें" : "फ़ोन लॉक करें"}
            </button>
          </div>

          <div className="py-6 flex justify-center">
            <ArcCoreVisualizer
              callStatus={callStatus}
              wakeWordActive={wakeWordListening}
              isModelSpeaking={isModelSpeaking}
              isThinking={isThinking}
              emotion={emotion}
              inputLevelRef={inputLevelRef}
              outputLevelRef={outputLevelRef}
              onCenterClick={callStatus === "active" ? onEndCall : onStartCall}
            />
          </div>

          {/* Primary Call & Wake Controls */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={callStatus === "active" ? onEndCall : onStartCall}
              disabled={callStatus === "connecting"}
              className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                callStatus === "active"
                  ? "bg-rose-600 hover:bg-rose-500 text-white"
                  : "bg-cyan-500 hover:bg-cyan-400 text-slate-950"
              } disabled:opacity-60`}
            >
              {callStatus === "active" ? (
                <>
                  <PhoneOff className="w-4 h-4" />
                  कॉल बंद करें
                </>
              ) : (
                <>
                  <PhoneCall className="w-4 h-4" />
                  {callStatus === "connecting" ? "जुड़ रहा है..." : "लाइव कॉल करें"}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleWakeWord}
              disabled={!wakeWordSupported}
              className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                wakeWordEnabled
                  ? "bg-cyan-500/15 border-cyan-500/60 text-cyan-200 hover:bg-cyan-500/20"
                  : "bg-[#141B29] border-slate-700/80 text-slate-300 hover:bg-slate-800"
              } disabled:opacity-50`}
            >
              {wakeWordEnabled ? (
                <Mic className="w-4 h-4 text-cyan-400" />
              ) : (
                <MicOff className="w-4 h-4 text-slate-400" />
              )}
              {wakeWordEnabled ? "हे जार्विस चालू" : "हे जार्विस बंद"}
            </button>
          </div>

          {callError && (
            <p className="mt-3 text-xs text-rose-400 leading-relaxed">{callError}</p>
          )}
          {wakeWordError && (
            <p className="mt-2 text-xs text-amber-400 leading-relaxed">{wakeWordError}</p>
          )}

          {/* Wake-Word Standby Monitor */}
          <div className="mt-5 pt-4 border-t border-slate-800/70">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">वेक-वर्ड ट्रिगर</span>
              <button
                type="button"
                onClick={onSimulateWakeWord}
                className="text-cyan-400 hover:text-cyan-300 font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                &ldquo;हे जार्विस&rdquo; टेस्ट करें
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-400 font-mono truncate">
              {wakeWordListening
                ? lastHeardWake
                  ? `सुना गया: "${lastHeardWake}"`
                  : 'स्टैंडबाय चालू · "हे जार्विस" बोलें'
                : wakeWordSupported
                ? 'स्टैंडबाय बंद · हैंड्स-फ़्री वेक के लिए चालू करें'
                : "इस ब्राउज़र में वॉइस स्टैंडबाय उपलब्ध नहीं · ऊपर बटन दबाएँ"}
            </p>
          </div>

          {/* Voice Texture Selector */}
          <div className="mt-5 pt-4 border-t border-slate-800/70">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-300">आवाज़ का अंदाज़</span>
              <span className="text-xs text-cyan-400">
                {acousticMode === "human"
                  ? "प्राकृतिक इंसानी"
                  : acousticMode === "robotic"
                  ? "रोबोटिक AI"
                  : "सूट कॉम्स"}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#07090E] rounded-lg border border-slate-800/80">
              {(
                [
                  { id: "human", label: "इंसानी" },
                  { id: "robotic", label: "रोबोटिक AI" },
                  { id: "comms", label: "सूट कॉम्स" },
                ] as const
              ).map((opt) => {
                const active = acousticMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onAcousticModeChange(opt.id)}
                    className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? "bg-[#152033] text-cyan-200 border border-cyan-500/40"
                        : "text-slate-400 hover:text-slate-200 border border-transparent"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Emotion Modulation Selector */}
          <div className="mt-5 pt-4 border-t border-slate-800/70">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-medium text-slate-300">भावनात्मक मूड</span>
              <span className="text-xs text-slate-400">{EMOTION_LABELS[emotion]}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#07090E] rounded-lg border border-slate-800/80">
              {EMOTIONS.map((item) => {
                const active = emotion === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onEmotionChange(item.id)}
                    className={`px-3 py-2 text-xs font-medium rounded-md transition-colors text-left cursor-pointer ${
                      active
                        ? "bg-[#152033] text-cyan-200 border border-cyan-500/40"
                        : "text-slate-400 hover:text-slate-200 border border-transparent"
                    }`}
                  >
                    <div className="whitespace-nowrap">{item.label}</div>
                    <div className="text-[11px] text-slate-400 font-normal truncate">
                      {item.tone}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Auto-Speak TTS Toggle */}
        <div className="pt-4 border-t border-slate-800/70 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-200">जवाब अपने-आप बोलें</p>
            <p className="text-xs text-slate-400">
              हर उत्तर हिंदी में टोनी स्टार्क आवाज़ में सुनें
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleAutoSpeak}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoSpeakText
                ? "bg-cyan-500/15 border-cyan-500/50 text-cyan-200"
                : "bg-[#141B29] border-slate-700/80 text-slate-400 hover:text-slate-200"
            }`}
          >
            {autoSpeakText ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {autoSpeakText ? "आवाज़ चालू" : "म्यूट"}
          </button>
        </div>
      </aside>

      {/* Main Command & Conversation Stream */}
      <section className="lg:col-span-8 bg-[#0D121C] border border-slate-800/80 rounded-xl flex flex-col min-h-[620px] max-h-[760px]">
        <div className="px-6 py-4 border-b border-slate-800/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-semibold text-slate-100">
              जार्विस कमांड सेंटर
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              लाइव वेब जानकारी · फ़ोन, कॉल और स्मार्ट डिवाइस नियंत्रण · केवल हिंदी
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-400">
            फ़ोन: {phoneState.locked ? "लॉक" : "अनलॉक"} · बैटरी {phoneState.batteryPercent}% · वाई-फ़ाई{" "}
            {phoneState.wifi ? "चालू" : "बंद"}
          </div>
        </div>

        {/* Message List */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
            >
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-1.5">
                <span className="font-medium text-slate-300">
                  {msg.role === "user" ? "आप" : "जार्विस"}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{msg.timestamp}</span>
                {msg.emotion && msg.role === "model" && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-cyan-400">{EMOTION_LABELS[msg.emotion]}</span>
                  </>
                )}
                {msg.viaVoice && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>वॉइस</span>
                  </>
                )}
              </div>

              <div
                className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-[#152236] text-slate-100 border border-cyan-500/30"
                    : "bg-[#111827] text-slate-200 border border-slate-800/90"
                }`}
              >
                {msg.text}

                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-800/80 space-y-1">
                    {msg.actions.map((act, idx) => (
                      <div
                        key={`${msg.id}-act-${idx}`}
                        className="text-xs font-mono text-emerald-400"
                      >
                        पूर्ण · {act.summary}
                      </div>
                    ))}
                  </div>
                )}

                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-800/80">
                    <p className="text-[11px] font-medium text-slate-400 mb-1.5">
                      सत्यापित वेब स्रोत
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {msg.sources.map((src, idx) => (
                        <a
                          key={`${msg.id}-src-${idx}`}
                          href={src.uri}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 underline-offset-2 hover:underline max-w-[240px] truncate"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{src.title || src.uri}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {msg.role === "model" && (
                  <div className="mt-2.5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onSpeakMessage(msg.text, msg.emotion ?? emotion)}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {speakingMessageId === msg.id ? "आवाज़ बन रही है..." : "आवाज़ में सुनें"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Live Voice Streaming Drafts */}
          {liveDraftUser && (
            <div className="flex flex-col items-end">
              <span className="text-xs text-slate-400 mb-1">आप · लाइव बोल रहे हैं</span>
              <div className="max-w-[85%] rounded-xl px-4 py-2.5 text-sm bg-[#152236]/70 border border-cyan-500/30 text-slate-200">
                {liveDraftUser}
              </div>
            </div>
          )}

          {liveDraftModel && (
            <div className="flex flex-col items-start">
              <span className="text-xs text-cyan-400 mb-1">जार्विस · लाइव बोल रहा है</span>
              <div className="max-w-[85%] rounded-xl px-4 py-2.5 text-sm bg-[#111827] border border-cyan-500/30 text-slate-100">
                {liveDraftModel}
              </div>
            </div>
          )}

          {isThinking && (
            <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
              <span>जार्विस लाइव जानकारी खोजकर जवाब तैयार कर रहा है...</span>
            </div>
          )}
        </div>

        {/* Quick Command Suggestions + Text Input */}
        <div className="px-6 py-4 border-t border-slate-800/70 space-y-3">
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onSendMessage(prompt)}
                className="px-2.5 py-1.5 text-xs text-slate-300 bg-[#111827] hover:bg-[#172133] border border-slate-800 rounded-lg transition-colors text-left truncate max-w-full cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                callStatus === "active"
                  ? "कॉल के बीच कोई कमांड लिखें या सीधे हिंदी में बोलते रहें..."
                  : "जार्विस से कुछ भी पूछें या फ़ोन/डिवाइस/कॉल का आदेश दें..."
              }
              className="flex-1 bg-[#07090E] border border-slate-700/80 focus:border-cyan-500 focus:outline-none rounded-lg px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || isThinking}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>भेजें</span>
              <ArrowUp className="w-4 h-4" />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
