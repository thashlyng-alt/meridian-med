import React, { useState } from "react";
import { Stethoscope, UserCheck, ClipboardList, Send, Sparkles, CheckCircle2, AlertCircle, Award } from "lucide-react";
import type { UserProfile, OsceChecklistStation } from "../types";

interface OsceSimulatorViewProps {
  profile: UserProfile;
}

const INITIAL_STATIONS: OsceChecklistStation[] = [
  {
    id: "osce-1",
    courseId: "badr_clinical",
    title: "Acute Chest Pain & Shortness of Breath",
    durationMinutes: 7,
    scenario: "A 58-year-old male presents to the emergency department with sudden-onset retrosternal chest tightness radiating to the left arm and diaphoresis.",
    steps: [
      "Introduced self, verified patient identity, and established rapport.",
      "Asked about onset, provocation, quality, radiation, severity, and time (OPQRST).",
      "Inquired about cardiac risk factors (HTN, DM, smoking, family history).",
      "Performed focused cardiovascular and respiratory examination.",
      "Ordered 12-lead ECG, troponin, and chest X-ray promptly.",
      "Explained differential diagnosis (ACS vs PE vs Aortic Dissection) clearly."
    ],
    examinerPearls: [
      "Look for calm bedside manner and empathetic tone.",
      "Never miss ruling out life-threatening pulmonary embolism or acute coronary syndrome."
    ]
  },
  {
    id: "osce-2",
    courseId: "badr_clinical",
    title: "Chronic Cough & Night Sweats in Primary Care",
    durationMinutes: 7,
    scenario: "A 34-year-old female presents with a 6-week productive cough, low-grade evening fevers, and unintentional 4kg weight loss.",
    steps: [
      "Took thorough history of presenting complaint and duration.",
      "Asked targeted TB screening questions (contact history, night sweats, weight loss).",
      "Recommended sputum AFB smear, GeneXpert MTB/RIF assay, and chest radiograph.",
      "Discussed infection control and isolation counseling.",
      "Offered HIV counseling and testing as per national guidelines."
    ],
    examinerPearls: [
      "Emphasize occupational and TB contact history in high-burden settings.",
      "Demonstrate structured infection prevention protocols."
    ]
  },
];

export const OsceSimulatorView: React.FC<OsceSimulatorViewProps> = () => {
  const [stations] = useState<OsceChecklistStation[]>(INITIAL_STATIONS);
  const [activeStation, setActiveStation] = useState<OsceChecklistStation>(INITIAL_STATIONS[0]);
  const [messages, setMessages] = useState<Array<{ role: "patient" | "doctor"; text: string }>>([
    { role: "patient", text: "Doctor... my chest feels really tight, like an elephant is sitting on it, and I can't catch my breath properly since about an hour ago." }
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [orderedLabs, setOrderedLabs] = useState<string[]>([]);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [evalSubmitted, setEvalSubmitted] = useState(false);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    const userText = inputMessage.trim();
    setMessages((prev) => [...prev, { role: "doctor", text: userText }]);
    setInputMessage("");

    // Simulate patient response
    setTimeout(() => {
      let patientReply = "I understand doctor. The pain is still there, maybe a 7 out of 10. It feels worse when I take a deep breath.";
      const lower = userText.toLowerCase();
      if (lower.includes("pain") || lower.includes("hurt") || lower.includes("feel")) {
        patientReply = "It started suddenly while I was walking up the stairs. It radiates down my left arm a bit, and I feel nauseous.";
      } else if (lower.includes("smoke") || lower.includes("history") || lower.includes("hypertension") || lower.includes("pressure")) {
        patientReply = "I have high blood pressure and take medication for it. I used to smoke a pack a day for 10 years but quit last year.";
      } else if (lower.includes("breath") || lower.includes("resp")) {
        patientReply = "Yes, breathing feels slightly shallow because the chest pressure gets worse if I inhale too deeply.";
      }

      setMessages((prev) => [...prev, { role: "patient", text: patientReply }]);
    }, 800);
  };

  const handleOrderTest = (testName: string) => {
    if (orderedLabs.includes(testName)) return;
    setOrderedLabs((prev) => [...prev, testName]);

    // auto check step if matching
    if (testName.includes("ECG") || testName.includes("Troponin")) {
      if (!completedSteps.includes(4)) {
        setCompletedSteps((prev) => [...prev, 4]);
      }
    }
  };

  const handleToggleStep = (index: number) => {
    setCompletedSteps((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-full bg-[#F8F9FA] dark:bg-[#131314] text-[#1F1F1F] dark:text-[#E3E3E3] overflow-y-auto lg:overflow-hidden">
      {/* Left: Station List & Rubric */}
      <div className="w-full lg:w-96 shrink-0 border-b lg:border-b-0 lg:border-r border-[#E0E2E5] dark:border-[#333537] flex flex-col bg-white dark:bg-[#1E1F20] lg:overflow-y-auto">
        <div className="p-4 border-b border-[#E0E2E5] dark:border-[#333537]">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D3E3FD] dark:bg-[#004A77] text-[#041E49] dark:text-[#C2E7FF] text-xs font-semibold mb-2">
            <Stethoscope className="w-3.5 h-3.5" />
            OSCE Patient Simulator
          </div>
          <h1 className="text-xl font-bold tracking-tight">Clinical Encounter Stations</h1>
          <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
            Practice standardized patient interviews and rubric checklists for clinical exams.
          </p>
        </div>

        <div className="p-4 space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-[#5F6368] dark:text-[#9AA0A6]">Select Station</h2>
          {stations.map((st) => (
            <button
              key={st.id}
              onClick={() => {
                setActiveStation(st);
                setMessages([{ role: "patient", text: `Hello doctor. ${st.scenario.slice(0, 80)}...` }]);
                setOrderedLabs([]);
                setCompletedSteps([]);
                setEvalSubmitted(false);
              }}
              className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                activeStation.id === st.id
                  ? "border-[#0B57D0] bg-[#D3E3FD]/20 dark:bg-[#004A77]/20 dark:border-[#A8C7FA]"
                  : "border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
              }`}
            >
              <span className="text-xs font-mono text-[#0B57D0] dark:text-[#A8C7FA]">{st.durationMinutes} min station</span>
              <h3 className="font-semibold text-sm mt-0.5">{st.title}</h3>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] line-clamp-2 mt-1">{st.scenario}</p>
            </button>
          ))}
        </div>

        {/* Rubric Checklist */}
        <div className="p-4 border-t border-[#E0E2E5] dark:border-[#333537] mt-auto">
          <h3 className="text-xs font-mono uppercase tracking-wider text-[#5F6368] dark:text-[#9AA0A6] mb-2 flex items-center justify-between">
            <span>Examiner Rubric</span>
            <span className="font-bold">{completedSteps.length} / {activeStation.steps.length}</span>
          </h3>
          <div className="space-y-2">
            {activeStation.steps.map((step, idx) => {
              const checked = completedSteps.includes(idx);
              return (
                <button
                  key={idx}
                  onClick={() => handleToggleStep(idx)}
                  className={`w-full text-left p-2.5 rounded-xl border text-xs flex items-start gap-2.5 transition-colors ${
                    checked
                      ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                      : "border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
                  }`}
                >
                  <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${checked ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400"}`} />
                  <span className="leading-snug">{step}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Patient Chat & Investigation Panel */}
      <div className="flex-1 flex flex-col min-h-0 bg-[#F8F9FA] dark:bg-[#131314]">
        {/* Station Banner */}
        <div className="p-4 bg-white dark:bg-[#1E1F20] border-b border-[#E0E2E5] dark:border-[#333537] flex items-center justify-between">
          <div>
            <span className="text-xs font-mono text-[#0B57D0] dark:text-[#A8C7FA]">Standardized Patient Encounter</span>
            <h2 className="text-lg font-bold">{activeStation.title}</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              <UserCheck className="w-3.5 h-3.5" /> Patient Active
            </span>
          </div>
        </div>

        {/* Clinical Scenario Context */}
        <div className="p-4 bg-[#F0F4F9] dark:bg-[#282A2C]/50 border-b border-[#E0E2E5] dark:border-[#333537] text-xs flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA] shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Case Prompt: </span>
            <span>{activeStation.scenario}</span>
          </div>
        </div>

        {/* Chat Feed */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${m.role === "doctor" ? "items-end" : "items-start"}`}
            >
              <span className="text-[10px] font-mono uppercase text-[#5F6368] dark:text-[#9AA0A6] mb-1 px-1">
                {m.role === "doctor" ? "You (Doctor)" : "Standardized Patient"}
              </span>
              <div
                className={`max-w-xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === "doctor"
                    ? "bg-[#0B57D0] text-white rounded-tr-sm shadow-sm"
                    : "bg-white dark:bg-[#1E1F20] border border-[#DDE3EA] dark:border-[#333537] rounded-tl-sm shadow-sm"
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
        </div>

        {/* Quick Investigations Bar */}
        <div className="p-3 bg-white dark:bg-[#1E1F20] border-t border-[#E0E2E5] dark:border-[#333537] flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono uppercase text-[#5F6368] dark:text-[#9AA0A6] mr-2">Order Labs:</span>
          {["12-Lead ECG", "Cardiac Troponin T", "Chest X-Ray", "ABG", "Full Blood Count", "U&E"].map((test) => {
            const ordered = orderedLabs.includes(test);
            return (
              <button
                key={test}
                onClick={() => handleOrderTest(test)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  ordered
                    ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700"
                    : "bg-[#F0F4F9] dark:bg-[#282A2C] hover:bg-[#E4EBF5] dark:hover:bg-[#333537] text-[#1F1F1F] dark:text-[#E3E3E3]"
                }`}
              >
                {ordered ? `✓ ${test} Result Ready` : `+ Order ${test}`}
              </button>
            );
          })}
        </div>

        {/* Input Form */}
        <form onSubmit={handleSendMessage} className="p-4 bg-white dark:bg-[#1E1F20] border-t border-[#E0E2E5] dark:border-[#333537] flex items-center gap-3">
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder="Ask history question, explain diagnosis, or give management plan..."
            className="flex-1 px-4 py-3 rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8F9FA] dark:bg-[#131314] text-sm focus:outline-none focus:ring-2 focus:ring-[#0B57D0]"
          />
          <button
            type="submit"
            className="p-3.5 rounded-2xl bg-[#0B57D0] hover:bg-[#0842a0] text-white transition-colors shadow-sm"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
