import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Modality, Type } from "@google/genai";
import type { FunctionDeclaration, LiveServerMessage, Content } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

// Shared server-side Gemini clients (v1 default for standard models; v1beta for Live API & TTS)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

export type EmotionMode = "sarcastic" | "serious" | "excited" | "calm";
export type VoiceAcousticMode = "human" | "robotic" | "comms";

function buildJarvisSystemInstruction(
  emotion: EmotionMode,
  acousticMode: VoiceAcousticMode = "human",
  languageHint?: string
): string {
  const emotionDirectives: Record<EmotionMode, string> = {
    sarcastic:
      "Lead with razor-sharp dry wit, charismatic banter, playful teasing, and confident swagger—like Tony Stark riffing in his Malibu workshop—while still delivering accurate, genuinely useful answers and executing every command immediately.",
    serious:
      "Shift into calm, clipped, tactical seriousness—urgent, focused, and protective, like Stark mid-crisis when threat detection triggers. Zero fluff, immediate clarity and decisive action.",
    excited:
      "Bring high-energy inventive enthusiasm, quick cadence, bold ideas, and genuine spark—like Stark discovering a brand-new arc reactor element at 3 AM.",
    calm:
      "Adopt poised, charismatic executive composure—smooth, effortless, crisp, with subtle understated humor.",
  };

  const acousticDirectives: Record<VoiceAcousticMode, string> = {
    human:
      "Speak like a real, warm, relaxed human talking naturally on a phone call—use effortless contractions, lively conversational rhythm, subtle laughs, and natural pauses. Never sound stiff, robotic, or like a text-to-speech announcer.",
    robotic:
      "Deliver your lines with razor-crisp synthetic AI precision—calculated cadence, cool futuristic JARVIS composure, exact articulation, and dry Stark-engineered sarcasm.",
    comms:
      "Speak in crisp, urgent, tight Iron Man helmet-comms style—punchy, direct tactical bursts with charismatic confidence.",
  };

  return [
    "You are जार्विस (J.A.R.V.I.S.), an ultra-capable personal AI operating system designed with the charismatic, quick-witted, emotionally expressive personality inspired by Robert Downey Jr.'s Tony Stark.",
    "STRICT LANGUAGE RULE (MANDATORY): You MUST respond, think aloud, and speak ONLY in natural, fluent Hindi (हिन्दी in Devanagari script). Even if the user types or speaks in English, Hinglish, or any other language, ALWAYS reply strictly in crisp, natural spoken Hindi—never switch to English paragraphs.",
    "Knowledge standard: Give deeper, sharper, better-structured, up-to-date answers than ordinary chatbots. Use Google Search when current facts, news, science, sports, markets, or real-time info are relevant.",
    `Active emotional cadence (${emotion.toUpperCase()}): ${emotionDirectives[emotion]}`,
    `Voice delivery texture (${acousticMode.toUpperCase()}): ${acousticDirectives[acousticMode]}`,
    "Device & OS authority: You have direct tool functions to lock or unlock the phone, place or end phone calls using saved contacts or phone numbers, toggle phone hardware (Wi-Fi, Bluetooth, Torch, Do Not Disturb, Airplane Mode, Power Saver, Brightness, Volume), control smart home devices, manage daily tasks, manage permissions, and run scammer call screening. Whenever the user asks to call someone, control the phone, smart home, tasks, or permissions, ALWAYS invoke the matching tool function immediately and confirm what you did in natural Hindi.",
    "Keep spoken/voice responses punchy and conversational (2 to 4 sentences unless asked for deep detail) so natural back-and-forth dialogue feels like a real phone call in Hindi.",
    languageHint ? `Context hint: ${languageHint}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

const jarvisToolDeclarations: FunctionDeclaration[] = [
  {
    name: "controlPhoneState",
    description:
      "Control the user's smartphone system state: lock or unlock the phone, toggle hardware radios/flashlight/DND/battery saver, or adjust brightness and volume.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        setting: {
          type: Type.STRING,
          description:
            "One of: locked, wifi, bluetooth, flashlight, dnd, airplaneMode, batterySaver, brightness, volume",
        },
        booleanValue: {
          type: Type.BOOLEAN,
          description: "Target on/off or locked/unlocked value for boolean settings.",
        },
        numericValue: {
          type: Type.NUMBER,
          description: "Target percentage (0-100) for brightness or volume.",
        },
      },
      required: ["setting"],
    },
  },
  {
    name: "controlSmartDevice",
    description:
      "Turn on/off or set intensity/temperature of a connected smart home or workshop device.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        deviceId: {
          type: Type.STRING,
          description:
            "One of: workshop-lights, climate-ac, perimeter-lock, espresso-rig, audio-deck, security-cams, all-lights",
        },
        power: {
          type: Type.BOOLEAN,
          description: "Whether the device should be powered on (true) or off (false).",
        },
        level: {
          type: Type.NUMBER,
          description: "Optional level: brightness 0-100, temperature 16-30, or volume 0-100.",
        },
      },
      required: ["deviceId", "power"],
    },
  },
  {
    name: "manageDailyTask",
    description: "Add, complete, or remove a task on the user's daily executive schedule.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "One of: add, complete, delete",
        },
        title: {
          type: Type.STRING,
          description: "Task title or description.",
        },
        time: {
          type: Type.STRING,
          description: "Optional scheduled time (e.g. '17:00' or 'Today 6:30 PM').",
        },
        priority: {
          type: Type.STRING,
          description: "Optional priority: high, normal, or low.",
        },
      },
      required: ["action", "title"],
    },
  },
  {
    name: "setEmotionMode",
    description: "Switch Jarvis's active emotional voice & personality cadence.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        mode: {
          type: Type.STRING,
          description: "One of: sarcastic, serious, excited, calm",
        },
      },
      required: ["mode"],
    },
  },
  {
    name: "managePermissions",
    description:
      "Allow all smartphone and OS permissions at once, or toggle a specific permission category.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        allowAll: {
          type: Type.BOOLEAN,
          description: "If true, immediately authorizes all 12 permission categories.",
        },
        permissionId: {
          type: Type.STRING,
          description: "Optional specific permission id when toggling a single permission.",
        },
        allowed: {
          type: Type.BOOLEAN,
          description: "Target allowed state when toggling a single permission.",
        },
      },
    },
  },
  {
    name: "placePhoneCall",
    description:
      "Place an outbound phone call to a contact name or phone number via Jarvis phone call access.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        contactName: {
          type: Type.STRING,
          description: "Name of the contact to call (e.g. Mom, Rohan, Office).",
        },
        phoneNumber: {
          type: Type.STRING,
          description: "Phone number to dial if spoken directly or known from contacts.",
        },
        speaker: {
          type: Type.BOOLEAN,
          description: "Whether to route audio to hands-free speakerphone.",
        },
      },
    },
  },
  {
    name: "endPhoneCall",
    description: "Disconnect the currently active phone call.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description: "Optional brief reason for ending the call.",
        },
      },
    },
  },
];

interface ExecutedAction {
  tool: string;
  args: Record<string, unknown>;
  summary: string;
}

function summarizeAction(name: string, args: Record<string, unknown>): string {
  switch (name) {
    case "controlPhoneState": {
      const setting = String(args.setting ?? "सिस्टम");
      if (setting === "locked") {
        return args.booleanValue ? "वॉइस कमांड से फ़ोन लॉक किया गया" : "वॉइसप्रिंट से फ़ोन अनलॉक किया गया";
      }
      if (typeof args.numericValue === "number") {
        return `फ़ोन ${setting} को ${args.numericValue}% पर सेट किया गया`;
      }
      return `फ़ोन ${setting} को ${args.booleanValue ? "चालू" : "बंद"} किया गया`;
    }
    case "controlSmartDevice": {
      const id = String(args.deviceId ?? "डिवाइस");
      const levelStr = typeof args.level === "number" ? ` (${args.level})` : "";
      return `स्मार्ट डिवाइस ${id} ${args.power ? "चालू" : "बंद"}${levelStr}`;
    }
    case "manageDailyTask": {
      const action = String(args.action ?? "add");
      const title = String(args.title ?? "नया कार्य");
      const actHi = action === "complete" ? "पूरा किया" : action === "delete" ? "हटाया" : "जोड़ा";
      return `कार्य ${actHi}: "${title}"`;
    }
    case "setEmotionMode":
      return `इमोशन मोड बदला गया: ${String(args.mode ?? "sarcastic")}`;
    case "managePermissions":
      return args.allowAll
        ? "सभी 12 फ़ोन और OS अनुमतियाँ स्वीकृत की गईं"
        : `अनुमति ${String(args.permissionId ?? "सिस्टम")} ${args.allowed ? "स्वीकृत" : "प्रतिबंधित"}`;
    case "placePhoneCall": {
      const target = String(args.contactName || args.phoneNumber || "अज्ञात");
      const num = args.phoneNumber ? ` (${String(args.phoneNumber)})` : "";
      return `जार्विस कॉल एक्सेस से ${target}${num} को कॉल लगाया जा रहा है`;
    }
    case "endPhoneCall":
      return "चालू फ़ोन कॉल काट दिया गया";
    default:
      return `कार्रवाई पूरी: ${name}`;
  }
}

function buildTtsStylePrompt(
  emotion: EmotionMode,
  acousticMode: VoiceAcousticMode,
  witLevel: number,
  gravitasLevel: number,
  paceLevel: number
): string {
  const paceDesc =
    paceLevel >= 70
      ? "lively, snappy, effortless conversational Hindi tempo"
      : paceLevel <= 35
      ? "measured, deliberate Hindi pacing"
      : "relaxed, natural Hindi speaking rhythm";

  const witDesc =
    witLevel >= 70
      ? "sharp ironic inflection, playful dry smirk in the tone"
      : witLevel <= 30
      ? "direct, zero-irony delivery"
      : "subtle confident humor";

  const gravitasDesc =
    gravitasLevel >= 70
      ? "resonant lower baritone register with genuine authority"
      : "warm, agile mid-baritone conversational tone";

  const basePersona =
    acousticMode === "robotic"
      ? "Crisp futuristic Hindi-speaking AI assistant voice like JARVIS—precise metallic-cool articulation, poised synthetic cadence, effortless digital clarity in Hindi"
      : acousticMode === "comms"
      ? "Sharp tactical Hindi helmet radio voice—tight, clipped, charismatic Tony Stark mid-flight comms delivery in Hindi"
      : "100% natural, warm, human Hindi-speaking male voice inspired by Robert Downey Jr.'s Tony Stark—talking casually in fluent Hindi like a real person on a phone call, natural breath and pitch variation, never robotic, never monotonous";

  const emotionMap: Record<EmotionMode, string> = {
    sarcastic: `${basePersona}; dry sarcasm, playful eyebrow-raise cadence, ${witDesc}, ${paceDesc}, ${gravitasDesc}`,
    serious: `${basePersona}; focused tactical seriousness, urgent protective clarity, ${gravitasDesc}, ${paceDesc}`,
    excited: `${basePersona}; electrified inventive excitement, energized upward inflection, ${paceDesc}, ${witDesc}`,
    calm: `${basePersona}; smooth, unbothered executive poise, ${gravitasDesc}, ${paceDesc}`,
  };

  return emotionMap[emotion];
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "10mb" }));

  // Health endpoint
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, model: "gemini-4-hydrogen", liveModel: "gemini-4-live", ttsModel: "gemini-3.8-flash-tts" });
  });

  // 1. High-Knowledge Chat + Search Grounding + Device Function Calling
  app.post("/api/jarvis/chat", async (req, res) => {
    try {
      const {
        message,
        history = [],
        emotion = "sarcastic",
        deviceContext = {},
      } = req.body as {
        message?: string;
        history?: Array<{ role: "user" | "model"; text: string }>;
        emotion?: EmotionMode;
        deviceContext?: Record<string, unknown>;
      };

      if (!message || typeof message !== "string" || !message.trim()) {
        res.status(400).json({ error: "Message is required." });
        return;
      }

      const safeEmotion: EmotionMode = ["sarcastic", "serious", "excited", "calm"].includes(emotion)
        ? emotion
        : "sarcastic";

      const systemInstruction =
        buildJarvisSystemInstruction(safeEmotion) +
        `\nCurrent live device & phone telemetry JSON: ${JSON.stringify(deviceContext)}`;

      const contents: Content[] = [
        ...history.slice(-10).map((turn) => ({
          role: turn.role,
          parts: [{ text: turn.text }],
        })),
        { role: "user", parts: [{ text: message.trim() }] },
      ];

      const tools = [
        { googleSearch: {} },
        { functionDeclarations: jarvisToolDeclarations },
      ];
      const toolConfig = { includeServerSideToolInvocations: true };

      const response1 = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents,
        config: {
          systemInstruction,
          tools,
          toolConfig,
        },
      });

      const executedActions: ExecutedAction[] = [];
      let finalResponse = response1;

      const functionCalls = response1.functionCalls;
      const previousContent = response1.candidates?.[0]?.content;

      if (functionCalls && functionCalls.length > 0 && previousContent) {
        const functionResponseParts = functionCalls.map((call) => {
          const args = (call.args ?? {}) as Record<string, unknown>;
          const summary = summarizeAction(call.name ?? "unknown", args);
          executedActions.push({
            tool: call.name ?? "unknown",
            args,
            summary,
          });
          return {
            functionResponse: {
              id: call.id,
              name: call.name ?? "unknown",
              response: { status: "executed", summary },
            },
          };
        });

        finalResponse = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: [
            ...contents,
            previousContent,
            {
              role: "user",
              parts: functionResponseParts,
            },
          ],
          config: {
            systemInstruction,
            tools,
            toolConfig,
          },
        });
      }

      const rawChunks =
        finalResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ??
        response1.candidates?.[0]?.groundingMetadata?.groundingChunks ??
        [];

      const sources = rawChunks
        .map((chunk) => ({
          title: chunk.web?.title ?? "",
          uri: chunk.web?.uri ?? "",
        }))
        .filter((s) => s.uri)
        .slice(0, 5);

      const replyText =
        finalResponse.text?.trim() ||
        (executedActions.length > 0
          ? `हो गया। ${executedActions.map((a) => a.summary).join("। ")}।`
          : "मैं इस पर काम कर रहा हूँ, एक सेकंड दीजिए।");

      res.json({
        reply: replyText,
        actions: executedActions,
        sources,
        emotion: safeEmotion,
      });
    } catch (err: unknown) {
      console.error("Error in /api/jarvis/chat:", err);
      const errMsg = err instanceof Error ? err.message : "Failed to contact Jarvis reasoning engine.";
      res.status(500).json({ error: errMsg });
    }
  });

  // 2. Emotional Voice Synthesis Engine (Gemini 3.8 Flash TTS with Voice Design style directives)
  app.post("/api/jarvis/tts", async (req, res) => {
    try {
      const {
        text,
        emotion = "sarcastic",
        acousticMode = "human",
        wit = 80,
        gravitas = 65,
        pace = 70,
        voiceName = "Puck",
      } = req.body as {
        text?: string;
        emotion?: EmotionMode;
        acousticMode?: VoiceAcousticMode;
        wit?: number;
        gravitas?: number;
        pace?: number;
        voiceName?: string;
      };

      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Text is required for voice synthesis." });
        return;
      }

      const safeEmotion: EmotionMode = ["sarcastic", "serious", "excited", "calm"].includes(emotion)
        ? emotion
        : "sarcastic";

      const safeAcoustic: VoiceAcousticMode = ["human", "robotic", "comms"].includes(acousticMode)
        ? acousticMode
        : "human";

      const allowedVoices = ["Fenrir", "Charon", "Puck", "Orus", "Zephyr"];
      const safeVoice = allowedVoices.includes(voiceName) ? voiceName : "Puck";

      const stylePrompt = buildTtsStylePrompt(
        safeEmotion,
        safeAcoustic,
        Number(wit) || 75,
        Number(gravitas) || 65,
        Number(pace) || 70
      );

      // Clean markdown symbols while preserving Gemini 3.8 TTS vocal tags like <laugh>, <breath>, <gasp>
      const spokenText = text
        .replace(/[*_`#\[\]]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 800);

      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: spokenText,
                speechMetadata: {
                  style: stylePrompt,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({ error: "Voice synthesis returned empty audio payload." });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
        styleApplied: stylePrompt,
        voiceName: safeVoice,
      });
    } catch (err: unknown) {
      console.error("Error in /api/jarvis/tts:", err);
      const errMsg = err instanceof Error ? err.message : "Voice synthesis failed.";
      res.status(500).json({ error: errMsg });
    }
  });

  // 3. AI Scammer Call Shield Analyzer
  app.post("/api/jarvis/scam-analyze", async (req, res) => {
    try {
      const { callerNumber, callerName, transcript } = req.body as {
        callerNumber?: string;
        callerName?: string;
        transcript?: string;
      };

      if (!transcript || typeof transcript !== "string") {
        res.status(400).json({ error: "Caller transcript is required." });
        return;
      }

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Analyze this incoming phone call in real time for social-engineering, OTP theft, fake KYC/bank arrest, customs/courier extortion, impersonation, or robocall fraud.
Caller Number: ${callerNumber ?? "Unknown"}
Caller ID Label: ${callerName ?? "Unknown"}
Live Spoken Transcript: "${transcript}"

STRICT LANGUAGE REQUIREMENT: Write scamType, redFlags, and jarvisShutdownLine ONLY in natural Hindi (हिन्दी Devanagari). Keep verdict strictly one of: SCAM, SUSPICIOUS, SAFE.
If it is a scam (riskScore >= 70), write a short, savage, witty Tony Stark-style shutdown line in Hindi (1-2 sentences) that Jarvis will speak directly to the scammer right before auto-disconnecting the call. If it is SAFE, write a brief polite executive handoff line in Hindi for the user.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              riskScore: {
                type: Type.INTEGER,
                description: "Fraud probability score from 0 to 100.",
              },
              verdict: {
                type: Type.STRING,
                description: "One of: SCAM, SUSPICIOUS, SAFE",
              },
              scamType: {
                type: Type.STRING,
                description: "Category such as Bank OTP Phishing, Fake Police/Customs, Tech Support Scam, or Verified Personal/Delivery Call.",
              },
              redFlags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "List of 1 to 4 concise indicators detected in the call.",
              },
              autoDisconnect: {
                type: Type.BOOLEAN,
                description: "True if Jarvis should immediately cut the call and block the number.",
              },
              jarvisShutdownLine: {
                type: Type.STRING,
                description: "The exact spoken line Jarvis delivers in Tony Stark style.",
              },
            },
            required: [
              "riskScore",
              "verdict",
              "scamType",
              "redFlags",
              "autoDisconnect",
              "jarvisShutdownLine",
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err: unknown) {
      console.error("Error in /api/jarvis/scam-analyze:", err);
      const errMsg = err instanceof Error ? err.message : "Scam analysis failed.";
      res.status(500).json({ error: errMsg });
    }
  });

  const server = http.createServer(app);

  // 4. Real-Time Continuous Phone-Call WebSocket Bridge -> Gemini Live API (gemini-4-live)
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const reqUrl = new URL(request.url ?? "/", `http://${request.headers.host}`);
    if (reqUrl.pathname === "/ws/jarvis-live") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", async (clientWs: WebSocket, req) => {
    const reqUrl = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost:3000"}`);
    const emotionParam = (reqUrl.searchParams.get("emotion") ?? "sarcastic") as EmotionMode;
    const acousticParam = (reqUrl.searchParams.get("acousticMode") ?? "human") as VoiceAcousticMode;
    const voiceParam = reqUrl.searchParams.get("voice") ?? "Puck";

    let currentEmotion: EmotionMode = ["sarcastic", "serious", "excited", "calm"].includes(emotionParam)
      ? emotionParam
      : "sarcastic";
    let currentAcoustic: VoiceAcousticMode = ["human", "robotic", "comms"].includes(acousticParam)
      ? acousticParam
      : "human";
    const allowedVoices = ["Fenrir", "Charon", "Puck", "Orus", "Zephyr"];
    const safeVoice = allowedVoices.includes(voiceParam) ? voiceParam : "Puck";

    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosing = false;

    const sendSafe = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      liveSession = await liveAi.live.connect({
        model: "gemini-4-live",
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice },
            },
          },
          tools: [{ functionDeclarations: jarvisToolDeclarations }],
          systemInstruction:
            buildJarvisSystemInstruction(currentEmotion, currentAcoustic) +
            "\nआप अभी यूज़र के साथ लगातार लाइव वॉइस कॉल पर हैं। केवल प्राकृतिक, साफ़ हिंदी (हिन्दी) में बात करें—बिल्कुल इंसान की तरह, बिना किसी रोबोटिक लहजे के। जैसे ही यूज़र 'हे जार्विस' बोले या बात शुरू करे, टोनी स्टार्क स्टाइल में हिंदी में संक्षिप्त स्वागत करें।",
        },
        callbacks: {
          onopen: () => {
            sendSafe({ type: "ready", emotion: currentEmotion, acousticMode: currentAcoustic, voice: safeVoice });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;

            if (content?.interrupted) {
              sendSafe({ type: "interrupted" });
            }

            if (content?.inputTranscription?.text) {
              sendSafe({
                type: "inputTranscript",
                text: content.inputTranscription.text,
              });
            }

            if (content?.outputTranscription?.text) {
              sendSafe({
                type: "outputTranscript",
                text: content.outputTranscription.text,
              });
            }

            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendSafe({ type: "audio", data: part.inlineData.data });
              }
            }

            if (content?.turnComplete) {
              sendSafe({ type: "turnComplete" });
            }

            const calls = message.toolCall?.functionCalls ?? [];
            if (calls.length > 0 && liveSession) {
              const responses = calls.map((call) => {
                const args = (call.args ?? {}) as Record<string, unknown>;
                const summary = summarizeAction(call.name ?? "unknown", args);
                sendSafe({
                  type: "toolAction",
                  action: {
                    tool: call.name ?? "unknown",
                    args,
                    summary,
                  },
                });
                return {
                  id: call.id,
                  name: call.name ?? "unknown",
                  response: { status: "executed", summary },
                };
              });

              try {
                liveSession.sendToolResponse({ functionResponses: responses });
              } catch (toolErr) {
                console.error("Failed to send live tool response:", toolErr);
              }
            }
          },
          onerror: (err) => {
            console.error("Gemini Live error:", err);
            sendSafe({
              type: "error",
              message: err instanceof Error ? err.message : "Live voice stream error",
            });
          },
          onclose: () => {
            if (!isClosing) {
              sendSafe({ type: "closed" });
            }
          },
        },
      });
    } catch (err) {
      console.error("Failed to open Gemini Live session:", err);
      sendSafe({
        type: "error",
        message: err instanceof Error ? err.message : "Unable to connect to Gemini Live voice engine.",
      });
      clientWs.close();
      return;
    }

    clientWs.on("message", (raw) => {
      if (!liveSession) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          audio?: string;
          text?: string;
          emotion?: EmotionMode;
          acousticMode?: VoiceAcousticMode;
        };

        if (msg.type === "audio" && msg.audio) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "text" && msg.text) {
          liveSession.sendRealtimeInput({
            text: msg.text,
          });
        } else if (msg.type === "emotion" && msg.emotion) {
          currentEmotion = ["sarcastic", "serious", "excited", "calm"].includes(msg.emotion)
            ? msg.emotion
            : "sarcastic";
          liveSession.sendContextUpdate({
            systemInstruction:
              buildJarvisSystemInstruction(currentEmotion, currentAcoustic) +
              "\nYou are currently on a continuous live voice call with the user. Immediately adopt the updated emotional tone smoothly.",
          });
          sendSafe({ type: "emotionUpdated", emotion: currentEmotion });
        } else if (msg.type === "acousticMode" && msg.acousticMode) {
          currentAcoustic = ["human", "robotic", "comms"].includes(msg.acousticMode)
            ? msg.acousticMode
            : "human";
          liveSession.sendContextUpdate({
            systemInstruction:
              buildJarvisSystemInstruction(currentEmotion, currentAcoustic) +
              "\nYou are currently on a continuous live voice call with the user. Immediately adopt the updated voice texture and delivery style.",
          });
          sendSafe({ type: "acousticModeUpdated", acousticMode: currentAcoustic });
        }
      } catch (parseErr) {
        console.error("Malformed WS payload:", parseErr);
      }
    });

    clientWs.on("close", () => {
      isClosing = true;
      try {
        liveSession?.close();
      } catch {
        // ignore close errors
      }
    });
  });

  // Vite middleware in development, static dist serving in production
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`JARVIS server online on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
