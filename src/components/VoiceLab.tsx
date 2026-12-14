import { useEffect, useRef, useState } from "react";
import { Play, Sliders, Square, Volume2 } from "lucide-react";
import type { EmotionMode, VoiceAcousticMode, VoiceProfile } from "../types/jarvis";
import { playBase64WavWithFx } from "../utils/voiceFx";

interface VoiceLabProps {
  emotion: EmotionMode;
  onEmotionChange: (mode: EmotionMode) => void;
  voiceProfile: VoiceProfile;
  onUpdateVoiceProfile: (patch: Partial<VoiceProfile>) => void;
}

const AUDITION_LINES: Array<{
  title: string;
  emotion: EmotionMode;
  text: string;
}> = [
  {
    title: "वर्कशॉप व्यंग्य स्टाइल",
    emotion: "sarcastic",
    text: "वाह बॉस, आपने फिर से अपना फ़ोन लॉक करके चाबी अंदर छोड़ दी? <laugh> चिंता मत कीजिए, मैंने फ़ोन अनलॉक कर दिया, लाइट्स सेट कर दीं और कॉफ़ी भी तैयार है।",
  },
  {
    title: "गंभीर सुरक्षा चेतावनी",
    emotion: "serious",
    text: "रुकिए। यह इनकमिंग कॉल एक फ़र्ज़ी बैंक ओटीपी स्कैम नेटवर्क से आ रहा है। मैंने तुरंत कॉल काटकर नंबर ब्लॉक कर दिया है और सुरक्षा लॉक चालू है।",
  },
  {
    title: "उत्साहित लैब आविष्कार",
    emotion: "excited",
    text: "<breath> ज़रा रुकिए और यह देखिए—हमने स्टैंडबाय बैटरी खपत को बानवे प्रतिशत कम कर दिया है! अब वेक-वर्ड दिन-रात चलेगा और बैटरी पर ज़रा भी असर नहीं पड़ेगा।",
  },
  {
    title: "शांत और स्मार्ट रिपोर्ट",
    emotion: "calm",
    text: "नमस्ते बॉस, सभी स्मार्ट डिवाइस सही काम कर रहे हैं, मौसम साफ़ है, और आज के आपके सभी ज़रूरी कार्य समय पर सेट हैं। बताइए, पहले क्या करना है?",
  },
];

const VOICES: Array<{ id: VoiceProfile["voiceName"]; label: string; note: string }> = [
  { id: "Puck", label: "Puck", note: "प्राकृतिक, चुस्त इंसानी आवाज़ (सुझावित)" },
  { id: "Orus", label: "Orus", note: "आत्मविश्वासी और सधी आवाज़" },
  { id: "Charon", label: "Charon", note: "गहरी और प्रभावशाली आवाज़" },
  { id: "Fenrir", label: "Fenrir", note: "दमदार भारी आवाज़" },
  { id: "Zephyr", label: "Zephyr", note: "साफ़ और संतुलित आवाज़" },
];

const ACOUSTIC_MODES: Array<{ id: VoiceAcousticMode; label: string; desc: string }> = [
  { id: "human", label: "प्राकृतिक इंसानी", desc: "असली टोनी स्टार्क जैसी सहज बातचीत" },
  { id: "robotic", label: "रोबोटिक AI", desc: "फ्यूचरिस्टिक मेटैलिक जार्विस फ़िल्टर" },
  { id: "comms", label: "सूट कॉम्स", desc: "आयरन मैन हेलमेट रेडियो साउंड" },
];

const EMOTION_LABELS: Record<EmotionMode, string> = {
  sarcastic: "व्यंग्य",
  serious: "गंभीर",
  excited: "उत्साहित",
  calm: "शांत",
};

export function VoiceLab({
  emotion,
  onEmotionChange,
  voiceProfile,
  onUpdateVoiceProfile,
}: VoiceLabProps) {
  const [script, setScript] = useState(AUDITION_LINES[0].text);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [appliedStyle, setAppliedStyle] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stopFxRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopFxRef.current?.();
    };
  }, []);

  const playCurrentBuffer = async (base64: string, mode: VoiceAcousticMode) => {
    stopFxRef.current?.();
    setIsPlaying(true);
    try {
      stopFxRef.current = await playBase64WavWithFx(base64, mode, () => {
        setIsPlaying(false);
      });
    } catch {
      setIsPlaying(false);
    }
  };

  const handleSynthesize = async (
    overrideText?: string,
    overrideEmotion?: EmotionMode,
    overrideAcoustic?: VoiceAcousticMode
  ) => {
    const targetText = (overrideText ?? script).trim();
    const targetEmotion = overrideEmotion ?? emotion;
    const targetAcoustic = overrideAcoustic ?? voiceProfile.acousticMode;
    if (!targetText) return;

    setIsSynthesizing(true);
    setError(null);

    try {
      const res = await fetch("/api/jarvis/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: targetText,
          emotion: targetEmotion,
          acousticMode: targetAcoustic,
          wit: voiceProfile.wit,
          gravitas: voiceProfile.gravitas,
          pace: voiceProfile.pace,
          voiceName: voiceProfile.voiceName,
        }),
      });

      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        styleApplied?: string;
        error?: string;
      };

      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || "आवाज़ बनाने में त्रुटि आई।");
      }

      setAudioBase64(data.audioBase64);
      setAppliedStyle(data.styleApplied ?? null);
      await playCurrentBuffer(data.audioBase64, targetAcoustic);
    } catch (err) {
      setError(err instanceof Error ? err.message : "आवाज़ बनाने में समस्या हुई।");
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleStop = () => {
    stopFxRef.current?.();
    stopFxRef.current = null;
    setIsPlaying(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Prosody & Persona Controls */}
      <aside className="lg:col-span-5 bg-[#0D121C] border border-slate-800/80 rounded-xl p-6 space-y-6">
        <div className="pb-4 border-b border-slate-800/70">
          <h2 className="font-display text-lg font-semibold text-slate-100 inline-flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-400" />
            हिंदी वॉइस सिंथेसिस इंजन
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            केवल हिंदी · टोनी स्टार्क स्टाइल भावनात्मक आवाज़ नियंत्रण
          </p>
        </div>

        {/* Voice Texture / Acoustic Mode */}
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-2">
            आवाज़ का अंदाज़ और साउंड फ़िल्टर
          </label>
          <div className="space-y-1.5">
            {ACOUSTIC_MODES.map((m) => {
              const selected = voiceProfile.acousticMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onUpdateVoiceProfile({ acousticMode: m.id });
                    if (audioBase64) {
                      playCurrentBuffer(audioBase64, m.id);
                    }
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-lg border flex items-center justify-between text-left transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#132033] border-cyan-500/60 text-slate-100"
                      : "bg-[#0B0F18] border-slate-800 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <span className="text-xs font-semibold">{m.label}</span>
                  <span className="text-[11px] text-slate-400">{m.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Emotion Mode */}
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-2">
            सक्रिय इमोशन मोड
          </label>
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#07090E] rounded-lg border border-slate-800">
            {(["sarcastic", "serious", "excited", "calm"] as EmotionMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onEmotionChange(m)}
                className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  emotion === m
                    ? "bg-[#152033] text-cyan-200 border border-cyan-500/40"
                    : "text-slate-400 hover:text-slate-200 border border-transparent"
                }`}
              >
                {EMOTION_LABELS[m]}
              </button>
            ))}
          </div>
        </div>

        {/* Base Voice Timbre */}
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-2">
            मुख्य आवाज़ चुनें
          </label>
          <div className="space-y-1.5">
            {VOICES.map((v) => {
              const selected = voiceProfile.voiceName === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onUpdateVoiceProfile({ voiceName: v.id })}
                  className={`w-full px-3.5 py-2.5 rounded-lg border flex items-center justify-between text-left transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#132033] border-cyan-500/60 text-slate-100"
                      : "bg-[#0B0F18] border-slate-800 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <span className="text-xs font-semibold">{v.label}</span>
                  <span className="text-[11px] text-slate-400">{v.note}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Prosody Vector Sliders */}
        <div className="space-y-4 pt-4 border-t border-slate-800/70">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300">व्यंग्य और हाज़िरजवाबी</span>
              <span className="font-mono tabular-nums text-slate-100">{voiceProfile.wit}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={voiceProfile.wit}
              onChange={(e) => onUpdateVoiceProfile({ wit: Number(e.target.value) })}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300">आवाज़ की गंभीरता</span>
              <span className="font-mono tabular-nums text-slate-100">
                {voiceProfile.gravitas}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={voiceProfile.gravitas}
              onChange={(e) => onUpdateVoiceProfile({ gravitas: Number(e.target.value) })}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300">बोलने की गति</span>
              <span className="font-mono tabular-nums text-slate-100">{voiceProfile.pace}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={voiceProfile.pace}
              onChange={(e) => onUpdateVoiceProfile({ pace: Number(e.target.value) })}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>
        </div>
      </aside>

      {/* Live Audition Stage */}
      <section className="lg:col-span-7 bg-[#0D121C] border border-slate-800/80 rounded-xl p-6 space-y-6">
        <div className="pb-4 border-b border-slate-800/70">
          <h1 className="font-display text-lg font-semibold text-slate-100">
            लाइव हिंदी वॉइस टेस्ट स्टूडियो
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            &lt;laugh&gt; और &lt;breath&gt; जैसे भाव सपोर्ट करता है · सभी बदलाव पूरे जार्विस पर लागू होते हैं
          </p>
        </div>

        {/* Audition Script Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {AUDITION_LINES.map((line) => (
            <button
              key={line.title}
              type="button"
              onClick={() => {
                setScript(line.text);
                onEmotionChange(line.emotion);
                handleSynthesize(line.text, line.emotion);
              }}
              disabled={isSynthesizing}
              className="p-3.5 rounded-lg bg-[#111827] hover:bg-[#172236] border border-slate-800 text-left transition-colors cursor-pointer disabled:opacity-50"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100">{line.title}</span>
                <span className="text-[11px] font-mono text-cyan-400">
                  {EMOTION_LABELS[line.emotion]}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-400 line-clamp-2">{line.text}</p>
            </button>
          ))}
        </div>

        {/* Custom Script Editor */}
        <div className="space-y-3 pt-4 border-t border-slate-800/70">
          <label className="block text-xs font-medium text-slate-300">
            हिंदी स्क्रिप्ट लिखें और आवाज़ सुनें
          </label>
          <textarea
            rows={4}
            value={script}
            onChange={(e) => setScript(e.target.value)}
            className="w-full bg-[#07090E] border border-slate-700/80 focus:border-cyan-500 focus:outline-none rounded-lg px-4 py-3 text-sm text-slate-100 leading-relaxed"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleSynthesize()}
              disabled={isSynthesizing || !script.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-xs rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              {isSynthesizing ? "आवाज़ बन रही है..." : "आवाज़ सुनाएँ"}
            </button>

            {isPlaying && (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#141B29] hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                रोकें
              </button>
            )}
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}
        </div>

        {/* Processed Playback Deck */}
        <div className="pt-4 border-t border-slate-800/70 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
              <Play className="w-3.5 h-3.5 text-cyan-400" />
              24 kHz ऑडियो आउटपुट डेक
            </span>
            <span className="font-mono">
              {voiceProfile.voiceName} · {EMOTION_LABELS[emotion]}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-[#07090E] border border-slate-800/90">
            <span className="text-xs text-slate-300">
              {audioBase64
                ? isPlaying
                  ? "हिंदी आवाज़ चल रही है..."
                  : "ऑडियो तैयार है — आप किसी भी साउंड फ़िल्टर में दोबारा सुन सकते हैं।"
                : 'आवाज़ सुनने के लिए ऊपर कोई स्क्रिप्ट चुनें या "आवाज़ सुनाएँ" दबाएँ।'}
            </span>
            {audioBase64 && (
              <button
                type="button"
                onClick={() =>
                  isPlaying
                    ? handleStop()
                    : playCurrentBuffer(audioBase64, voiceProfile.acousticMode)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/50 text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {isPlaying ? "रोकें" : "फिर सुनें"}
              </button>
            )}
          </div>

          {appliedStyle && (
            <div className="p-3.5 rounded-lg bg-[#07090E] border border-slate-800/90">
              <div className="text-[11px] font-mono text-slate-400 mb-1">
                लागू वॉइस स्टाइल निर्देश
              </div>
              <p className="text-xs font-mono text-cyan-300 leading-relaxed">{appliedStyle}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
