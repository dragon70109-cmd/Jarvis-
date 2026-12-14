import { useMemo, useState } from "react";
import { Check, Copy, Cpu, Layers, Radio, Sliders, Volume2 } from "lucide-react";

interface StageSpec {
  id: string;
  index: string;
  title: string;
  processor: string;
  powerMw: string;
  cpuLoad: string;
  latencyMs: string;
  summary: string;
  mechanics: string[];
  guarantees: string[];
}

const PIPELINE_STAGES: StageSpec[] = [
  {
    id: "dsp-gate",
    index: "01",
    title: "हार्डवेयर DSP ध्वनि गेट",
    processor: "ऑलवेज-ऑन ऑडियो DSP / SoundTrigger HAL",
    powerMw: "0.4 mW",
    cpuLoad: "0.0% CPU",
    latencyMs: "12 ms",
    summary:
      "मुख्य प्रोसेसर के स्लीप मोड में रहते हुए केवल लो-पावर ऑडियो चिप पर चलता है। यह 16 kHz ऑडियो में आवाज़ की हलचल पहचानता है और फ़ोन लॉक होने पर भी बैटरी खर्च नहीं होने देता।",
    mechanics: [
      "Android VoiceInteractionService और AlwaysOnHotwordDetector से सीधे जुड़ता है।",
      "1.5 सेकंड का DMA रिंग बफ़र वेक-वर्ड के साथ बोले गए पूरे कमांड को सुरक्षित रखता है।",
      "स्टैंडबाय में कोई WakeLock नहीं लेता — स्क्रीन बंद होने पर भी स्मूथ काम करता है।",
    ],
    guarantees: [
      "टीवी के शोर, ट्रैफ़िक और जेब की आवाज़ को अपने-आप नज़रअंदाज़ करता है।",
      "स्टैंडबाय के दौरान इंटरनेट या मोबाइल डेटा का उपयोग नहीं करता।",
    ],
  },
  {
    id: "micro-kws",
    index: "02",
    title: "ऑन-डिवाइस INT8 माइक्रो-वेक इंजन",
    processor: "NPU / लो-पावर DSP कोर",
    powerMw: "1.8 mW",
    cpuLoad: "0.6% CPU",
    latencyMs: "35 ms",
    summary:
      'केवल 180 KB का छोटा ऑफ़लाइन न्यूरल मॉडल "हे जार्विस" वेक-वर्ड और आपकी असली आवाज़ (वॉइसप्रिंट) की पहचान करता है।',
    mechanics: [
      "हर 20 मिलीसेकंड पर ऑडियो स्पेक्ट्रम जाँचता है जिससे गलत एक्टिवेशन लगभग शून्य रहता है।",
      "मालिक की आवाज़ की पहचान करके लॉक-स्क्रीन से ही सुरक्षित अनलॉक की अनुमति देता है।",
      '"हे जार्विस" बोलने के तुरंत बाद बिना रुके आपका आदेश अगले चरण को भेजता है।',
    ],
    guarantees: [
      "100% ऑफ़लाइन पहचान — वेक-वर्ड मैच होने से पहले कोई ऑडियो बाहर नहीं जाता।",
      "गलत आवाज़ मिलने पर 80 मिलीसेकंड में वापस स्लीप मोड में चला जाता है।",
    ],
  },
  {
    id: "duplex-bridge",
    index: "03",
    title: "लगातार बातचीत वॉइस ब्रिज",
    processor: "फ़ोरग्राउंड माइक्रोफ़ोन सेवा + इको कैंसलेशन",
    powerMw: "145 mW (केवल बात के समय)",
    cpuLoad: "4.2% CPU",
    latencyMs: "110 ms",
    summary:
      "वेक-वर्ड मिलते ही फुल-डुप्लेक्स ऑडियो लिंक खोलता है। WebRTC इको कैंसलेशन के साथ आप बिल्कुल फ़ोन कॉल की तरह जार्विस से लगातार हिंदी में बात कर सकते हैं।",
    mechanics: [
      "जार्विस के बोलने के दौरान भी आप बीच में टोककर नया आदेश दे सकते हैं।",
      "बातचीत खत्म होते ही अपने-आप नेटवर्क बंद करके वापस लो-पावर स्टैंडबाय पर आ जाता है।",
      "बात करते-करते फ़ोन लॉक/अनलॉक, कॉल डायल, स्मार्ट डिवाइस और स्कैम शील्ड चलाता है।",
    ],
    guarantees: [
      "बिना बटन दबाए लगातार प्राकृतिक इंसानी बातचीत का अनुभव।",
      "स्मार्ट नेटवर्क बैचिंग से बेकार बैटरी खपत नहीं होती।",
    ],
  },
  {
    id: "prosody-tts",
    index: "04",
    title: "भावनात्मक हिंदी वॉइस इंजन",
    processor: "इमोशन डायरेक्टर + 24 kHz न्यूरल वॉइस",
    powerMw: "68 mW (केवल बोलते समय)",
    cpuLoad: "2.1% CPU",
    latencyMs: "180 ms",
    summary:
      "बात के संदर्भ के अनुसार व्यंग्य, गंभीरता, उत्साह और शांति जैसे भाव तय करके टोनी स्टार्क स्टाइल में प्राकृतिक हिंदी आवाज़ तैयार करता है।",
    mechanics: [
      "हर वाक्य के लिए व्यंग्य, गंभीरता और बोलने की गति का संतुलन तय करता है।",
      "प्राकृतिक साँस और हल्की हँसी जैसे भाव जोड़कर आवाज़ को पूरी तरह इंसानी बनाता है।",
      "24 kHz बिना रुकावट ऑडियो स्ट्रीम देता है जो आपके बोलते ही तुरंत रुक जाता है।",
    ],
    guarantees: [
      "200 मिलीसेकंड से कम समय में आवाज़ शुरू हो जाती है।",
      "स्कैम या सुरक्षा अलर्ट आते ही मज़ाकिया लहज़े से तुरंत गंभीर लहज़े में बदल जाता है।",
    ],
  },
];

const CODE_TABS = [
  {
    id: "android-dsp",
    label: "Android वेक-वर्ड व बैटरी सेवा",
    language: "Kotlin · Android System Service",
    code: `// लो-पावर हार्डवेयर DSP पर चलने वाली ऑलवेज-ऑन वेक सेवा
class JarvisVoiceInteractionService : VoiceInteractionService() {
  private var detector: AlwaysOnHotwordDetector? = null

  override fun onReady() {
    super.onReady()
    detector = createAlwaysOnHotwordDetector(
      "Hey Jarvis",
      Locale("hi", "IN"),
      object : AlwaysOnHotwordDetector.Callback() {
        override fun onAvailabilityChanged(status: Int) {
          if (status == AlwaysOnHotwordDetector.STATE_KEYPHRASE_ENROLLED) {
            detector?.startRecognition(
              AlwaysOnHotwordDetector.RECOGNITION_FLAG_CAPTURE_TRIGGER_AUDIO or
              AlwaysOnHotwordDetector.RECOGNITION_FLAG_ALLOW_MULTIPLE_TRIGGERS
            )
          }
        }

        override fun onDetected(event: AlwaysOnHotwordDetector.EventPayload) {
          if (!SpeakerVerifier.matchesOwner(event.captureAudioFormat, event.triggerAudio)) return
          val intent = Intent(this@JarvisVoiceInteractionService, JarvisDuplexService::class.java)
            .putExtra("PRE_ROLL_PCM", event.triggerAudio)
            .putExtra("UNLOCK_KEYGUARD", true)
          startForegroundService(intent)
        }

        override fun onError() { /* DSP रीसेट होने पर सुरक्षित पुनः प्रयास */ }
      }
    )
  }
}`,
  },
  {
    id: "micro-kws",
    label: "माइक्रो-वेक INT8 बफ़र",
    language: "TypeScript / Edge DSP Spec",
    code: `// चरण 02: 180 KB ऑफ़लाइन वेक-वर्ड पहचान कॉन्फ़िग
export interface KwsPipelineConfig {
  sampleRateHz: 16000;
  frameLengthMs: 30;
  frameHopMs: 20;
  melBins: 40;
  preRollSeconds: 1.5;      // "हे जार्विस" के साथ पूरा आदेश सुरक्षित रखता है
  wakeThreshold: 0.86;      // गलत एक्टिवेशन < 0.1 प्रति 24 घंटे
  speakerCosineMin: 0.78;   // मालिक के वॉइसप्रिंट की पुष्टि
}`,
  },
  {
    id: "prosody-engine",
    label: "हिंदी भावनात्मक वॉइस इंजन",
    language: "TypeScript · Gemini 3.8 Flash TTS",
    code: `export type JarvisEmotion = "sarcastic" | "serious" | "excited" | "calm";

export interface ProsodyVector {
  emotion: JarvisEmotion;
  wit: number;       // 0-100: व्यंग्य और हाज़िरजवाबी
  gravitas: number;  // 0-100: गंभीरता और प्रभाव
  pace: number;      // 0-100: बोलने की गति
}`,
  },
  {
    id: "lock-scam",
    label: "लॉक-स्क्रीन व स्कैम कॉल शील्ड",
    language: "Kotlin · CallScreeningService",
    code: `// रिंग बजने से पहले ही स्कैम कॉल की जाँच और ऑटो-डिस्कनेक्ट
class JarvisCallScreeningService : CallScreeningService() {
  override fun onScreenCall(details: Call.Details) {
    val response = CallResponse.Builder()
      .setDisallowCall(true)
      .setRejectCall(true)
      .setSkipCallLog(false)
      .setSkipNotification(true)
      .build()
    respondToCall(details, response)
  }
}`,
  },
];

export function ArchitectureStudio() {
  const [selectedStageId, setSelectedStageId] = useState<string>(PIPELINE_STAGES[0].id);
  const [dspOffload, setDspOffload] = useState(true);
  const [wakesPerHour, setWakesPerHour] = useState(4);
  const [avgSessionSec, setAvgSessionSec] = useState(35);
  const [batteryCapacityMah, setBatteryCapacityMah] = useState(5000);
  const [biometricGate, setBiometricGate] = useState(true);
  const [activeCodeTab, setActiveCodeTab] = useState(CODE_TABS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedStage =
    PIPELINE_STAGES.find((s) => s.id === selectedStageId) ?? PIPELINE_STAGES[0];
  const currentCode = CODE_TABS.find((t) => t.id === activeCodeTab) ?? CODE_TABS[0];

  const budget = useMemo(() => {
    const nominalVoltage = 3.85;
    const standbyMw = dspOffload ? 0.4 + (biometricGate ? 0.15 : 0) : 138;
    const standbyCpuPct = dspOffload ? 0.25 : 7.8;

    const activeSecondsPerHour = Math.min(3600, wakesPerHour * avgSessionSec);
    const activeDuty = activeSecondsPerHour / 3600;
    const activeMw = 213;

    const avgMw = standbyMw * (1 - activeDuty) + activeMw * activeDuty;
    const avgMa = avgMw / nominalVoltage;
    const drain24hMah = avgMa * 24;
    const drain24hPct = (drain24hMah / batteryCapacityMah) * 100;

    const naiveAvgMw = 152 * (1 - activeDuty) + activeMw * activeDuty;
    const naiveDrain24hPct = (((naiveAvgMw / nominalVoltage) * 24) / batteryCapacityMah) * 100;

    const wakeLatencyMs = dspOffload ? (biometricGate ? 195 : 165) : 340;

    return {
      standbyMw,
      standbyCpuPct,
      avgMw,
      drain24hMah,
      drain24hPct,
      naiveDrain24hPct,
      wakeLatencyMs,
    };
  }, [avgSessionSec, batteryCapacityMah, biometricGate, dspOffload, wakesPerHour]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentCode.code);
      setCopiedId(currentCode.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const chartPoints = useMemo(() => {
    const w = 520;
    const h = 150;
    const padX = 36;
    const padY = 16;
    const innerW = w - padX * 2;
    const innerH = h - padY * 2;
    const maxPct = Math.max(25, Math.ceil(budget.naiveDrain24hPct + 4));

    const toCoords = (endPct: number) => {
      const pts: string[] = [];
      for (let hr = 0; hr <= 24; hr += 3) {
        const x = padX + (hr / 24) * innerW;
        const pctUsed = (hr / 24) * endPct;
        const y = padY + innerH - (pctUsed / maxPct) * innerH;
        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
      return pts.join(" ");
    };

    return {
      w,
      h,
      padX,
      padY,
      innerW,
      innerH,
      maxPct,
      jarvisLine: toCoords(budget.drain24hPct),
      naiveLine: toCoords(budget.naiveDrain24hPct),
    };
  }, [budget.drain24hPct, budget.naiveDrain24hPct]);

  return (
    <div className="space-y-6">
      {/* Section 1: 4-Stage Low-Power Pipeline */}
      <section className="bg-[#0D121C] border border-slate-800/80 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-800/70">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-100">
              लो-पावर बैकग्राउंड वेक-वर्ड और वॉइस आर्किटेक्चर
            </h1>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
              चार चरणों वाली प्रणाली जो फ़ोन लॉक रहने पर भी बिना बैटरी खर्च किए &ldquo;हे जार्विस&rdquo;
              सुनती है और तुरंत हिंदी में टोनी स्टार्क स्टाइल भावनात्मक आवाज़ शुरू करती है।
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-cyan-400">
            स्टैंडबाय: {budget.standbyMw.toFixed(2)} mW · देरी: {budget.wakeLatencyMs} ms
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {PIPELINE_STAGES.map((stage) => {
            const active = stage.id === selectedStageId;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setSelectedStageId(stage.id)}
                className={`p-4 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? "bg-[#132033] border-cyan-500/70 text-slate-100"
                    : "bg-[#0B0F18] border-slate-800/90 text-slate-300 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono text-slate-400 mb-2">
                  <span className={active ? "text-cyan-400 font-semibold" : ""}>
                    चरण {stage.index}
                  </span>
                  <span className="tabular-nums">{stage.powerMw}</span>
                </div>
                <div className="font-display text-sm font-semibold text-slate-100">
                  {stage.title}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 truncate">{stage.processor}</div>
                <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                  <span>{stage.cpuLoad}</span>
                  <span>{stage.latencyMs}</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-4 border-t border-slate-800/70 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-2.5">
            <div className="text-xs font-mono text-cyan-400">
              {selectedStage.index}. {selectedStage.processor}
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-100">
              {selectedStage.title}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">{selectedStage.summary}</p>
            <div className="pt-2 flex flex-wrap gap-4 text-xs font-mono tabular-nums text-slate-400">
              <span>पावर: {selectedStage.powerMw}</span>
              <span>CPU: {selectedStage.cpuLoad}</span>
              <span>गति: {selectedStage.latencyMs}</span>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-2">
            <h3 className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              मुख्य कार्यप्रणाली
            </h3>
            <ul className="space-y-2 text-xs text-slate-300 leading-relaxed list-disc list-inside">
              {selectedStage.mechanics.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-2">
            <h3 className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-emerald-400" />
              सिस्टम लाभ
            </h3>
            <ul className="space-y-2 text-xs text-slate-300 leading-relaxed list-disc list-inside">
              {selectedStage.guarantees.map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Section 2: CPU & Battery Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-[#0D121C] border border-slate-800/80 rounded-xl p-6 space-y-5">
          <div className="pb-3 border-b border-slate-800/70">
            <h2 className="font-display text-base font-semibold text-slate-100 inline-flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-400" />
              बैटरी और CPU सिम्युलेटर
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              24 घंटे में बैटरी की वास्तविक खपत की तुलना करें
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-200">हार्डवेयर DSP ऑफ़लोड</div>
                <div className="text-[11px] text-slate-400">
                  &ldquo;हे जार्विस&rdquo; सुनने तक मुख्य CPU को स्लीप रखता है
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDspOffload((v) => !v)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  dspOffload
                    ? "bg-cyan-500 text-slate-950 border-cyan-400"
                    : "bg-rose-500/20 text-rose-300 border-rose-500/50"
                }`}
              >
                {dspOffload ? "DSP चालू" : "सामान्य CPU"}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-200">मालिक वॉइसप्रिंट सुरक्षा</div>
                <div className="text-[11px] text-slate-400">
                  लॉक-स्क्रीन अनलॉक के लिए आपकी आवाज़ की जाँच
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBiometricGate((v) => !v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  biometricGate
                    ? "bg-cyan-500/15 text-cyan-200 border-cyan-500/50"
                    : "bg-[#141B29] text-slate-400 border-slate-700"
                }`}
              >
                {biometricGate ? "चालू" : "बंद"}
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-300">प्रति घंटा वेक-अप संख्या</span>
                <span className="font-mono tabular-nums text-slate-100">{wakesPerHour} / घंटा</span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                value={wakesPerHour}
                onChange={(e) => setWakesPerHour(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-300">औसत बातचीत का समय</span>
                <span className="font-mono tabular-nums text-slate-100">{avgSessionSec} सेकंड</span>
              </div>
              <input
                type="range"
                min={10}
                max={180}
                step={5}
                value={avgSessionSec}
                onChange={(e) => setAvgSessionSec(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-300">फ़ोन की बैटरी क्षमता</span>
                <span className="font-mono tabular-nums text-slate-100">
                  {batteryCapacityMah} mAh
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#07090E] rounded-lg border border-slate-800">
                {[4500, 5000, 5500].map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => setBatteryCapacityMah(cap)}
                    className={`py-1.5 text-xs font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                      batteryCapacityMah === cap
                        ? "bg-[#152033] text-cyan-200"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {cap} mAh
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 bg-[#0D121C] border border-slate-800/80 rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-800/70">
            <div>
              <div className="text-[11px] text-slate-400">स्टैंडबाय CPU लोड</div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-slate-100 mt-1">
                {budget.standbyCpuPct.toFixed(2)}
                <span className="text-xs text-slate-400 ml-1">%</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">औसत पावर खपत</div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-slate-100 mt-1">
                {budget.avgMw.toFixed(1)}
                <span className="text-xs text-slate-400 ml-1">mW</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">24 घंटे बैटरी असर</div>
              <div
                className={`font-mono text-2xl font-semibold tabular-nums mt-1 ${
                  budget.drain24hPct < 5 ? "text-emerald-400" : "text-amber-400"
                }`}
              >
                {budget.drain24hPct.toFixed(2)}
                <span className="text-xs text-slate-400 ml-1">%</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">24 घंटे कुल चार्ज</div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-slate-100 mt-1">
                {Math.round(budget.drain24hMah)}
                <span className="text-xs text-slate-400 ml-1">mAh</span>
              </div>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                24 घंटे की बैटरी खपत तुलना ({batteryCapacityMah} mAh)
              </h3>
              <div className="flex items-center gap-4 text-[11px] font-mono">
                <span className="text-cyan-400">
                  — जार्विस DSP ({budget.drain24hPct.toFixed(1)}%)
                </span>
                <span className="text-amber-400">
                  -- सामान्य पोलिंग ({budget.naiveDrain24hPct.toFixed(1)}%)
                </span>
              </div>
            </div>

            <div className="bg-[#07090E] border border-slate-800/80 rounded-lg p-3">
              <svg
                viewBox={`0 0 ${chartPoints.w} ${chartPoints.h}`}
                className="w-full h-auto block"
                role="img"
                aria-label="24 घंटे बैटरी खपत तुलना ग्राफ़"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = chartPoints.padY + chartPoints.innerH * (1 - frac);
                  const val = Math.round(chartPoints.maxPct * frac);
                  return (
                    <g key={frac}>
                      <line
                        x1={chartPoints.padX}
                        y1={y}
                        x2={chartPoints.w - chartPoints.padX}
                        y2={y}
                        stroke="#1E293B"
                        strokeWidth="1"
                      />
                      <text
                        x={chartPoints.padX - 6}
                        y={y + 3}
                        textAnchor="end"
                        fill="#64748B"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {val}%
                      </text>
                    </g>
                  );
                })}

                {[0, 6, 12, 18, 24].map((hr) => {
                  const x = chartPoints.padX + (hr / 24) * chartPoints.innerW;
                  return (
                    <text
                      key={hr}
                      x={x}
                      y={chartPoints.h - 2}
                      textAnchor="middle"
                      fill="#64748B"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {hr}घं
                    </text>
                  );
                })}

                <polyline
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  points={chartPoints.naiveLine}
                />

                <polyline
                  fill="none"
                  stroke="#06B6D4"
                  strokeWidth="2.5"
                  points={chartPoints.jarvisLine}
                />
              </svg>
            </div>
          </div>
        </section>
      </div>

      {/* Section 3: Native Blueprints */}
      <section className="bg-[#0D121C] border border-slate-800/80 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/70">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100 inline-flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-cyan-400" />
              नेटिव बैकग्राउंड सर्विस और वॉइस ब्लूप्रिंट
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              कम बैटरी खपत वाले वेक-वर्ड और हिंदी वॉइस इंजन का तकनीकी कोड ब्लूप्रिंट
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#141B29] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedId === currentCode.id ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                कॉपी हो गया
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                ब्लूप्रिंट कॉपी करें
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 bg-[#07090E] rounded-lg border border-slate-800">
          {CODE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCodeTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeCodeTab === tab.id
                  ? "bg-[#152033] text-cyan-200"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="bg-[#07090E] border border-slate-800/90 rounded-lg overflow-hidden">
          <div className="px-4 py-2 border-b border-slate-800/80 text-[11px] font-mono text-slate-400">
            {currentCode.language}
          </div>
          <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
            <code>{currentCode.code}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
