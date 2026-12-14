import { useCallback, useEffect, useRef, useState } from "react";
import { Phone, PhoneCall, PhoneOff } from "lucide-react";
import type {
  ActivePhoneCall,
  ActiveTab,
  CallAccessConfig,
  ChatMessage,
  ContactItem,
  DailyTask,
  EmotionMode,
  ExecutedAction,
  PermissionItem,
  PhoneState,
  ScamCallLog,
  SmartDevice,
  VoiceAcousticMode,
  VoiceProfile,
  WebSource,
} from "./types/jarvis";
import { useJarvisLive } from "./hooks/useJarvisLive";
import { useWakeWord } from "./hooks/useWakeWord";
import { playBase64WavWithFx } from "./utils/voiceFx";
import { CommandConsole } from "./components/CommandConsole";
import { DeviceControlHub } from "./components/DeviceControlHub";
import { ScammerShield } from "./components/ScammerShield";
import { ArchitectureStudio } from "./components/ArchitectureStudio";
import { VoiceLab } from "./components/VoiceLab";
import { LockScreenOverlay } from "./components/LockScreenOverlay";

const INITIAL_PHONE: PhoneState = {
  locked: false,
  wifi: true,
  bluetooth: true,
  flashlight: false,
  dnd: false,
  airplaneMode: false,
  batterySaver: false,
  brightness: 78,
  volume: 72,
  batteryPercent: 86,
};

const INITIAL_DEVICES: SmartDevice[] = [
  {
    id: "workshop-lights",
    name: "वर्कशॉप स्मार्ट लाइट्स",
    room: "मेन लैब",
    category: "lighting",
    power: true,
    level: 65,
    unit: "%",
    min: 0,
    max: 100,
  },
  {
    id: "climate-ac",
    name: "स्मार्ट एयर कंडीशनर",
    room: "लिविंग रूम",
    category: "climate",
    power: true,
    level: 22,
    unit: "°C",
    min: 16,
    max: 30,
  },
  {
    id: "perimeter-lock",
    name: "मुख्य द्वार बायोमेट्रिक लॉक",
    room: "एंट्री गेट",
    category: "security",
    power: true,
  },
  {
    id: "espresso-rig",
    name: "स्मार्ट कॉफ़ी मशीन",
    room: "रसोई",
    category: "appliance",
    power: false,
  },
  {
    id: "audio-deck",
    name: "स्पेशल ऑडियो सिस्टम",
    room: "मेन लैब",
    category: "audio",
    power: false,
    level: 45,
    unit: "%",
    min: 0,
    max: 100,
  },
  {
    id: "security-cams",
    name: "सुरक्षा थर्मल कैमरे",
    room: "बाहरी परिसर",
    category: "security",
    power: true,
  },
];

const INITIAL_TASKS: DailyTask[] = [
  {
    id: "task-1",
    title: "लो-पावर वेक-वर्ड सेंसिटिविटी जाँचना",
    time: "15:30",
    priority: "high",
    completed: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "task-2",
    title: "ब्लॉक किए गए स्कैमर कॉल की रिपोर्ट देखना",
    time: "18:00",
    priority: "normal",
    completed: false,
    createdAt: new Date().toISOString(),
  },
];

const INITIAL_PERMISSIONS: PermissionItem[] = [
  {
    id: "mic-hotword",
    name: "माइक्रोफ़ोन और ऑलवेज-ऑन वेक-वर्ड",
    category: "hardware",
    scope: "RECORD_AUDIO · CAPTURE_AUDIO_HOTWORD",
    allowed: true,
  },
  {
    id: "camera-vision",
    name: "कैमरा और विज़ुअल एक्सेस",
    category: "hardware",
    scope: "CAMERA · FLASHLIGHT_CONTROL",
    allowed: true,
  },
  {
    id: "location-gps",
    name: "सटीक लोकेशन और बैकग्राउंड GPS",
    category: "hardware",
    scope: "ACCESS_FINE_LOCATION · ACCESS_BACKGROUND_LOCATION",
    allowed: true,
  },
  {
    id: "storage-media",
    name: "पूर्ण फ़ाइल स्टोरेज और मीडिया एक्सेस",
    category: "hardware",
    scope: "MANAGE_EXTERNAL_STORAGE · READ_MEDIA_ALL",
    allowed: true,
  },
  {
    id: "calls-screening",
    name: "फ़ोन कॉल और स्कैमर कॉल शील्ड",
    category: "comms",
    scope: "CALL_PHONE · ANSWER_PHONE_CALLS · BIND_SCREENING_SERVICE",
    allowed: true,
  },
  {
    id: "sms-messages",
    name: "SMS और मैसेजिंग ऑटोमेशन",
    category: "comms",
    scope: "READ_SMS · SEND_SMS · RECEIVE_SMS",
    allowed: true,
  },
  {
    id: "contacts-identity",
    name: "संपर्क सूची और कॉलर पहचान",
    category: "comms",
    scope: "READ_CONTACTS · WRITE_CONTACTS",
    allowed: true,
  },
  {
    id: "device-admin",
    name: "डिवाइस एडमिन और वॉइस लॉक/अनलॉक",
    category: "system",
    scope: "BIND_DEVICE_ADMIN · KEYGUARD_VOICE_UNLOCK",
    allowed: true,
  },
  {
    id: "accessibility-overlay",
    name: "सिस्टम सेटिंग्स, ओवरले और एक्सेसिबिलिटी",
    category: "system",
    scope: "WRITE_SETTINGS · SYSTEM_ALERT_WINDOW · BIND_ACCESSIBILITY",
    allowed: true,
  },
  {
    id: "notifications-calendar",
    name: "नोटिफ़िकेशन, अलार्म और कैलेंडर",
    category: "system",
    scope: "BIND_NOTIFICATION_LISTENER · SCHEDULE_EXACT_ALARM",
    allowed: true,
  },
  {
    id: "doze-background",
    name: "बैकग्राउंड संचालन और बैटरी छूट",
    category: "system",
    scope: "REQUEST_IGNORE_BATTERY_OPTIMIZATIONS · WAKE_LOCK",
    allowed: true,
  },
  {
    id: "smart-mesh",
    name: "वाई-फ़ाई, ब्लूटूथ, NFC और स्मार्ट होम",
    category: "connectivity",
    scope: "NEARBY_WIFI_DEVICES · BLUETOOTH_CONNECT · NFC",
    allowed: true,
  },
];

const INITIAL_CONTACTS: ContactItem[] = [
  { id: "c-1", name: "मॉम", phone: "+91 98100-11223", label: "परिवार" },
  { id: "c-2", name: "रोहन", phone: "+91 98201-44556", label: "दोस्त" },
  { id: "c-3", name: "ऑफ़िस डेस्क", phone: "+91 98111-22004", label: "काम" },
  { id: "c-4", name: "आपातकालीन सेवा", phone: "112", label: "जरूरी" },
];

const INITIAL_CALL_ACCESS: CallAccessConfig = {
  outboundDialing: true,
  incomingScreening: true,
  autoCutScammers: true,
  handsFreeSpeaker: true,
};

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "welcome-1",
    role: "model",
    text: 'नमस्ते बॉस! जार्विस अब पूरी तरह से केवल हिंदी में तैयार है। फ़ोन कंट्रोल, फ़ोन कॉल एक्सेस, स्मार्ट डिवाइस, सभी अनुमतियाँ और स्कैमर कॉल शील्ड सब चालू हैं। बस "हे जार्विस" बोलिए या लाइव कॉल शुरू कीजिए—बाकी मैं संभाल लूँगा।',
    timestamp: new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }),
    emotion: "sarcastic",
  },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("command");
  const [emotion, setEmotion] = useState<EmotionMode>(() =>
    loadJson<EmotionMode>("jarvis_emotion", "sarcastic")
  );
  const [voiceProfile, setVoiceProfile] = useState<VoiceProfile>(() => {
    const saved = loadJson<Partial<VoiceProfile>>("jarvis_voice_profile", {});
    return {
      voiceName: saved.voiceName ?? "Puck",
      acousticMode: saved.acousticMode ?? "human",
      wit: saved.wit ?? 82,
      gravitas: saved.gravitas ?? 65,
      pace: saved.pace ?? 74,
    };
  });
  const [phoneState, setPhoneState] = useState<PhoneState>(() =>
    loadJson<PhoneState>("jarvis_phone_state", INITIAL_PHONE)
  );
  const [devices, setDevices] = useState<SmartDevice[]>(() =>
    loadJson<SmartDevice[]>("jarvis_devices_hi", INITIAL_DEVICES)
  );
  const [tasks, setTasks] = useState<DailyTask[]>(() =>
    loadJson<DailyTask[]>("jarvis_tasks_hi", INITIAL_TASKS)
  );
  const [scamLogs, setScamLogs] = useState<ScamCallLog[]>(() =>
    loadJson<ScamCallLog[]>("jarvis_scam_logs_hi", [])
  );
  const [permissions, setPermissions] = useState<PermissionItem[]>(() =>
    loadJson<PermissionItem[]>("jarvis_permissions_hi", INITIAL_PERMISSIONS)
  );
  const [contacts, setContacts] = useState<ContactItem[]>(() =>
    loadJson<ContactItem[]>("jarvis_contacts_hi", INITIAL_CONTACTS)
  );
  const [callAccess, setCallAccess] = useState<CallAccessConfig>(() =>
    loadJson<CallAccessConfig>("jarvis_call_access", INITIAL_CALL_ACCESS)
  );
  const [activePhoneCall, setActivePhoneCall] = useState<ActivePhoneCall | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [isThinking, setIsThinking] = useState(false);
  const [autoSpeakText, setAutoSpeakText] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const [liveDraftUser, setLiveDraftUser] = useState("");
  const [liveDraftModel, setLiveDraftModel] = useState("");
  const liveDraftUserRef = useRef("");
  const liveDraftModelRef = useRef("");
  const stopTtsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    localStorage.setItem("jarvis_emotion", JSON.stringify(emotion));
  }, [emotion]);

  useEffect(() => {
    localStorage.setItem("jarvis_voice_profile", JSON.stringify(voiceProfile));
  }, [voiceProfile]);

  useEffect(() => {
    localStorage.setItem("jarvis_phone_state", JSON.stringify(phoneState));
  }, [phoneState]);

  useEffect(() => {
    localStorage.setItem("jarvis_devices_hi", JSON.stringify(devices));
  }, [devices]);

  useEffect(() => {
    localStorage.setItem("jarvis_tasks_hi", JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem("jarvis_scam_logs_hi", JSON.stringify(scamLogs));
  }, [scamLogs]);

  useEffect(() => {
    localStorage.setItem("jarvis_permissions_hi", JSON.stringify(permissions));
  }, [permissions]);

  useEffect(() => {
    localStorage.setItem("jarvis_contacts_hi", JSON.stringify(contacts));
  }, [contacts]);

  useEffect(() => {
    localStorage.setItem("jarvis_call_access", JSON.stringify(callAccess));
  }, [callAccess]);

  const startPhoneCall = useCallback(
    (name: string, phone: string, speakerOverride?: boolean) => {
      if (!callAccess.outboundDialing) return;
      setActivePhoneCall({
        name,
        phone,
        startedAt: Date.now(),
        muted: false,
        speaker: speakerOverride ?? callAccess.handsFreeSpeaker,
        status: "dialing",
      });
      setTimeout(() => {
        setActivePhoneCall((prev) =>
          prev && prev.phone === phone ? { ...prev, status: "connected" } : prev
        );
      }, 1500);
    },
    [callAccess.handsFreeSpeaker, callAccess.outboundDialing]
  );

  const endPhoneCall = useCallback(() => {
    setActivePhoneCall(null);
  }, []);

  const addContact = useCallback((name: string, phone: string, label: string) => {
    setContacts((prev) => [{ id: `c-${Date.now()}`, name, phone, label }, ...prev]);
  }, []);

  const deleteContact = useCallback((id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const updateCallAccess = useCallback((patch: Partial<CallAccessConfig>) => {
    setCallAccess((prev) => ({ ...prev, ...patch }));
  }, []);

  const togglePermission = useCallback((id: string) => {
    setPermissions((prev) =>
      prev.map((p) => (p.id === id ? { ...p, allowed: !p.allowed } : p))
    );
  }, []);

  const allowAllPermissions = useCallback(() => {
    setPermissions((prev) => prev.map((p) => ({ ...p, allowed: true })));
  }, []);

  const updatePhone = useCallback((patch: Partial<PhoneState>) => {
    setPhoneState((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleDevice = useCallback((id: string) => {
    setDevices((prev) =>
      prev.map((d) => (d.id === id ? { ...d, power: !d.power } : d))
    );
  }, []);

  const updateDeviceLevel = useCallback((id: string, level: number) => {
    setDevices((prev) =>
      prev.map((d) => (d.id === id ? { ...d, level, power: true } : d))
    );
  }, []);

  const addTask = useCallback(
    (title: string, time: string, priority: DailyTask["priority"]) => {
      setTasks((prev) => [
        {
          id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          time,
          priority,
          completed: false,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    },
    []
  );

  const toggleTask = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  }, []);

  const deleteTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const applyToolAction = useCallback(
    (action: ExecutedAction) => {
      const { tool, args } = action;
      if (tool === "controlPhoneState") {
        const setting = String(args.setting ?? "");
        if (
          ["locked", "wifi", "bluetooth", "flashlight", "dnd", "airplaneMode", "batterySaver"].includes(
            setting
          ) &&
          typeof args.booleanValue === "boolean"
        ) {
          setPhoneState((prev) => ({ ...prev, [setting]: args.booleanValue }));
        } else if (
          (setting === "brightness" || setting === "volume") &&
          typeof args.numericValue === "number"
        ) {
          const clamped = Math.max(0, Math.min(100, Math.round(args.numericValue)));
          setPhoneState((prev) => ({ ...prev, [setting]: clamped }));
        }
      } else if (tool === "controlSmartDevice") {
        const deviceId = String(args.deviceId ?? "");
        const power = Boolean(args.power);
        const level = typeof args.level === "number" ? args.level : undefined;
        setDevices((prev) =>
          prev.map((d) => {
            if (deviceId === "all-lights" && d.category === "lighting") {
              return { ...d, power, ...(level !== undefined ? { level } : {}) };
            }
            if (d.id === deviceId) {
              return {
                ...d,
                power,
                ...(level !== undefined && typeof d.level === "number" ? { level } : {}),
              };
            }
            return d;
          })
        );
      } else if (tool === "manageDailyTask") {
        const taskAct = String(args.action ?? "add");
        const title = String(args.title ?? "").trim();
        if (!title) return;
        if (taskAct === "add") {
          const time = String(args.time ?? "आज");
          const rawPrio = String(args.priority ?? "normal");
          const priority: DailyTask["priority"] =
            rawPrio === "high" || rawPrio === "low" ? rawPrio : "normal";
          addTask(title, time, priority);
        } else if (taskAct === "complete") {
          setTasks((prev) =>
            prev.map((t) =>
              t.title.toLowerCase().includes(title.toLowerCase())
                ? { ...t, completed: true }
                : t
            )
          );
        } else if (taskAct === "delete") {
          setTasks((prev) =>
            prev.filter((t) => !t.title.toLowerCase().includes(title.toLowerCase()))
          );
        }
      } else if (tool === "setEmotionMode") {
        const mode = String(args.mode ?? "");
        if (mode === "sarcastic" || mode === "serious" || mode === "excited" || mode === "calm") {
          setEmotion(mode);
        }
      } else if (tool === "managePermissions") {
        if (args.allowAll) {
          allowAllPermissions();
        } else if (args.permissionId && typeof args.allowed === "boolean") {
          const targetId = String(args.permissionId);
          setPermissions((prev) =>
            prev.map((p) => (p.id === targetId ? { ...p, allowed: Boolean(args.allowed) } : p))
          );
        }
      } else if (tool === "placePhoneCall") {
        const contactName = String(args.contactName ?? "").trim();
        const rawPhone = String(args.phoneNumber ?? "").trim();
        const speakerPref = typeof args.speaker === "boolean" ? args.speaker : undefined;
        const matched = contacts.find(
          (c) =>
            (contactName && c.name.toLowerCase().includes(contactName.toLowerCase())) ||
            (rawPhone && c.phone.replace(/\s+/g, "") === rawPhone.replace(/\s+/g, ""))
        );
        const resolvedName = matched?.name || contactName || "सीधा डायल";
        const resolvedPhone = matched?.phone || rawPhone || "+91 98100-11223";
        startPhoneCall(resolvedName, resolvedPhone, speakerPref);
      } else if (tool === "endPhoneCall") {
        endPhoneCall();
      }
    },
    [addTask, allowAllPermissions, contacts, endPhoneCall, startPhoneCall]
  );

  const speakViaTts = useCallback(
    async (text: string, targetEmotion: EmotionMode, msgId?: string) => {
      try {
        if (msgId) setSpeakingMessageId(msgId);
        stopTtsRef.current?.();
        stopTtsRef.current = null;
        const res = await fetch("/api/jarvis/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            emotion: targetEmotion,
            acousticMode: voiceProfile.acousticMode,
            wit: voiceProfile.wit,
            gravitas: voiceProfile.gravitas,
            pace: voiceProfile.pace,
            voiceName: voiceProfile.voiceName,
          }),
        });
        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (!res.ok || !data.audioBase64) {
          setSpeakingMessageId(null);
          return;
        }
        stopTtsRef.current = await playBase64WavWithFx(
          data.audioBase64,
          voiceProfile.acousticMode,
          () => setSpeakingMessageId(null)
        );
      } catch {
        setSpeakingMessageId(null);
      }
    },
    [voiceProfile]
  );

  const commitLiveTurn = useCallback(() => {
    const nowTime = new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" });
    const uText = liveDraftUserRef.current.trim();
    const mText = liveDraftModelRef.current.trim();

    if (uText || mText) {
      setMessages((prev) => {
        const next = [...prev];
        if (uText) {
          next.push({
            id: `live-u-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            role: "user",
            text: uText,
            timestamp: nowTime,
            viaVoice: true,
          });
        }
        if (mText) {
          next.push({
            id: `live-m-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            role: "model",
            text: mText,
            timestamp: nowTime,
            emotion,
            viaVoice: true,
          });
        }
        return next;
      });
    }

    liveDraftUserRef.current = "";
    liveDraftModelRef.current = "";
    setLiveDraftUser("");
    setLiveDraftModel("");
  }, [emotion]);

  const {
    status: callStatus,
    error: callError,
    isModelSpeaking,
    inputLevelRef,
    outputLevelRef,
    startCall,
    endCall,
    updateEmotionInCall,
    updateAcousticModeInCall,
    sendTextInCall,
  } = useJarvisLive({
    emotion,
    acousticMode: voiceProfile.acousticMode,
    voiceName: voiceProfile.voiceName,
    onUserTranscript: (chunk) => {
      liveDraftUserRef.current += chunk;
      setLiveDraftUser(liveDraftUserRef.current);
    },
    onModelTranscript: (chunk) => {
      liveDraftModelRef.current += chunk;
      setLiveDraftModel(liveDraftModelRef.current);
    },
    onToolAction: (action) => {
      applyToolAction(action);
      setMessages((prev) => [
        ...prev,
        {
          id: `live-act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          role: "model",
          text: `वॉइस आदेश पूरा हुआ: ${action.summary}।`,
          timestamp: new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }),
          actions: [action],
          viaVoice: true,
        },
      ]);
    },
    onTurnComplete: commitLiveTurn,
  });

  const handleWakeTrigger = useCallback(
    (utterance?: string) => {
      if (phoneState.locked) {
        setPhoneState((prev) => ({ ...prev, locked: false }));
      }
      setActiveTab("command");
      const wakePrompt = utterance
        ? `यूज़र ने "हे जार्विस" (${utterance}) बोलकर आपको जगाया है। केवल हिंदी में टोनी स्टार्क स्टाइल में छोटा स्वागत करें और पूछें कि क्या करना है।`
        : 'यूज़र ने "हे जार्विस" बोलकर आपको जगाया है। केवल हिंदी में टोनी स्टार्क स्टाइल में स्वागत करें।';
      if (callStatus === "idle" || callStatus === "error") {
        startCall(wakePrompt);
      }
    },
    [callStatus, phoneState.locked, startCall]
  );

  const {
    supported: wakeWordSupported,
    listening: wakeWordListening,
    lastHeard: lastHeardWake,
    wakeError: wakeWordError,
  } = useWakeWord({
    enabled: wakeWordEnabled,
    paused: callStatus === "active" || callStatus === "connecting",
    onWakeDetected: handleWakeTrigger,
  });

  const handleEmotionChange = useCallback(
    (nextEmotion: EmotionMode) => {
      setEmotion(nextEmotion);
      if (callStatus === "active") {
        updateEmotionInCall(nextEmotion);
      }
    },
    [callStatus, updateEmotionInCall]
  );

  const handleAcousticModeChange = useCallback(
    (nextMode: VoiceAcousticMode) => {
      setVoiceProfile((prev) => ({ ...prev, acousticMode: nextMode }));
      if (callStatus === "active") {
        updateAcousticModeInCall(nextMode);
      }
    },
    [callStatus, updateAcousticModeInCall]
  );

  const handleSendMessage = useCallback(
    async (text: string) => {
      const nowTime = new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" });

      if (callStatus === "active" && sendTextInCall(text)) {
        setMessages((prev) => [
          ...prev,
          {
            id: `u-${Date.now()}`,
            role: "user",
            text,
            timestamp: nowTime,
          },
        ]);
        return;
      }

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text,
        timestamp: nowTime,
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsThinking(true);

      try {
        const historyPayload = messages.slice(-8).map((m) => ({
          role: m.role,
          text: m.text,
        }));

        const res = await fetch("/api/jarvis/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: historyPayload,
            emotion,
            deviceContext: {
              phone: phoneState,
              permissionsSummary: {
                allowed: permissions.filter((p) => p.allowed).length,
                total: permissions.length,
                allAllowed: permissions.every((p) => p.allowed),
              },
              callAccess,
              savedContacts: contacts.map((c) => ({ name: c.name, phone: c.phone, label: c.label })),
              activePhoneCall: activePhoneCall
                ? { name: activePhoneCall.name, phone: activePhoneCall.phone, status: activePhoneCall.status }
                : null,
              smartDevices: devices.map((d) => ({
                id: d.id,
                name: d.name,
                power: d.power,
                level: d.level,
              })),
              activeTasksCount: tasks.filter((t) => !t.completed).length,
            },
          }),
        });

        const data = (await res.json()) as {
          reply?: string;
          actions?: ExecutedAction[];
          sources?: WebSource[];
          error?: string;
        };

        if (!res.ok) {
          throw new Error(data.error || "जार्विस सर्वर से जवाब नहीं मिला।");
        }

        const actions = data.actions ?? [];
        actions.forEach(applyToolAction);

        const replyId = `m-${Date.now()}`;
        const replyText = data.reply ?? "आदेश पूरा हो गया।";
        setMessages((prev) => [
          ...prev,
          {
            id: replyId,
            role: "model",
            text: replyText,
            timestamp: new Date().toLocaleTimeString("hi-IN", {
              hour: "2-digit",
              minute: "2-digit",
            }),
            emotion,
            actions,
            sources: data.sources ?? [],
          },
        ]);

        if (autoSpeakText) {
          speakViaTts(replyText, emotion, replyId);
        }
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "model",
            text:
              err instanceof Error
                ? `कनेक्शन में दिक्कत आई: ${err.message}`
                : "जार्विस सर्वर से संपर्क नहीं हो सका।",
            timestamp: new Date().toLocaleTimeString("hi-IN", {
              hour: "2-digit",
              minute: "2-digit",
            }),
            emotion: "serious",
          },
        ]);
      } finally {
        setIsThinking(false);
      }
    },
    [
      activePhoneCall,
      applyToolAction,
      autoSpeakText,
      callAccess,
      callStatus,
      contacts,
      devices,
      emotion,
      messages,
      permissions,
      phoneState,
      sendTextInCall,
      speakViaTts,
      tasks,
    ]
  );

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: "command", label: "कमांड" },
    { id: "architecture", label: "आर्किटेक्चर" },
    { id: "voicelab", label: "वॉइस लैब" },
    { id: "devices", label: "डिवाइस" },
    { id: "shield", label: "कॉल शील्ड" },
  ];

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#07090E]/95 backdrop-blur-sm border-b border-slate-800/80">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab("command")}
            className="font-display text-lg font-bold tracking-wide text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            जार्विस
          </button>

          <nav
            aria-label="मुख्य नेविगेशन"
            className="flex items-center gap-6 overflow-x-auto no-scrollbar"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? "text-cyan-300" : "text-slate-400 hover:text-slate-100"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-cyan-400" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={
                callStatus === "active"
                  ? endCall
                  : () => {
                      setActiveTab("command");
                      startCall();
                    }
              }
              disabled={callStatus === "connecting"}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                callStatus === "active"
                  ? "bg-rose-600 hover:bg-rose-500 text-white"
                  : "bg-cyan-500 hover:bg-cyan-400 text-slate-950"
              } disabled:opacity-60`}
            >
              {callStatus === "active" ? (
                <>
                  <PhoneOff className="w-3.5 h-3.5" />
                  लाइव कॉल बंद करें
                </>
              ) : (
                <>
                  <PhoneCall className="w-3.5 h-3.5" />
                  {callStatus === "connecting" ? "जुड़ रहा है..." : "लाइव कॉल शुरू करें"}
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-6 space-y-5">
        {activePhoneCall && activeTab !== "shield" && (
          <div className="px-4 py-3 rounded-xl bg-[#111D30] border border-cyan-500/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Phone className="w-4 h-4 text-cyan-400 shrink-0" />
              <div className="text-xs truncate">
                <span className="font-semibold text-slate-100">{activePhoneCall.name}</span>
                <span className="text-slate-400 font-mono ml-2 tabular-nums">
                  {activePhoneCall.phone}
                </span>
                <span className="text-cyan-400 font-mono ml-2">
                  · {activePhoneCall.status === "dialing" ? "कॉल लग रहा है" : "जुड़ा हुआ है"}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={`tel:${activePhoneCall.phone.replace(/[^+\d*#]/g, "")}`}
                className="px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs whitespace-nowrap"
              >
                फ़ोन डायलर खोलें
              </a>
              <button
                type="button"
                onClick={() => setActiveTab("shield")}
                className="px-3 py-1.5 rounded-md bg-[#0D121C] border border-slate-700 text-slate-200 hover:bg-slate-800 text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                कॉल नियंत्रण
              </button>
              <button
                type="button"
                onClick={endPhoneCall}
                className="px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs whitespace-nowrap cursor-pointer"
              >
                कॉल काटें
              </button>
            </div>
          </div>
        )}

        {activeTab === "command" && (
          <CommandConsole
            messages={messages}
            emotion={emotion}
            onEmotionChange={handleEmotionChange}
            acousticMode={voiceProfile.acousticMode}
            onAcousticModeChange={handleAcousticModeChange}
            callStatus={callStatus}
            callError={callError}
            isModelSpeaking={isModelSpeaking}
            isThinking={isThinking}
            autoSpeakText={autoSpeakText}
            onToggleAutoSpeak={() => setAutoSpeakText((v) => !v)}
            wakeWordEnabled={wakeWordEnabled}
            wakeWordListening={wakeWordListening}
            wakeWordSupported={wakeWordSupported}
            wakeWordError={wakeWordError}
            lastHeardWake={lastHeardWake}
            onToggleWakeWord={() => setWakeWordEnabled((v) => !v)}
            onSimulateWakeWord={() => handleWakeTrigger("हे जार्विस")}
            onStartCall={() => startCall()}
            onEndCall={endCall}
            onSendMessage={handleSendMessage}
            onSpeakMessage={(txt, em) => speakViaTts(txt, em)}
            speakingMessageId={speakingMessageId}
            phoneState={phoneState}
            onToggleLock={() => updatePhone({ locked: !phoneState.locked })}
            inputLevelRef={inputLevelRef}
            outputLevelRef={outputLevelRef}
            liveDraftUser={liveDraftUser}
            liveDraftModel={liveDraftModel}
          />
        )}

        {activeTab === "architecture" && <ArchitectureStudio />}

        {activeTab === "voicelab" && (
          <VoiceLab
            emotion={emotion}
            onEmotionChange={handleEmotionChange}
            voiceProfile={voiceProfile}
            onUpdateVoiceProfile={(patch) => {
              setVoiceProfile((prev) => ({ ...prev, ...patch }));
              if (patch.acousticMode && callStatus === "active") {
                updateAcousticModeInCall(patch.acousticMode);
              }
            }}
          />
        )}

        {activeTab === "devices" && (
          <DeviceControlHub
            phoneState={phoneState}
            onUpdatePhone={updatePhone}
            devices={devices}
            onToggleDevice={toggleDevice}
            onUpdateDeviceLevel={updateDeviceLevel}
            tasks={tasks}
            onAddTask={addTask}
            onToggleTask={toggleTask}
            onDeleteTask={deleteTask}
            permissions={permissions}
            onTogglePermission={togglePermission}
            onAllowAllPermissions={allowAllPermissions}
          />
        )}

        {activeTab === "shield" && (
          <ScammerShield
            logs={scamLogs}
            onLogCall={(log) => setScamLogs((prev) => [log, ...prev].slice(0, 30))}
            onSpeakShutdown={(text, em) => speakViaTts(text, em)}
            contacts={contacts}
            onAddContact={addContact}
            onDeleteContact={deleteContact}
            callAccess={callAccess}
            onUpdateCallAccess={updateCallAccess}
            activeCall={activePhoneCall}
            onStartPhoneCall={(name, phone) => startPhoneCall(name, phone)}
            onEndPhoneCall={endPhoneCall}
            onToggleCallMute={() =>
              setActivePhoneCall((prev) => (prev ? { ...prev, muted: !prev.muted } : null))
            }
            onToggleCallSpeaker={() =>
              setActivePhoneCall((prev) => (prev ? { ...prev, speaker: !prev.speaker } : null))
            }
          />
        )}
      </main>

      <LockScreenOverlay
        visible={phoneState.locked}
        wakeWordListening={wakeWordListening}
        onVoiceUnlock={() => handleWakeTrigger("हे जार्विस फ़ोन अनलॉक करो")}
        onManualUnlock={() => updatePhone({ locked: false })}
      />
    </div>
  );
}
