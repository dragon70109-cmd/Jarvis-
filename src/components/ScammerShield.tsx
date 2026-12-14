import { useEffect, useState, type FormEvent } from "react";
import {
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  ActivePhoneCall,
  CallAccessConfig,
  ContactItem,
  EmotionMode,
  ScamAnalysis,
  ScamCallLog,
} from "../types/jarvis";

interface ScammerShieldProps {
  logs: ScamCallLog[];
  onLogCall: (log: ScamCallLog) => void;
  onSpeakShutdown: (text: string, emotion: EmotionMode) => void;
  contacts: ContactItem[];
  onAddContact: (name: string, phone: string, label: string) => void;
  onDeleteContact: (id: string) => void;
  callAccess: CallAccessConfig;
  onUpdateCallAccess: (patch: Partial<CallAccessConfig>) => void;
  activeCall: ActivePhoneCall | null;
  onStartPhoneCall: (name: string, phone: string) => void;
  onEndPhoneCall: () => void;
  onToggleCallMute: () => void;
  onToggleCallSpeaker: () => void;
}

const CALL_SCENARIOS = [
  {
    id: "kyc-scam",
    label: "फ़र्ज़ी बैंक KYC / OTP स्कैम",
    callerNumber: "+91 98210-44819",
    callerName: "SBI अर्जेंट KYC डेस्क (असत्यापित)",
    transcript:
      "नमस्ते सर, आपका बैंक खाता 15 मिनट में बंद हो जाएगा क्योंकि KYC खत्म हो गई है। अभी आपके फ़ोन पर जो 6 अंकों का OTP आया है वह तुरंत बताइए।",
  },
  {
    id: "customs-scam",
    label: "फ़र्ज़ी कस्टम्स व डिजिटल अरेस्ट स्कैम",
    callerNumber: "+1 888-509-2214",
    callerName: "कस्टम्स साइबर सेल",
    transcript:
      "मैं ऑफिसर शर्मा बोल रहा हूँ। आपके नाम के पार्सल में गैर-कानूनी सामान मिला है। किसी को मत बताइए और वेरिफिकेशन के लिए तुरंत 50,000 रुपये ट्रांसफर कीजिए।",
  },
  {
    id: "tech-scam",
    label: "रिमोट एक्सेस टेक सपोर्ट स्कैम",
    callerNumber: "+44 20-7946-0821",
    callerName: "सिक्योरिटी अलर्ट डेस्क",
    transcript:
      "चेतावनी, हैकर्स ने आपका बैंकिंग पासवर्ड चुरा लिया है। अभी प्ले स्टोर से AnyDesk इंस्टॉल करें और 9 अंकों का कोड दें ताकि हम फ़ोन ठीक कर सकें।",
  },
  {
    id: "genuine-call",
    label: "असली डिलीवरी कॉल",
    callerNumber: "+91 98112-30411",
    callerName: "ब्लूडार्ट कूरियर",
    transcript:
      "नमस्ते सर, मैं मेन गेट पर आपका पार्सल लेकर खड़ा हूँ। क्या इसे सिक्योरिटी गार्ड के पास रख दूँ या फ़्लैट 402 पर ले आऊँ?",
  },
];

function sanitizeTelHref(phone: string): string {
  return `tel:${phone.replace(/[^+\d*#]/g, "")}`;
}

export function ScammerShield({
  logs,
  onLogCall,
  onSpeakShutdown,
  contacts,
  onAddContact,
  onDeleteContact,
  callAccess,
  onUpdateCallAccess,
  activeCall,
  onStartPhoneCall,
  onEndPhoneCall,
  onToggleCallMute,
  onToggleCallSpeaker,
}: ScammerShieldProps) {
  const [dialInput, setDialInput] = useState("");
  const [newContactName, setNewContactName] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");
  const [newContactLabel, setNewContactLabel] = useState("निजी");
  const [showAddContact, setShowAddContact] = useState(false);

  const [callerNumber, setCallerNumber] = useState(CALL_SCENARIOS[0].callerNumber);
  const [callerName, setCallerName] = useState(CALL_SCENARIOS[0].callerName);
  const [transcript, setTranscript] = useState(CALL_SCENARIOS[0].transcript);
  const [autoSpeakRebuttal, setAutoSpeakRebuttal] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeResult, setActiveResult] = useState<ScamAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!activeCall) {
      setElapsedSec(0);
      return;
    }
    const tick = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - activeCall.startedAt) / 1000)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [activeCall]);

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  const handleDialSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = dialInput.trim();
    if (!cleaned) return;
    const match = contacts.find(
      (c) =>
        c.name.toLowerCase() === cleaned.toLowerCase() ||
        c.phone.replace(/\s+/g, "") === cleaned.replace(/\s+/g, "")
    );
    if (match) {
      onStartPhoneCall(match.name, match.phone);
    } else {
      onStartPhoneCall("सीधा डायल", cleaned);
    }
    setDialInput("");
  };

  const handleAddContactSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim() || !newContactPhone.trim()) return;
    onAddContact(newContactName.trim(), newContactPhone.trim(), newContactLabel.trim() || "संपर्क");
    setNewContactName("");
    setNewContactPhone("");
    setNewContactLabel("निजी");
    setShowAddContact(false);
  };

  const runScreening = async (num: string, name: string, text: string) => {
    setIsAnalyzing(true);
    setError(null);
    setActiveResult(null);

    try {
      const res = await fetch("/api/jarvis/scam-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callerNumber: num,
          callerName: name,
          transcript: text,
        }),
      });
      const data = (await res.json()) as ScamAnalysis & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "कॉल जाँच विफल रही।");
      }

      setActiveResult(data);

      const newLog: ScamCallLog = {
        id: `call-${Date.now()}`,
        callerNumber: num,
        callerName: name,
        transcript: text,
        timestamp: new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }),
        analysis: data,
      };
      onLogCall(newLog);

      if (autoSpeakRebuttal && data.jarvisShutdownLine) {
        onSpeakShutdown(
          data.jarvisShutdownLine,
          data.verdict === "SCAM" ? "sarcastic" : "calm"
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "कॉल का विश्लेषण नहीं हो सका।");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!transcript.trim()) return;
    runScreening(callerNumber, callerName, transcript);
  };

  const blockedCount = logs.filter((l) => l.analysis.verdict === "SCAM").length;

  const verdictLabel = (v: ScamAnalysis["verdict"]) =>
    v === "SCAM" ? "स्कैम" : v === "SUSPICIOUS" ? "संदिग्ध" : "सुरक्षित";

  return (
    <div className="space-y-6">
      {/* Section 1: Phone Call Access, Live Dialer & Saved Contacts */}
      <section className="bg-[#0D121C] border border-slate-800/80 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-800/70">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-100">
              फ़ोन कॉल एक्सेस और वॉइस डायलर
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              सीधा आउटबाउंड कॉल, सेव्ड कॉन्टैक्ट वॉइस-डायल, फ़ोन डायलर हैंडऑफ़ और स्कैम सुरक्षा
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-400">
            कॉल एक्सेस: {callAccess.outboundDialing ? "चालू" : "बंद"} · {contacts.length} संपर्क
          </span>
        </div>

        {/* Call Access Permission Switches */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              {
                key: "outboundDialing",
                title: "आउटबाउंड वॉइस कॉलिंग",
                desc: "जार्विस को नाम या नंबर से कॉल लगाने की अनुमति",
              },
              {
                key: "incomingScreening",
                title: "इनकमिंग कॉल एक्सेस",
                desc: "अज्ञात कॉल की लाइव कॉलर आईडी और जाँच",
              },
              {
                key: "autoCutScammers",
                title: "स्कैमर ऑटो-कट",
                desc: "धोखाधड़ी वाले कॉल अपने-आप काटना",
              },
              {
                key: "handsFreeSpeaker",
                title: "हैंड्स-फ़्री स्पीकर",
                desc: "आउटगोइंग कॉल सीधे स्पीकरफ़ोन पर शुरू करना",
              },
            ] as const
          ).map((item) => {
            const active = callAccess[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onUpdateCallAccess({ [item.key]: !active })}
                className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? "bg-[#111C2D] border-cyan-500/50 text-slate-100"
                    : "bg-[#0B0F18] border-slate-800 text-slate-400 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{item.title}</span>
                  <span
                    className={`text-[11px] font-mono ${
                      active ? "text-emerald-400" : "text-slate-500"
                    }`}
                  >
                    {active ? "स्वीकृत" : "बंद"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{item.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Active Call Console */}
        {activeCall && (
          <div className="p-4 rounded-lg bg-[#111D30] border border-cyan-500/50 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-cyan-400">
                {activeCall.status === "dialing" ? "जार्विस से कॉल लग रहा है..." : "कॉल जुड़ा हुआ है"} ·{" "}
                <span className="tabular-nums">{formatDuration(elapsedSec)}</span>
              </div>
              <div className="font-display text-lg font-semibold text-slate-100 mt-0.5">
                {activeCall.name}
              </div>
              <div className="text-xs font-mono text-slate-400 tabular-nums">
                {activeCall.phone}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={sanitizeTelHref(activeCall.phone)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5" />
                फ़ोन डायलर खोलें
              </a>
              <button
                type="button"
                onClick={onToggleCallMute}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  activeCall.muted
                    ? "bg-amber-500/20 border-amber-500/60 text-amber-200"
                    : "bg-[#0D121C] border-slate-700 text-slate-200 hover:bg-slate-800"
                }`}
              >
                {activeCall.muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {activeCall.muted ? "म्यूट है" : "म्यूट"}
              </button>
              <button
                type="button"
                onClick={onToggleCallSpeaker}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  activeCall.speaker
                    ? "bg-cyan-500/20 border-cyan-500/60 text-cyan-200"
                    : "bg-[#0D121C] border-slate-700 text-slate-200 hover:bg-slate-800"
                }`}
              >
                {activeCall.speaker ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                स्पीकर
              </button>
              <button
                type="button"
                onClick={onEndPhoneCall}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                कॉल काटें
              </button>
            </div>
          </div>
        )}

        {/* Quick Dialer + Saved Contacts */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-xs font-semibold text-slate-200">नंबर या नाम से तुरंत कॉल करें</h2>
            <form onSubmit={handleDialSubmit} className="flex gap-2">
              <input
                type="text"
                value={dialInput}
                onChange={(e) => setDialInput(e.target.value)}
                placeholder="नंबर (+91 9876543210) या नाम लिखें..."
                className="flex-1 bg-[#07090E] border border-slate-700/80 focus:border-cyan-500 focus:outline-none rounded-lg px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 font-mono"
              />
              <button
                type="submit"
                disabled={!dialInput.trim() || !callAccess.outboundDialing}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                कॉल करें
              </button>
            </form>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              वॉइस टिप: सीधे बोलें &ldquo;हे जार्विस, मॉम को कॉल लगाओ&rdquo; या &ldquo;+91 9876543210 पर कॉल करो&rdquo;।
            </p>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-slate-200">वॉइस संपर्क सूची</h2>
              <button
                type="button"
                onClick={() => setShowAddContact((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {showAddContact ? "रद्द करें" : "नया संपर्क जोड़ें"}
              </button>
            </div>

            {showAddContact && (
              <form
                onSubmit={handleAddContactSubmit}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3 rounded-lg bg-[#07090E] border border-slate-800"
              >
                <input
                  type="text"
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                  placeholder="नाम (जैसे मॉम)"
                  className="bg-[#0D121C] border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-slate-100"
                />
                <input
                  type="text"
                  value={newContactPhone}
                  onChange={(e) => setNewContactPhone(e.target.value)}
                  placeholder="+91 98765-43210"
                  className="bg-[#0D121C] border border-slate-700 rounded-md px-2.5 py-1.5 text-xs font-mono text-slate-100"
                />
                <input
                  type="text"
                  value={newContactLabel}
                  onChange={(e) => setNewContactLabel(e.target.value)}
                  placeholder="संबंध"
                  className="bg-[#0D121C] border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-slate-100"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs rounded-md cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  सेव करें
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="px-3.5 py-2.5 rounded-lg bg-[#0B0F18] border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {contact.name}{" "}
                      <span className="font-normal text-slate-400">· {contact.label}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 tabular-nums truncate">
                      {contact.phone}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={!callAccess.outboundDialing}
                      onClick={() => onStartPhoneCall(contact.name, contact.phone)}
                      aria-label={`${contact.name} को कॉल करें`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-xs font-medium disabled:opacity-40 cursor-pointer"
                    >
                      <Phone className="w-3 h-3" />
                      कॉल
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteContact(contact.id)}
                      aria-label={`${contact.name} हटाएँ`}
                      className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Incoming Scammer Call Shield + Screened Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-[#0D121C] border border-slate-800/80 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-800/70">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-100">
                AI स्कैमर कॉल शील्ड
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                लाइव बातचीत जाँच · फ़र्ज़ी और स्कैम कॉल अपने-आप काटता है
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSpeakRebuttal}
                onChange={(e) => setAutoSpeakRebuttal(e.target.checked)}
                className="accent-cyan-400"
              />
              जवाब बोलकर सुनाएँ
            </label>
          </div>

          {/* Preset Scenarios */}
          <div>
            <p className="text-xs font-medium text-slate-300 mb-2.5">
              इनकमिंग कॉल टेस्ट चुनें
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CALL_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setCallerNumber(sc.callerNumber);
                    setCallerName(sc.callerName);
                    setTranscript(sc.transcript);
                    runScreening(sc.callerNumber, sc.callerName, sc.transcript);
                  }}
                  disabled={isAnalyzing}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#111827] hover:bg-[#172236] border border-slate-800 text-left transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {sc.label}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">
                      {sc.callerNumber}
                    </div>
                  </div>
                  <PhoneIncoming className="w-4 h-4 text-cyan-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {/* Custom Call Tester */}
          <form onSubmit={handleSubmit} className="space-y-3 pt-4 border-t border-slate-800/70">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">कॉलर नंबर</label>
                <input
                  type="text"
                  value={callerNumber}
                  onChange={(e) => setCallerNumber(e.target.value)}
                  className="w-full bg-[#07090E] border border-slate-700/80 rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">कॉलर का नाम</label>
                <input
                  type="text"
                  value={callerName}
                  onChange={(e) => setCallerName(e.target.value)}
                  className="w-full bg-[#07090E] border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                कॉलर की बातचीत (पहले 5 सेकंड)
              </label>
              <textarea
                rows={3}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                className="w-full bg-[#07090E] border border-slate-700/80 focus:border-cyan-500 focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={isAnalyzing || !transcript.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4" />
              {isAnalyzing ? "कॉल की जाँच हो रही है..." : "स्कैम जाँच करें"}
            </button>

            {error && <p className="text-xs text-rose-400">{error}</p>}
          </form>

          {/* Live Verdict Output */}
          {activeResult && (
            <div className="pt-5 border-t border-slate-800/70 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    {activeResult.verdict === "SCAM" ? (
                      <ShieldAlert className="w-5 h-5 text-rose-400" />
                    ) : (
                      <ShieldCheck className="w-5 h-5 text-emerald-400" />
                    )}
                    <span
                      className={`font-display text-base font-semibold ${
                        activeResult.verdict === "SCAM"
                          ? "text-rose-400"
                          : activeResult.verdict === "SUSPICIOUS"
                          ? "text-amber-400"
                          : "text-emerald-400"
                      }`}
                    >
                      {activeResult.verdict === "SCAM"
                        ? callAccess.autoCutScammers
                          ? "स्कैमर पकड़ा गया · कॉल अपने-आप काट दिया"
                          : "स्कैमर पकड़ा गया · चेतावनी"
                        : activeResult.verdict === "SUSPICIOUS"
                        ? "संदिग्ध कॉलर · लाइन होल्ड पर"
                        : "सुरक्षित कॉल · फ़ोन से जोड़ा गया"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{activeResult.scamType}</p>
                </div>

                <div className="text-right">
                  <div className="text-[11px] text-slate-400">धोखाधड़ी जोखिम</div>
                  <div
                    className={`font-mono text-2xl font-bold tabular-nums ${
                      activeResult.riskScore >= 70
                        ? "text-rose-400"
                        : activeResult.riskScore >= 40
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {activeResult.riskScore}
                    <span className="text-xs text-slate-400 font-normal ml-1">/ 100</span>
                  </div>
                </div>
              </div>

              {activeResult.redFlags.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-slate-300 mb-1.5">पहचाने गए संकेत</p>
                  <ul className="space-y-1 text-xs text-slate-400 list-disc list-inside">
                    {activeResult.redFlags.map((flag, i) => (
                      <li key={i}>{flag}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="p-4 rounded-lg bg-[#111827] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-cyan-400">
                    कॉलर को जार्विस का जवाब
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onSpeakShutdown(
                        activeResult.jarvisShutdownLine,
                        activeResult.verdict === "SCAM" ? "sarcastic" : "calm"
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-cyan-300 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    फिर से सुनें
                  </button>
                </div>
                <p className="text-sm text-slate-100 leading-relaxed">
                  &ldquo;{activeResult.jarvisShutdownLine}&rdquo;
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Screened Call Audit Trail */}
        <aside className="lg:col-span-5 bg-[#0D121C] border border-slate-800/80 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800/70">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                जाँची गई कॉल सूची
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {blockedCount} स्कैम कॉल अपने-आप कटे · कुल {logs.length} कॉल जाँचे गए
              </p>
            </div>
          </div>

          <div className="mt-4 flex-1 overflow-y-auto divide-y divide-slate-800/70 max-h-[600px]">
            {logs.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                अभी कोई कॉल नहीं जाँचा गया है। बाईं ओर से किसी भी इनकमिंग कॉल टेस्ट पर क्लिक करें।
              </div>
            ) : (
              logs.map((item) => (
                <div key={item.id} className="py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-100 truncate">
                      {item.callerName}
                    </span>
                    <span
                      className={`text-xs font-mono tabular-nums shrink-0 ${
                        item.analysis.verdict === "SCAM"
                          ? "text-rose-400"
                          : item.analysis.verdict === "SUSPICIOUS"
                          ? "text-amber-400"
                          : "text-emerald-400"
                      }`}
                    >
                      {verdictLabel(item.analysis.verdict)} · {item.analysis.riskScore}%
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-400 flex items-center gap-2">
                    <span>{item.callerNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{item.timestamp}</span>
                    {item.analysis.autoDisconnect && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-rose-400">
                          <PhoneOff className="w-3 h-3" />
                          ऑटो-कट
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 line-clamp-2">
                    जार्विस: &ldquo;{item.analysis.jarvisShutdownLine}&rdquo;
                  </p>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
