import { useState, type FormEvent } from "react";
import {
  BatteryCharging,
  Bluetooth,
  Check,
  CheckCheck,
  Flashlight,
  Lock,
  Moon,
  Plane,
  Plus,
  Power,
  ShieldCheck,
  Sun,
  Trash2,
  Unlock,
  Volume2,
  Wifi,
} from "lucide-react";
import type { DailyTask, PermissionItem, PhoneState, SmartDevice } from "../types/jarvis";

interface DeviceControlHubProps {
  phoneState: PhoneState;
  onUpdatePhone: (patch: Partial<PhoneState>) => void;
  devices: SmartDevice[];
  onToggleDevice: (id: string) => void;
  onUpdateDeviceLevel: (id: string, level: number) => void;
  tasks: DailyTask[];
  onAddTask: (title: string, time: string, priority: DailyTask["priority"]) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  permissions: PermissionItem[];
  onTogglePermission: (id: string) => void;
  onAllowAllPermissions: () => void;
}

export function DeviceControlHub({
  phoneState,
  onUpdatePhone,
  devices,
  onToggleDevice,
  onUpdateDeviceLevel,
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  permissions,
  onTogglePermission,
  onAllowAllPermissions,
}: DeviceControlHubProps) {
  const [taskTitle, setTaskTitle] = useState("");
  const [taskTime, setTaskTime] = useState("18:00");
  const [taskPriority, setTaskPriority] = useState<DailyTask["priority"]>("normal");
  const [taskFilter, setTaskFilter] = useState<"all" | "active" | "completed">("all");
  const [permFilter, setPermFilter] = useState<
    "all" | "hardware" | "comms" | "system" | "connectivity"
  >("all");
  const [sensorStatus, setSensorStatus] = useState<string | null>(null);
  const [requestingSensors, setRequestingSensors] = useState(false);

  const filteredTasks = tasks.filter((t) => {
    if (taskFilter === "active") return !t.completed;
    if (taskFilter === "completed") return t.completed;
    return true;
  });

  const filteredPerms = permissions.filter((p) =>
    permFilter === "all" ? true : p.category === permFilter
  );
  const allowedCount = permissions.filter((p) => p.allowed).length;

  const handleTaskSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddTask(taskTitle.trim(), taskTime || "आज", taskPriority);
    setTaskTitle("");
  };

  const handleGrantBrowserSensors = async () => {
    setRequestingSensors(true);
    setSensorStatus(null);
    onAllowAllPermissions();

    const granted: string[] = [];

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        granted.push("माइक्रोफ़ोन");
      } catch {
        // ignore
      }
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        camStream.getTracks().forEach((t) => t.stop());
        granted.push("कैमरा");
      } catch {
        // ignore
      }
    }

    if ("geolocation" in navigator) {
      await new Promise<void>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          () => {
            granted.push("लोकेशन");
            resolve();
          },
          () => resolve(),
          { timeout: 3000 }
        );
      });
    }

    const navWithWakeLock = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<unknown> };
    };
    if (navWithWakeLock.wakeLock?.request) {
      try {
        await navWithWakeLock.wakeLock.request("screen");
        granted.push("वेक लॉक");
      } catch {
        // ignore
      }
    }

    const parts: string[] = [];
    if (granted.length > 0) parts.push(`सक्रिय ब्राउज़र सेंसर: ${granted.join(", ")}`);
    parts.push("सभी 12 फ़ोन और OS अनुमतियाँ स्वीकृत हैं");

    setSensorStatus(parts.join(" · "));
    setRequestingSensors(false);
  };

  const phoneToggles: Array<{
    key: keyof Pick<
      PhoneState,
      "wifi" | "bluetooth" | "flashlight" | "dnd" | "airplaneMode" | "batterySaver"
    >;
    label: string;
    icon: typeof Wifi;
  }> = [
    { key: "wifi", label: "वाई-फ़ाई", icon: Wifi },
    { key: "bluetooth", label: "ब्लूटूथ", icon: Bluetooth },
    { key: "flashlight", label: "टॉर्च", icon: Flashlight },
    { key: "dnd", label: "डू नॉट डिस्टर्ब", icon: Moon },
    { key: "airplaneMode", label: "एयरप्लेन मोड", icon: Plane },
    { key: "batterySaver", label: "बैटरी सेवर", icon: BatteryCharging },
  ];

  const priorityLabel = (p: DailyTask["priority"]) =>
    p === "high" ? "उच्च प्राथमिकता" : p === "low" ? "सामान्य से कम" : "सामान्य प्राथमिकता";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Phone Full-System Controller */}
        <section className="lg:col-span-5 bg-[#0D121C] border border-slate-800/80 rounded-xl p-6 space-y-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800/70">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-100">
                फ़ोन सिस्टम नियंत्रण
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                वॉइस से जुड़े हार्डवेयर बटन · सभी अनुमतियाँ पहले से स्वीकृत
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdatePhone({ locked: !phoneState.locked })}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                phoneState.locked
                  ? "bg-amber-500 hover:bg-amber-400 text-slate-950"
                  : "bg-cyan-500 hover:bg-cyan-400 text-slate-950"
              }`}
            >
              {phoneState.locked ? (
                <Unlock className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              {phoneState.locked ? "फ़ोन अनलॉक करें" : "फ़ोन लॉक करें"}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {phoneToggles.map((item) => {
              const Icon = item.icon;
              const active = phoneState[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onUpdatePhone({ [item.key]: !active })}
                  className={`flex flex-col items-start gap-2 p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? "bg-cyan-500/12 border-cyan-500/50 text-slate-100"
                      : "bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? "text-cyan-400" : "text-slate-500"}`} />
                  <div>
                    <div className="text-xs font-medium whitespace-nowrap">{item.label}</div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                      {active ? "चालू" : "बंद"}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Sliders */}
          <div className="space-y-4 pt-4 border-t border-slate-800/70">
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
                  <Sun className="w-3.5 h-3.5 text-cyan-400" />
                  स्क्रीन ब्राइटनेस
                </span>
                <span className="font-mono tabular-nums text-slate-200">
                  {phoneState.brightness}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                value={phoneState.brightness}
                onChange={(e) => onUpdatePhone({ brightness: Number(e.target.value) })}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
                  <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                  मास्टर मीडिया और आवाज़ वॉल्यूम
                </span>
                <span className="font-mono tabular-nums text-slate-200">
                  {phoneState.volume}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={phoneState.volume}
                onChange={(e) => onUpdatePhone({ volume: Number(e.target.value) })}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>

          {/* All-Types Permission Authority */}
          <div className="pt-4 border-t border-slate-800/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                सभी प्रकार की अनुमतियाँ (पूर्ण नियंत्रण)
              </h3>
              <span className="text-[11px] font-mono tabular-nums text-emerald-400">
                {allowedCount} / {permissions.length} स्वीकृत
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onAllowAllPermissions}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/50 text-emerald-300 transition-colors whitespace-nowrap cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                सभी अनुमति दें ({permissions.length})
              </button>
              <button
                type="button"
                onClick={handleGrantBrowserSensors}
                disabled={requestingSensors}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#141B29] hover:bg-slate-800 border border-slate-700 text-slate-200 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {requestingSensors ? "सेंसर चालू हो रहे हैं..." : "लाइव ब्राउज़र सेंसर चालू करें"}
              </button>
            </div>

            {sensorStatus && (
              <p className="text-[11px] font-mono text-cyan-300 leading-relaxed">{sensorStatus}</p>
            )}

            <div className="flex flex-wrap gap-1 p-1 bg-[#07090E] rounded-lg border border-slate-800">
              {(
                [
                  { id: "all", label: "सभी" },
                  { id: "hardware", label: "हार्डवेयर" },
                  { id: "comms", label: "कॉल व SMS" },
                  { id: "system", label: "सिस्टम OS" },
                  { id: "connectivity", label: "स्मार्ट नेट" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPermFilter(tab.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    permFilter === tab.id
                      ? "bg-[#152033] text-cyan-200"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="divide-y divide-slate-800/70 max-h-[340px] overflow-y-auto pr-1">
              {filteredPerms.map((perm) => (
                <div
                  key={perm.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="text-slate-200 font-medium truncate">{perm.name}</div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">{perm.scope}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTogglePermission(perm.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors shrink-0 cursor-pointer ${
                      perm.allowed
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20"
                        : "bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {perm.allowed ? "स्वीकृत" : "बंद"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Smart Home & Workshop Mesh */}
        <section className="lg:col-span-7 bg-[#0D121C] border border-slate-800/80 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800/70">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-100">
                  स्मार्ट डिवाइस नियंत्रण
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  टच से या सीधे हिंदी में जार्विस को बोलकर कंट्रोल करें
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-300">
                {devices.filter((d) => d.power).length} / {devices.length} चालू
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {devices.map((device) => (
                <div
                  key={device.id}
                  className={`p-4 rounded-lg border transition-colors ${
                    device.power
                      ? "bg-[#111A29] border-cyan-500/40"
                      : "bg-[#0B0F18] border-slate-800/90"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-100 truncate">
                        {device.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {device.room} · {device.power ? "चालू है" : "स्टैंडबाय"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleDevice(device.id)}
                      aria-label={`${device.name} बदलें`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors shrink-0 cursor-pointer ${
                        device.power
                          ? "bg-cyan-500 text-slate-950 border-cyan-400"
                          : "bg-[#141B29] text-slate-300 border-slate-700 hover:bg-slate-800"
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      {device.power ? "चालू" : "बंद"}
                    </button>
                  </div>

                  {typeof device.level === "number" && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-400">
                          {device.category === "climate" ? "तापमान" : "स्तर"}
                        </span>
                        <span className="font-mono tabular-nums text-slate-200">
                          {device.level}
                          {device.unit ?? "%"}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={device.min ?? 0}
                        max={device.max ?? 100}
                        value={device.level}
                        onChange={(e) => onUpdateDeviceLevel(device.id, Number(e.target.value))}
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Daily Executive Tasks */}
          <div className="pt-5 border-t border-slate-800/70">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  दैनिक कार्य और रिमाइंडर
                </h2>
                <p className="text-xs text-slate-400">
                  जार्विस वॉइस शेड्यूलिंग से जुड़ा · स्थानीय रूप से सेव
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#07090E] rounded-lg border border-slate-800">
                {(
                  [
                    { id: "all", label: "सभी" },
                    { id: "active", label: "बाकी" },
                    { id: "completed", label: "पूरे" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTaskFilter(f.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      taskFilter === f.id
                        ? "bg-[#152033] text-cyan-200"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleTaskSubmit} className="flex flex-col sm:flex-row gap-2 mb-4">
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="नया कार्य या रिमाइंडर लिखें..."
                className="flex-1 bg-[#07090E] border border-slate-700/80 focus:border-cyan-500 focus:outline-none rounded-lg px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500"
              />
              <input
                type="time"
                value={taskTime}
                onChange={(e) => setTaskTime(e.target.value)}
                className="bg-[#07090E] border border-slate-700/80 rounded-lg px-3 py-2 text-xs font-mono text-slate-200"
              />
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as DailyTask["priority"])}
                className="bg-[#07090E] border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-200"
              >
                <option value="high">उच्च प्राथमिकता</option>
                <option value="normal">सामान्य</option>
                <option value="low">कम प्राथमिकता</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                जोड़ें
              </button>
            </form>

            {filteredTasks.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center border border-dashed border-slate-800 rounded-lg">
                यहाँ कोई कार्य नहीं है। ऊपर से जोड़ें या जार्विस को बोलकर रिमाइंडर सेट करें।
              </p>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {filteredTasks.map((task) => (
                  <div
                    key={task.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        aria-label={`${task.title} पूरा करें`}
                        className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          task.completed
                            ? "bg-emerald-500 border-emerald-500 text-slate-950"
                            : "border-slate-600 hover:border-cyan-400"
                        }`}
                      >
                        {task.completed && <Check className="w-3.5 h-3.5" />}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm truncate ${
                            task.completed ? "line-through text-slate-500" : "text-slate-100"
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-xs text-slate-400 font-mono tabular-nums">
                          {task.time} ·{" "}
                          <span
                            className={
                              task.priority === "high"
                                ? "text-amber-400"
                                : "text-slate-400"
                            }
                          >
                            {priorityLabel(task.priority)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`${task.title} हटाएँ`}
                      className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
