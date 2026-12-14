import { useCallback, useEffect, useRef, useState } from "react";
import type { EmotionMode, ExecutedAction, VoiceAcousticMode } from "../types/jarvis";
import { createAcousticChain, type AcousticChain } from "../utils/voiceFx";

function floatTo16BitPCMBase64(float32Array: Float32Array): string {
  const buffer = new ArrayBuffer(float32Array.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PCMToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const numSamples = Math.floor(bytes.byteLength / 2);
  const float32 = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export type LiveCallStatus = "idle" | "connecting" | "active" | "error";

interface UseJarvisLiveOptions {
  emotion: EmotionMode;
  acousticMode: VoiceAcousticMode;
  voiceName: string;
  onUserTranscript: (text: string) => void;
  onModelTranscript: (text: string) => void;
  onToolAction: (action: ExecutedAction) => void;
  onTurnComplete: () => void;
}

export function useJarvisLive({
  emotion,
  acousticMode,
  voiceName,
  onUserTranscript,
  onModelTranscript,
  onToolAction,
  onTurnComplete,
}: UseJarvisLiveOptions) {
  const [status, setStatus] = useState<LiveCallStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const acousticChainRef = useRef<AcousticChain | null>(null);
  const acousticModeRef = useRef<VoiceAcousticMode>(acousticMode);
  acousticModeRef.current = acousticMode;
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const inputLevelRef = useRef<number>(0);
  const outputLevelRef = useRef<number>(0);

  // Keep latest callbacks in refs so audio/WS handlers never use stale closures
  const callbacksRef = useRef({
    onUserTranscript,
    onModelTranscript,
    onToolAction,
    onTurnComplete,
  });
  callbacksRef.current = {
    onUserTranscript,
    onModelTranscript,
    onToolAction,
    onTurnComplete,
  };

  const rebuildAcousticChain = useCallback((mode: VoiceAcousticMode) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    acousticChainRef.current?.dispose();
    acousticChainRef.current = createAcousticChain(ctx, mode);
  }, []);

  const stopPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    }
    outputLevelRef.current = 0;
    setIsModelSpeaking(false);
  }, []);

  const scheduleOutputAudio = useCallback((base64Pcm: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;

    const float32 = base64PCMToFloat32(base64Pcm);
    if (float32.length === 0) return;

    // Compute RMS for live visualizer
    let sumSq = 0;
    for (let i = 0; i < float32.length; i += 4) {
      sumSq += float32[i] * float32[i];
    }
    const rms = Math.sqrt(sumSq / (float32.length / 4));
    outputLevelRef.current = Math.min(1, rms * 3.8);

    const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
    audioBuffer.copyToChannel(float32 as Float32Array<ArrayBuffer>, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    const dest = acousticChainRef.current?.input ?? ctx.destination;
    source.connect(dest);

    const now = ctx.currentTime;
    // Use a 60ms jitter cushion ONLY on stream start/underrun; keep subsequent chunks strictly contiguous
    const startAt = nextStartTimeRef.current > now + 0.004 ? nextStartTimeRef.current : now + 0.06;
    source.start(startAt);
    nextStartTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.add(source);
    setIsModelSpeaking(true);

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        outputLevelRef.current = 0;
        setIsModelSpeaking(false);
      }
    };
  }, []);

  const cleanup = useCallback(() => {
    stopPlaybackQueue();

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (acousticChainRef.current) {
      acousticChainRef.current.dispose();
      acousticChainRef.current = null;
    }

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }

    inputLevelRef.current = 0;
    outputLevelRef.current = 0;
  }, [stopPlaybackQueue]);

  const endCall = useCallback(() => {
    cleanup();
    setStatus("idle");
    setError(null);
  }, [cleanup]);

  const startCall = useCallback(
    async (initialGreetingPrompt?: string) => {
      if (status === "connecting" || status === "active") return;
      setError(null);
      setStatus("connecting");

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            sampleRate: 16000,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        streamRef.current = stream;

        const inputCtx = new AudioContext({ sampleRate: 16000 });
        const outputCtx = new AudioContext({ sampleRate: 24000 });
        await inputCtx.resume();
        await outputCtx.resume();
        inputCtxRef.current = inputCtx;
        outputCtxRef.current = outputCtx;
        acousticChainRef.current = createAcousticChain(outputCtx, acousticModeRef.current);
        nextStartTimeRef.current = outputCtx.currentTime;

        const wsProto = window.location.protocol === "https:" ? "wss" : "ws";
        const wsUrl = `${wsProto}://${window.location.host}/ws/jarvis-live?emotion=${encodeURIComponent(
          emotion
        )}&acousticMode=${encodeURIComponent(acousticModeRef.current)}&voice=${encodeURIComponent(
          voiceName
        )}`;
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;

          processor.onaudioprocess = (e) => {
            if (wsRef.current?.readyState !== WebSocket.OPEN) return;
            const channel = e.inputBuffer.getChannelData(0);

            // Compute mic RMS for visual reactivity
            let sumSq = 0;
            for (let i = 0; i < channel.length; i += 8) {
              sumSq += channel[i] * channel[i];
            }
            const rms = Math.sqrt(sumSq / (channel.length / 8));
            inputLevelRef.current = Math.min(1, rms * 5.2);

            const base64Audio = floatTo16BitPCMBase64(channel);
            wsRef.current.send(JSON.stringify({ type: "audio", audio: base64Audio }));
          };

          source.connect(processor);
          processor.connect(inputCtx.destination);
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data as string) as {
              type: string;
              data?: string;
              text?: string;
              action?: ExecutedAction;
              message?: string;
            };

            switch (msg.type) {
              case "ready":
                setStatus("active");
                if (initialGreetingPrompt && ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({ type: "text", text: initialGreetingPrompt }));
                }
                break;
              case "audio":
                if (msg.data) scheduleOutputAudio(msg.data);
                break;
              case "interrupted":
                stopPlaybackQueue();
                break;
              case "inputTranscript":
                if (msg.text) callbacksRef.current.onUserTranscript(msg.text);
                break;
              case "outputTranscript":
                if (msg.text) callbacksRef.current.onModelTranscript(msg.text);
                break;
              case "toolAction":
                if (msg.action) callbacksRef.current.onToolAction(msg.action);
                break;
              case "turnComplete":
                callbacksRef.current.onTurnComplete();
                break;
              case "error":
                setError(msg.message ?? "Live voice connection encountered an error.");
                setStatus("error");
                cleanup();
                break;
              case "closed":
                cleanup();
                setStatus("idle");
                break;
            }
          } catch {
            // ignore non-JSON frames
          }
        };

        ws.onerror = () => {
          setError("Unable to establish live audio stream with Jarvis server.");
          setStatus("error");
          cleanup();
        };

        ws.onclose = () => {
          if (wsRef.current === ws) {
            cleanup();
            setStatus((prev) => (prev === "error" ? "error" : "idle"));
          }
        };
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Microphone access was denied or unavailable.";
        setError(msg);
        setStatus("error");
        cleanup();
      }
    },
    [cleanup, emotion, scheduleOutputAudio, status, stopPlaybackQueue, voiceName]
  );

  const updateEmotionInCall = useCallback((nextEmotion: EmotionMode) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "emotion", emotion: nextEmotion }));
    }
  }, []);

  const updateAcousticModeInCall = useCallback(
    (nextMode: VoiceAcousticMode) => {
      acousticModeRef.current = nextMode;
      rebuildAcousticChain(nextMode);
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "acousticMode", acousticMode: nextMode }));
      }
    },
    [rebuildAcousticChain]
  );

  const sendTextInCall = useCallback((text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN && text.trim()) {
      wsRef.current.send(JSON.stringify({ type: "text", text: text.trim() }));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    status,
    error,
    isModelSpeaking,
    inputLevelRef,
    outputLevelRef,
    startCall,
    endCall,
    updateEmotionInCall,
    updateAcousticModeInCall,
    sendTextInCall,
  };
}
