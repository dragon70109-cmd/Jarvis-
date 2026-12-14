import { useEffect, useState } from "react";
import { Lock, Mic, Unlock } from "lucide-react";

interface LockScreenOverlayProps {
  visible: boolean;
  wakeWordListening: boolean;
  onVoiceUnlock: () => void;
  onManualUnlock: () => void;
}

export function LockScreenOverlay({
  visible,
  wakeWordListening,
  onVoiceUnlock,
  onManualUnlock,
}: LockScreenOverlayProps) {
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" })
  );

  useEffect(() => {
    if (!visible) return;
    const id = setInterval(() => {
      setClock(new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }));
    }, 1000);
    return () => clearInterval(id);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="फ़ोन लॉक स्क्रीन"
      className="fixed inset-0 z-50 bg-[#05070C]/95 backdrop-blur-md flex flex-col items-center justify-between py-14 px-6"
    >
      <div className="flex flex-col items-center text-center">
        <Lock className="w-5 h-5 text-cyan-400 mb-3" />
        <div className="font-mono text-6xl sm:text-7xl font-semibold tracking-tight text-slate-100 tabular-nums">
          {clock}
        </div>
        <p className="mt-2 text-sm text-slate-400">
          {new Date().toLocaleDateString("hi-IN", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </p>
      </div>

      <div className="max-w-md w-full bg-[#0D121C] border border-slate-800 rounded-xl p-6 text-center space-y-4">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-cyan-500/15 border border-cyan-500/40 text-cyan-400 mx-auto">
          <Mic className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-100">
            फ़ोन लॉक है · लो-पावर वेक DSP चालू
          </h2>
          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
            {wakeWordListening
              ? 'स्क्रीन छुए बिना अनलॉक करने के लिए अभी ज़ोर से "हे जार्विस" बोलें।'
              : 'लो-पावर वेक स्टैंडबाय तैयार है। लॉक-स्क्रीन से अनलॉक टेस्ट करने के लिए नीचे बटन दबाएँ।'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={onVoiceUnlock}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
          >
            <Mic className="w-4 h-4" />
            &ldquo;हे जार्विस&rdquo; बोलकर अनलॉक करें
          </button>
          <button
            type="button"
            onClick={onManualUnlock}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#141B29] hover:bg-slate-800 text-slate-200 border border-slate-700 font-medium text-xs rounded-lg transition-colors cursor-pointer"
          >
            <Unlock className="w-4 h-4" />
            मैनुअल अनलॉक
          </button>
        </div>
      </div>

      <p className="text-xs font-mono text-slate-500 tabular-nums">
        DSP स्टैंडबाय खपत: 0.4 mW · बैटरी सेवर सुरक्षित · स्कैमर कॉल शील्ड चालू
      </p>
    </div>
  );
}
