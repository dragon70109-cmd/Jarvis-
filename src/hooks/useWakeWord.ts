import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface UseWakeWordOptions {
  enabled: boolean;
  paused: boolean;
  onWakeDetected: (utterance: string) => void;
}

const WAKE_PATTERNS = [
  /हे\s*जार्विस/i,
  /ओके\s*जार्विस/i,
  /हैलो\s*जार्विस/i,
  /जार्विस/i,
  /\bhey\s*jarvis\b/i,
  /\bokay\s*jarvis\b/i,
  /\bok\s*jarvis\b/i,
  /\bwake\s*up\s*jarvis\b/i,
  /\bhello\s*jarvis\b/i,
  /\bjarvis\b/i,
];

export function useWakeWord({ enabled, paused, onWakeDetected }: UseWakeWordOptions) {
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [lastHeard, setLastHeard] = useState("");
  const [wakeError, setWakeError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const cooldownRef = useRef<number>(0);
  const onWakeRef = useRef(onWakeDetected);
  onWakeRef.current = onWakeDetected;

  const stopListener = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    setListening(false);
  }, []);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setSupported(false);
      return;
    }

    if (!enabled || paused) {
      stopListener();
      return;
    }

    let cancelled = false;
    setWakeError(null);

    const startInstance = () => {
      if (cancelled) return;
      try {
        const rec = new SpeechRecCtor();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = "hi-IN";

        rec.onresult = (event: SpeechRecognitionEventLike) => {
          let transcript = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            transcript += event.results[i][0]?.transcript ?? "";
          }
          const cleaned = transcript.trim();
          if (!cleaned) return;
          setLastHeard(cleaned.slice(-64));

          const now = Date.now();
          if (now - cooldownRef.current < 2600) return;

          if (WAKE_PATTERNS.some((pattern) => pattern.test(cleaned))) {
            cooldownRef.current = now;
            onWakeRef.current(cleaned);
          }
        };

        rec.onerror = (ev) => {
          if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
            setWakeError('"हे जार्विस" स्टैंडबाय के लिए माइक्रोफ़ोन की अनुमति आवश्यक है।');
            setListening(false);
            cancelled = true;
          }
        };

        rec.onend = () => {
          if (!cancelled && enabled && !paused) {
            setTimeout(() => {
              if (!cancelled) startInstance();
            }, 450);
          } else {
            setListening(false);
          }
        };

        recognitionRef.current = rec;
        rec.start();
        setListening(true);
      } catch {
        setListening(false);
      }
    };

    startInstance();

    return () => {
      cancelled = true;
      stopListener();
    };
  }, [enabled, paused, stopListener]);

  return {
    supported,
    listening,
    lastHeard,
    wakeError,
  };
}
