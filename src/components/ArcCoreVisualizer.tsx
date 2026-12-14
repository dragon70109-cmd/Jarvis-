import { useEffect, useRef, type MutableRefObject } from "react";
import type { EmotionMode } from "../types/jarvis";
import type { LiveCallStatus } from "../hooks/useJarvisLive";

interface ArcCoreVisualizerProps {
  callStatus: LiveCallStatus;
  wakeWordActive: boolean;
  isModelSpeaking: boolean;
  isThinking: boolean;
  emotion: EmotionMode;
  inputLevelRef: MutableRefObject<number>;
  outputLevelRef: MutableRefObject<number>;
  onCenterClick: () => void;
}

const EMOTION_HEX: Record<EmotionMode, { primary: string; secondary: string }> = {
  sarcastic: { primary: "#06B6D4", secondary: "#38BDF8" },
  serious: { primary: "#F59E0B", secondary: "#FBBF24" },
  excited: { primary: "#22D3EE", secondary: "#10B981" },
  calm: { primary: "#3B82F6", secondary: "#60A5FA" },
};

export function ArcCoreVisualizer({
  callStatus,
  wakeWordActive,
  isModelSpeaking,
  isThinking,
  emotion,
  inputLevelRef,
  outputLevelRef,
  onCenterClick,
}: ArcCoreVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let angle = 0;
    let smoothLevel = 0.08;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = 264;
      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const palette = EMOTION_HEX[emotion];

      const liveAmp =
        callStatus === "active"
          ? Math.max(inputLevelRef.current, outputLevelRef.current)
          : isThinking
          ? 0.42
          : wakeWordActive
          ? 0.14
          : 0.05;

      smoothLevel += (liveAmp - smoothLevel) * 0.16;
      const speed = prefersReducedMotion
        ? 0.002
        : callStatus === "active"
        ? 0.018 + smoothLevel * 0.03
        : isThinking
        ? 0.025
        : wakeWordActive
        ? 0.007
        : 0.003;
      angle += speed;

      // Subtle outer precision coordinate circle
      ctx.beginPath();
      ctx.arc(cx, cy, 118, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Calibrated degree ticks
      for (let i = 0; i < 72; i++) {
        const theta = (i / 72) * Math.PI * 2 + angle * 0.25;
        const major = i % 6 === 0;
        const r1 = major ? 108 : 112;
        const r2 = 117;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(theta) * r1, cy + Math.sin(theta) * r1);
        ctx.lineTo(cx + Math.cos(theta) * r2, cy + Math.sin(theta) * r2);
        ctx.strokeStyle = major
          ? `${palette.primary}88`
          : "rgba(148, 163, 184, 0.22)";
        ctx.lineWidth = major ? 1.5 : 1;
        ctx.stroke();
      }

      // Rotating segmented technical arc ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      for (let s = 0; s < 4; s++) {
        const start = s * (Math.PI / 2) + 0.16;
        const end = start + Math.PI / 2 - 0.38;
        ctx.beginPath();
        ctx.arc(0, 0, 94, start, end);
        ctx.strokeStyle =
          callStatus === "active" || isThinking ? palette.primary : `${palette.primary}66`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.restore();

      // Counter-rotating inner aperture arcs
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-angle * 1.4);
      for (let s = 0; s < 6; s++) {
        const start = s * (Math.PI / 3) + 0.12;
        const end = start + 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, 74, start, end);
        ctx.strokeStyle = `${palette.secondary}80`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();

      // Radial acoustic spectrum bars
      const barCount = 48;
      for (let i = 0; i < barCount; i++) {
        const theta = (i / barCount) * Math.PI * 2 - angle * 0.4;
        const wave =
          Math.sin(i * 0.65 + angle * 6) * 0.5 +
          Math.cos(i * 1.3 - angle * 4) * 0.5;
        const dynamicHeight =
          4 +
          (callStatus === "active" || isThinking ? 22 : wakeWordActive ? 8 : 3) *
            smoothLevel *
            (0.65 + 0.35 * Math.abs(wave));

        const innerR = 54;
        const outerR = innerR + dynamicHeight;

        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(theta) * innerR, cy + Math.sin(theta) * innerR);
        ctx.lineTo(cx + Math.cos(theta) * outerR, cy + Math.sin(theta) * outerR);
        ctx.strokeStyle = isModelSpeaking
          ? palette.secondary
          : callStatus === "active"
          ? palette.primary
          : `${palette.primary}99`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Inner reactor core disk
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
      grad.addColorStop(0, `${palette.primary}55`);
      grad.addColorStop(0.6, `${palette.primary}1A`);
      grad.addColorStop(1, "rgba(7, 9, 14, 0.92)");
      ctx.beginPath();
      ctx.arc(cx, cy, 46, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = `${palette.primary}AA`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Core crosshair ticks
      ctx.strokeStyle = `${palette.secondary}88`;
      ctx.lineWidth = 1;
      const ch = 10;
      ctx.beginPath();
      ctx.moveTo(cx - ch, cy);
      ctx.lineTo(cx + ch, cy);
      ctx.moveTo(cx, cy - ch);
      ctx.lineTo(cx, cy + ch);
      ctx.stroke();

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [callStatus, emotion, inputLevelRef, isModelSpeaking, isThinking, outputLevelRef, wakeWordActive]);

  const stateLabel =
    callStatus === "active"
      ? isModelSpeaking
        ? "जार्विस बोल रहा है"
        : "लाइव कॉल चालू है"
      : callStatus === "connecting"
      ? "वॉइस लिंक जुड़ रहा है"
      : isThinking
      ? "जवाब तैयार हो रहा है"
      : wakeWordActive
      ? '"हे जार्विस" सुन रहा है'
      : "स्टैंडबाय";

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={onCenterClick}
        aria-label={callStatus === "active" ? "लाइव वॉइस कॉल बंद करें" : "जार्विस से लाइव वॉइस कॉल शुरू करें"}
        className="group relative flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 transition-transform duration-150 active:scale-[0.98] cursor-pointer"
      >
        <canvas
          ref={canvasRef}
          className="h-[264px] w-[264px] block"
          style={{ width: 264, height: 264 }}
        />
        <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-sm font-semibold tracking-wide text-slate-100">
            {callStatus === "active" ? "बंद" : "बोलें"}
          </span>
        </span>
      </button>

      <div className="mt-3 text-center">
        <p className="text-sm font-medium text-slate-200">{stateLabel}</p>
        <p className="mt-0.5 text-xs text-slate-400">
          {callStatus === "active"
            ? "लगातार बातचीत चालू · आप बीच में भी सहजता से बोल सकते हैं"
            : 'कोर दबाएँ या "हे जार्विस" बोलकर लगातार बात शुरू करें'}
        </p>
      </div>
    </div>
  );
}
