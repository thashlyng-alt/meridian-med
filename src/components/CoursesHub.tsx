import React, { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Activity,
  BarChart3,
  BookOpen,
  Box,
  CheckCircle2,
  Circle,
  Cloud,
  FolderKanban,
  Globe,
  Languages,
  Layers,
  Loader2,
  MessageSquare,
  Plus,
  Scale,
  Send,
  Sparkles,
  Stethoscope,
  Trash2,
  Volume2,
} from "lucide-react";
import {
  CloudDrivePicker,
  type CloudAiAction,
  type CloudPickedFile,
} from "./CloudDrivePicker";
import type {
  BodySystemId,
  ClinicalCase,
  CourseId,
  CourseResourceKind,
  CourseUpload,
  ExamTrack,
  SpecificTermPeriod,
  TermPeriod,
  UserProfile,
} from "../types";
import {
  COURSE_META,
  COURSE_RESOURCE_KINDS,
  INITIAL_LANGUAGE_PHRASES,
  INITIAL_OSCE_STATIONS,
  TERM_PERIODS,
} from "../data/seedData";
import { extractAnyFile } from "../utils/fileVault";
import { FileDropzone } from "./FileDropzone";

interface CoursesHubProps {
  profile: UserProfile;
  track: ExamTrack;
  uploads: CourseUpload[];
  cases: ClinicalCase[];
  onAddUpload: (u: Omit<CourseUpload, "id" | "addedAt">) => void;
  onDeleteUpload: (id: string) => void;
  onAddCases: (newCases: ClinicalCase[]) => void;
  onOpenCaseInNotebook: (clinicalCase: ClinicalCase) => void;
  onOpenInAtlas: (payload: {
    id: string;
    title: string;
    text: string;
    systemTag?: BodySystemId;
  }) => void;
  onSaveCardsToRecall: (
    title: string,
    specialty: string,
    cards: Array<{
      front: string;
      back: string;
      clinicalPearl: string;
      highYieldTag: string;
    }>
  ) => void;
}

interface CourseQuizResult {
  mode: "quiz";
  title: string;
  questions: Array<{
    stem: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

interface CourseBriefResult {
  mode: "brief";
  title: string;
  summary: string;
  keyCheckpoints: string[];
  practicalTips: string[];
}

interface OsceTurn {
  role: "student" | "patient";
  text: string;
  translation?: string;
  examinerTip?: string;
  suggestedNextPhrase?: string;
}

const PHRASE_CATEGORIES = [
  "all",
  "Greeting & Rapport",
  "Pain & Symptoms",
  "TB / Respiratory",
  "Exam & Consent",
] as const;

const BADR_ETHICS_CHECKLIST = [
  {
    id: "eth-1",
    title: "Children's Act 38 of 2005 (Consent >= 12 yrs)",
    rule: "Assess sufficient maturity & mental capacity; independent consent allowed for medical treatment, HIV test, and contraception; surgery requires guardian assent + child assent.",
  },
  {
    id: "eth-2",
    title: "HPCSA Confidentiality & Exceptions",
    rule: "Protect privacy (including HIV/STI status) unless explicit consent, statutory Notifiable Medical Condition, imminent harm to an identifiable third party, or court order.",
  },
  {
    id: "eth-3",
    title: "Capacity & Refusal of Treatment",
    rule: "4 pillars: Understand, Retain, Weigh risks/benefits, Communicate choice. A capacitated adult may refuse even life-saving care once fully informed.",
  },
];

export const CoursesHub: React.FC<CoursesHubProps> = ({
  profile,
  track,
  uploads,
  cases,
  onAddUpload,
  onDeleteUpload,
  onAddCases,
  onOpenCaseInNotebook,
  onOpenInAtlas,
  onSaveCardsToRecall,
}) => {
  const [activeCourse, setActiveCourse] = useState<CourseId>("ihs");
  const [termFilter, setTermFilter] = useState<TermPeriod>("all");
  const [kindFilter, setKindFilter] = useState<CourseResourceKind | "all">(
    "all"
  );
  const [deselectedIds, setDeselectedIds] = useState<Record<string, boolean>>(
    {}
  );

  // Upload form & Cloud Picker
  const [showUploadBox, setShowUploadBox] = useState(false);
  const [showCloudPicker, setShowCloudPicker] = useState(false);
  const [upTitle, setUpTitle] = useState("");
  const [upKind, setUpKind] = useState<CourseResourceKind>("lecture_notes");
  const [upTerm, setUpTerm] = useState<SpecificTermPeriod>("term1");
  const [upContent, setUpContent] = useState("");
  const [fileReading, setFileReading] = useState(false);

  // Course Studio AI (Quiz / Brief / Flashcards / Sort Into Cases)
  const [studioLoading, setStudioLoading] = useState(false);
  const [sortingCases, setSortingCases] = useState(false);
  const [sortToast, setSortToast] = useState<string | null>(null);
  const [studioResult, setStudioResult] = useState<
    CourseQuizResult | CourseBriefResult | null
  >(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [studioError, setStudioError] = useState<string | null>(null);

  // IHS 2x2 Epidemiology Calculator State
  const [tp, setTp] = useState(85);
  const [fp, setFp] = useState(15);
  const [fn, setFn] = useState(10);
  const [tn, setTn] = useState(890);

  // OSCE Checklist State (BaDR Clinical / Family / Core)
  const [selectedStationId, setSelectedStationId] = useState(
    INITIAL_OSCE_STATIONS[0].id
  );
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  // Language Phrase Filter (isiXhosa / Afrikaans)
  const [phraseSearch, setPhraseSearch] = useState("");
  const [phraseCat, setPhraseCat] = useState<string>("all");

  // Simulated Patient / Examiner Chat
  const [osceHistory, setOsceHistory] = useState<OsceTurn[]>([]);
  const [osceInput, setOsceInput] = useState("");
  const [osceLoading, setOsceLoading] = useState(false);

  const courseMeta = COURSE_META[activeCourse];

  const allUploadsForCourse = useMemo(
    () => uploads.filter((u) => u.courseId === activeCourse),
    [uploads, activeCourse]
  );

  const courseUploads = useMemo(() => {
    return allUploadsForCourse.filter((u) => {
      const uTerm = u.termPeriod || "term1";
      const uKind = u.kind || "lecture_notes";
      if (termFilter !== "all" && uTerm !== termFilter) return false;
      if (kindFilter !== "all" && uKind !== kindFilter) return false;
      return true;
    });
  }, [allUploadsForCourse, termFilter, kindFilter]);

  const activeCourseUploads = useMemo(
    () => courseUploads.filter((u) => !deselectedIds[u.id]),
    [courseUploads, deselectedIds]
  );

  const courseCases = useMemo(() => {
    return cases.filter((c) => {
      if (c.courseId !== activeCourse) return false;
      if (termFilter !== "all" && c.termPeriod && c.termPeriod !== termFilter) {
        return false;
      }
      return true;
    });
  }, [cases, activeCourse, termFilter]);

  // Epi metrics
  const epiStats = useMemo(() => {
    const sens = tp + fn > 0 ? (tp / (tp + fn)) * 100 : 0;
    const spec = tn + fp > 0 ? (tn / (tn + fp)) * 100 : 0;
    const ppv = tp + fp > 0 ? (tp / (tp + fp)) * 100 : 0;
    const npv = tn + fn > 0 ? (tn / (tn + fn)) * 100 : 0;
    const total = tp + fp + fn + tn;
    const prev = total > 0 ? ((tp + fn) / total) * 100 : 0;
    const lrPos = 100 - spec > 0 ? sens / (100 - spec) : 0;
    const oddsRatio = fp * fn > 0 ? (tp * tn) / (fp * fn) : 0;
    return { sens, spec, ppv, npv, prev, lrPos, oddsRatio };
  }, [tp, fp, fn, tn]);

  const filteredPhrases = useMemo(() => {
    if (activeCourse !== "badr_isixhosa" && activeCourse !== "badr_afrikaans") {
      return [];
    }
    const targetLang =
      activeCourse === "badr_isixhosa" ? "isixhosa" : "afrikaans";
    return INITIAL_LANGUAGE_PHRASES.filter((p) => {
      if (p.language !== targetLang) return false;
      if (phraseCat !== "all" && p.category !== phraseCat) return false;
      if (!phraseSearch.trim()) return true;
      const q = phraseSearch.toLowerCase();
      return (
        p.phrase.toLowerCase().includes(q) ||
        p.english.toLowerCase().includes(q)
      );
    });
  }, [activeCourse, phraseCat, phraseSearch]);

  const visibleStations = useMemo(() => {
    if (activeCourse === "badr_family") {
      return INITIAL_OSCE_STATIONS.filter((s) => s.courseId === "badr_family");
    }
    if (activeCourse === "badr_clinical") {
      return INITIAL_OSCE_STATIONS.filter(
        (s) => s.courseId === "badr_clinical"
      );
    }
    return INITIAL_OSCE_STATIONS;
  }, [activeCourse]);

  const activeStation =
    visibleStations.find((s) => s.id === selectedStationId) ||
    visibleStations[0];

  const handleCourseChange = (cid: CourseId) => {
    setActiveCourse(cid);
    setKindFilter("all");
    setStudioResult(null);
    setStudioError(null);
    setOsceHistory([]);
    setPhraseCat("all");
    setPhraseSearch("");
    setSortToast(null);
    const firstStation = INITIAL_OSCE_STATIONS.find((s) => s.courseId === cid);
    if (firstStation) setSelectedStationId(firstStation.id);
  };

  const handleToggleSelectUpload = (id: string) => {
    setDeselectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCourseFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    setFileReading(true);
    try {
      const parsed = await Promise.all(
        files.map((file) => extractAnyFile(file, { maxPdfPages: 50 }))
      );
      if (parsed.length === 1) {
        setUpTitle((prev) => prev.trim() || parsed[0].title);
        setUpContent((parsed[0].fullText || parsed[0].previewText).slice(0, 24000));
      } else {
        setUpTitle(
          (prev) =>
            prev.trim() || `${parsed[0].title} (+${parsed.length - 1} files)`
        );
        const combined = parsed
          .map((item) => `=== ${item.fileName} ===\n${item.fullText || item.previewText}`)
          .join("\n\n");
        setUpContent(combined.slice(0, 24000));
      }
    } finally {
      setFileReading(false);
    }
  };

  const handleSaveUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!upTitle.trim() || !upContent.trim()) return;
    onAddUpload({
      courseId: activeCourse,
      kind: upKind,
      termPeriod: upTerm,
      title: upTitle.trim(),
      content: upContent.trim(),
    });
    setUpTitle("");
    setUpContent("");
    setShowUploadBox(false);
  };

  const handleRunCourseStudio = async (
    mode: "quiz" | "brief",
    overrideText?: string
  ) => {
    setStudioLoading(true);
    setStudioError(null);
    setQuizAnswers({});
    const notesText =
      overrideText ||
      activeCourseUploads
        .map(
          (u) =>
            `### ${u.title} [${u.kind || "notes"} · ${u.termPeriod || "term1"}]\n${u.content}`
        )
        .join("\n\n");

    try {
      const resp = await fetch("/api/ai/course-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: activeCourse,
          courseTitle: courseMeta.title,
          termPeriod: termFilter,
          notesText:
            notesText || `${courseMeta.title}: ${courseMeta.subtitle}`,
          mode,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Unable to run course AI.");
      setStudioResult(data);
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : "Failed to generate course module."
      );
    } finally {
      setStudioLoading(false);
    }
  };

  const handleSendCourseToRecall = async (overrideText?: string) => {
    setStudioLoading(true);
    setStudioError(null);
    const notesText =
      overrideText ||
      activeCourseUploads.map((u) => `${u.title}\n${u.content}`).join("\n\n");
    try {
      const resp = await fetch("/api/ai/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicOrNotes:
            notesText || `${courseMeta.title}: ${courseMeta.subtitle}`,
          track,
          count: 5,
        }),
      });
      const data = await resp.json();
      if (resp.ok && Array.isArray(data.cards)) {
        onSaveCardsToRecall(
          data.deckTitle || `${courseMeta.shortTitle} Recall`,
          courseMeta.shortTitle,
          data.cards
        );
      }
    } finally {
      setStudioLoading(false);
    }
  };

  const handleSortCourseIntoCases = async (overrideUploads?: Array<{ title: string; content: string; kind?: string; termPeriod?: SpecificTermPeriod }>) => {
    const sourceItems =
      overrideUploads && overrideUploads.length > 0
        ? overrideUploads
        : activeCourseUploads;
    if (sourceItems.length === 0) {
      setStudioError(
        `Select or upload lecture notes or LOs in ${courseMeta.shortTitle} first.`
      );
      return;
    }
    setSortingCases(true);
    setStudioError(null);
    setSortToast(null);

    const slidesText = sourceItems
      .filter((u) => (u.kind || "lecture_notes") !== "learning_objectives")
      .map((u) => `=== ${u.title} ===\n${u.content}`)
      .join("\n\n");
    const objectivesText = sourceItems
      .filter((u) => u.kind === "learning_objectives")
      .map((u) => `=== ${u.title} ===\n${u.content}`)
      .join("\n\n");

    const fallbackAll = sourceItems
      .map((u) => `=== ${u.title} ===\n${u.content}`)
      .join("\n\n");

    const assignedTerm: SpecificTermPeriod =
      termFilter === "all"
        ? sourceItems[0]?.termPeriod || "term1"
        : termFilter;

    try {
      const resp = await fetch("/api/ai/sort-cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slidesText: (slidesText || fallbackAll).slice(0, 14000),
          objectivesText: objectivesText.slice(0, 8000),
          track,
          courseId: activeCourse,
          termPeriod: assignedTerm,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to sort cases.");

      const now = Date.now();
      const validSystems = new Set([
        "cardiovascular",
        "respiratory",
        "nervous",
        "digestive",
        "renal",
        "skeletal",
        "muscular",
        "lymphatic",
        "integumentary",
      ]);

      const formatted: ClinicalCase[] = (data.cases || []).map(
        (
          raw: {
            title: string;
            blockWeek: string;
            systemTag: string;
            priority: string;
            patientVignette: string;
            learningObjectives: string[];
            slideSummaries: string[];
            teachingPlan: string;
            examPrepStrategy: string;
            ambossPearls: string[];
            uctContext: string;
          },
          idx: number
        ) => ({
          id: `case-cu-${now}-${idx}`,
          title: raw.title,
          blockWeek: `${courseMeta.shortTitle} · ${TERM_PERIODS.find((t) => t.id === assignedTerm)?.short || "Block"}`,
          systemTag: validSystems.has(raw.systemTag)
            ? (raw.systemTag as Exclude<BodySystemId, "all">)
            : "cardiovascular",
          courseId: activeCourse,
          termPeriod: assignedTerm,
          priority:
            raw.priority === "high" ||
            raw.priority === "medium" ||
            raw.priority === "standard"
              ? raw.priority
              : "high",
          patientVignette: raw.patientVignette,
          learningObjectives: (raw.learningObjectives || []).map((t, oi) => ({
            id: `obj-cu-${now}-${idx}-${oi}`,
            text: t,
            mastered: false,
          })),
          slideSummaries: raw.slideSummaries || [],
          teachingPlan: raw.teachingPlan || "",
          examPrepStrategy: raw.examPrepStrategy || "",
          ambossPearls: raw.ambossPearls || [],
          uctContext: raw.uctContext || "",
          createdAt: now + idx,
        })
      );

      if (formatted.length > 0) {
        onAddCases(formatted);
        setSortToast(
          `Sorted ${formatted.length} ${courseMeta.shortTitle} cases into ${TERM_PERIODS.find((t) => t.id === assignedTerm)?.short} & Cases Bank!`
        );
      }
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : "Could not sort course materials."
      );
    } finally {
      setSortingCases(false);
    }
  };

  const handleSendOsceMessage = async (
    e?: React.FormEvent,
    presetMsg?: string
  ) => {
    e?.preventDefault();
    const msg = (presetMsg ?? osceInput).trim();
    if (!msg || osceLoading) return;

    const nextHistory: OsceTurn[] = [
      ...osceHistory,
      { role: "student", text: msg },
    ];
    setOsceHistory(nextHistory);
    if (!presetMsg) setOsceInput("");
    setOsceLoading(true);

    try {
      const resp = await fetch("/api/ai/badr-osce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: activeCourse,
          stationTitle:
            activeCourse === "badr_isixhosa"
              ? "Clinical isiXhosa Consultation (UCT BaDR)"
              : activeCourse === "badr_afrikaans"
              ? "Clinical Afrikaans Consultation (UCT BaDR)"
              : activeCourse === "ihs"
              ? "IHS District Health & Epidemiology Viva"
              : activeCourse === "badr_core"
              ? "BaDR Bioethics, HPCSA & Professionalism Viva"
              : activeStation?.title || courseMeta.title,
          studentMessage: msg,
          history: nextHistory.map((h) => ({
            role: h.role,
            content: h.text,
          })),
          uploadedNotes: activeCourseUploads
            .map((u) => u.content)
            .join("\n")
            .slice(0, 3500),
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "OSCE tutor failed.");
      setOsceHistory((prev) => [
        ...prev,
        {
          role: "patient",
          text: data.patientReply,
          translation: data.translation,
          examinerTip: data.examinerTip,
          suggestedNextPhrase: data.suggestedNextPhrase,
        },
      ]);
    } catch {
      setOsceHistory((prev) => [
        ...prev,
        {
          role: "patient",
          text: "Could not reach simulated consultation engine. Please try again.",
        },
      ]);
    } finally {
      setOsceLoading(false);
    }
  };

  const speakPhrase = (text: string, langCode: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langCode;
    utter.rate = 0.88;
    window.speechSynthesis.speak(utter);
  };

  const courseOrder: CourseId[] = [
    "ihs",
    "badr_core",
    "badr_clinical",
    "badr_family",
    "badr_isixhosa",
    "badr_afrikaans",
  ];

  const renderCourseIcon = (cid: CourseId) => {
    if (cid === "ihs") return <BarChart3 className="w-4 h-4" />;
    if (cid === "badr_core") return <Scale className="w-4 h-4" />;
    if (cid === "badr_clinical") return <Stethoscope className="w-4 h-4" />;
    if (cid === "badr_family") return <Activity className="w-4 h-4" />;
    if (cid === "badr_isixhosa") return <Languages className="w-4 h-4" />;
    return <Globe className="w-4 h-4" />;
  };

  const kindLabel = (k?: CourseResourceKind) =>
    COURSE_RESOURCE_KINDS.find((x) => x.id === (k || "lecture_notes"))?.short ||
    "Lecture Notes";

  const termLabel = (t?: SpecificTermPeriod) =>
    TERM_PERIODS.find((x) => x.id === (t || "term1"))?.short || "Term 1";

  return (
    <div className="flex-1 overflow-y-auto bg-[#F8FAFD] dark:bg-[#131314] px-4 sm:px-8 py-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Unified Main Courses Directory Strip */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA]">
                UCT MBChB Unified Course Hub · Everything In Its Place
              </p>
              <h1 className="font-display text-2xl font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
                {courseMeta.title}
              </h1>
              <p className="text-xs sm:text-sm text-[#444746] dark:text-[#C4C7C5]">
                {courseMeta.subtitle}
              </p>
            </div>
          </div>

          {/* All 6 Main Courses in One Clean Row/Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {courseOrder.map((cid) => {
              const meta = COURSE_META[cid];
              const active = activeCourse === cid;
              const upCount = uploads.filter((u) => u.courseId === cid).length;
              const caseCount = cases.filter((c) => c.courseId === cid).length;
              return (
                <button
                  key={cid}
                  onClick={() => handleCourseChange(cid)}
                  className={`text-left p-3 rounded-2xl border transition-all space-y-1.5 ${
                    active
                      ? "bg-[#0B57D0] dark:bg-[#A8C7FA] border-transparent text-white dark:text-[#041E49] shadow-sm"
                      : "bg-white dark:bg-[#1E1F20] border-[#DDE3EA] dark:border-[#333537] text-[#1F1F1F] dark:text-[#E3E3E3] hover:border-[#0B57D0]/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    {renderCourseIcon(cid)}
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        active
                          ? "text-white/85 dark:text-[#041E49]/80"
                          : "text-[#5F6368] dark:text-[#9AA0A6]"
                      }`}
                    >
                      {upCount} files · {caseCount} cases
                    </span>
                  </div>
                  <p className="font-display text-xs font-semibold leading-tight truncate">
                    {meta.shortTitle}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Term / Exam Period Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DDE3EA] dark:border-[#333537]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[#5F6368] dark:text-[#9AA0A6] mr-1">
                Term / Exam Period:
              </span>
              <button
                onClick={() => setTermFilter("all")}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  termFilter === "all"
                    ? "bg-[#D3E3FD] dark:bg-[#004A77] text-[#041E49] dark:text-[#C2E7FF]"
                    : "bg-white dark:bg-[#1E1F20] border border-[#DDE3EA] dark:border-[#333537] text-[#444746] dark:text-[#C4C7C5]"
                }`}
              >
                All Terms
              </button>
              {TERM_PERIODS.map((tpItem) => (
                <button
                  key={tpItem.id}
                  onClick={() => setTermFilter(tpItem.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    termFilter === tpItem.id
                      ? "bg-[#D3E3FD] dark:bg-[#004A77] text-[#041E49] dark:text-[#C2E7FF]"
                      : "bg-white dark:bg-[#1E1F20] border border-[#DDE3EA] dark:border-[#333537] text-[#444746] dark:text-[#C4C7C5]"
                  }`}
                >
                  {tpItem.short}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Main Two-Column Hub */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 5 cols: Organized Course Vault + AI Prep / Auto-Sorter */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold">
                    {courseMeta.shortTitle} Resource Vault
                  </h2>
                  <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                    {activeCourseUploads.length} of {courseUploads.length} selected
                    {termFilter !== "all"
                      ? ` · ${TERM_PERIODS.find((t) => t.id === termFilter)?.short}`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowCloudPicker(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA] hover:bg-[#E8F0FE] dark:hover:bg-[#232D42] whitespace-nowrap"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    Cloud Drive
                  </button>
                  <button
                    onClick={() => {
                      if (termFilter !== "all") setUpTerm(termFilter);
                      setShowUploadBox((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-xs font-medium text-white dark:text-[#041E49] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Upload Notes / LOs
                  </button>
                </div>
              </div>

              {/* Resource Kind Sub-Filter */}
              <div className="flex flex-wrap gap-1">
                <button
                  onClick={() => setKindFilter("all")}
                  className={`px-2 py-1 rounded-lg text-[11px] font-medium ${
                    kindFilter === "all"
                      ? "bg-[#F0F4F9] dark:bg-[#282A2C] text-[#0B57D0] dark:text-[#A8C7FA]"
                      : "text-[#5F6368] dark:text-[#9AA0A6]"
                  }`}
                >
                  All
                </button>
                {COURSE_RESOURCE_KINDS.map((rk) => (
                  <button
                    key={rk.id}
                    onClick={() => setKindFilter(rk.id)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium ${
                      kindFilter === rk.id
                        ? "bg-[#F0F4F9] dark:bg-[#282A2C] text-[#0B57D0] dark:text-[#A8C7FA]"
                        : "text-[#5F6368] dark:text-[#9AA0A6]"
                    }`}
                  >
                    {rk.short}
                  </button>
                ))}
              </div>

              {showUploadBox && (
                <form
                  onSubmit={handleSaveUpload}
                  className="p-3.5 rounded-2xl bg-[#F8FAFD] dark:bg-[#18191B] border border-[#DDE3EA] dark:border-[#333537] space-y-2.5"
                >
                  <span className="text-xs font-semibold block">
                    Save to {courseMeta.shortTitle}
                  </span>

                  <FileDropzone
                    compact
                    multiple
                    isBusy={fileReading}
                    busyLabel="Extracting uploaded file..."
                    title="Drop any file here or click to upload (PDF, DOCX, PPTX, TXT, Images...)"
                    onFilesSelected={handleCourseFilesSelected}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="Material type"
                      value={upKind}
                      onChange={(e) =>
                        setUpKind(e.target.value as CourseResourceKind)
                      }
                      className="px-2 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] text-[11px]"
                    >
                      {COURSE_RESOURCE_KINDS.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.short}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Term or Exam Period"
                      value={upTerm}
                      onChange={(e) =>
                        setUpTerm(e.target.value as SpecificTermPeriod)
                      }
                      className="px-2 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] text-[11px]"
                    >
                      {TERM_PERIODS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.short}
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    required
                    value={upTitle}
                    onChange={(e) => setUpTitle(e.target.value)}
                    placeholder="Title (e.g., Week 4 LOs or OSCE Guide)"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] text-xs"
                  />
                  <textarea
                    rows={4}
                    required
                    value={upContent}
                    onChange={(e) => setUpContent(e.target.value)}
                    placeholder={`Paste ${courseMeta.shortTitle} lecture notes, learning objectives, cases, or guidelines...`}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#131314] text-xs leading-relaxed"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowUploadBox(false)}
                      className="px-3 py-1 text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-medium"
                    >
                      Save to Vault
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {courseUploads.length === 0 ? (
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] py-3">
                    No {kindFilter === "all" ? "materials" : kindLabel(kindFilter)} found for{" "}
                    {courseMeta.shortTitle}
                    {termFilter !== "all"
                      ? ` in ${TERM_PERIODS.find((t) => t.id === termFilter)?.short}`
                      : ""}
                    . Click Upload Notes / LOs above to add yours!
                  </p>
                ) : (
                  courseUploads.map((u) => {
                    const isSelected = !deselectedIds[u.id];
                    return (
                      <div
                        key={u.id}
                        onClick={() => handleToggleSelectUpload(u.id)}
                        className={`group p-3 rounded-xl border cursor-pointer transition-colors space-y-1.5 ${
                          isSelected
                            ? "bg-[#F0F4F9] dark:bg-[#282A2C] border-[#CBD5E1] dark:border-[#3C4043]"
                            : "bg-[#F8FAFD] dark:bg-[#18191B] border-[#E9EEF6] dark:border-[#282A2C] opacity-70"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            {isSelected ? (
                              <CheckCircle2 className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA] shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-4 h-4 text-[#80868B] shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate">
                                {u.title}
                              </p>
                              <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                                {kindLabel(u.kind)} · {termLabel(u.termPeriod)} ·{" "}
                                <span className="font-mono">{u.content.length}c</span>
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteUpload(u.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 text-[#5F6368] hover:text-red-600 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div
                          className="flex items-center gap-2 pl-6"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onOpenInAtlas({
                                id: u.id,
                                title: u.title,
                                text: `${u.title}\n${u.content}`,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[10px] font-medium text-[#0B57D0] dark:text-[#A8C7FA] hover:underline"
                          >
                            <Box className="w-3 h-3" />
                            3D Atlas
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Action Buttons for Course Notes */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E9EEF6] dark:border-[#282A2C]">
                <button
                  onClick={() => handleRunCourseStudio("quiz")}
                  disabled={studioLoading || sortingCases}
                  className="py-2 px-2.5 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Test Me
                </button>
                <button
                  onClick={() => handleRunCourseStudio("brief")}
                  disabled={studioLoading || sortingCases}
                  className="py-2 px-2.5 rounded-xl bg-[#F0F4F9] dark:bg-[#282A2C] text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                  Prep Brief
                </button>
                <button
                  onClick={() => void handleSendCourseToRecall()}
                  disabled={studioLoading || sortingCases}
                  className="py-2 px-2.5 rounded-xl bg-[#F0F4F9] dark:bg-[#282A2C] text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <Layers className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
                  Flashcards
                </button>
                <button
                  onClick={() => void handleSortCourseIntoCases()}
                  disabled={studioLoading || sortingCases}
                  className="py-2 px-2.5 rounded-xl bg-[#D3E3FD] dark:bg-[#004A77] text-[#041E49] dark:text-[#C2E7FF] text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {sortingCases ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FolderKanban className="w-3.5 h-3.5" />
                  )}
                  Sort Into Cases
                </button>
              </div>

              {sortToast && (
                <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/35 px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800">
                  {sortToast}
                </p>
              )}
            </div>

            {/* Generated Quiz / Prep Brief Panel */}
            {(studioLoading || studioError || studioResult) && (
              <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 space-y-3">
                {studioLoading ? (
                  <div className="py-8 flex flex-col items-center gap-2 text-xs text-[#5F6368]">
                    <Loader2 className="w-5 h-5 animate-spin text-[#0B57D0]" />
                    <span>Building {courseMeta.shortTitle} assessment...</span>
                  </div>
                ) : studioError ? (
                  <p className="text-xs text-red-600">{studioError}</p>
                ) : studioResult?.mode === "quiz" ? (
                  <div className="space-y-3">
                    <h3 className="font-display text-sm font-semibold">
                      {studioResult.title}
                    </h3>
                    {studioResult.questions.map((q, qIdx) => {
                      const chosen = quizAnswers[qIdx];
                      return (
                        <div
                          key={qIdx}
                          className="p-3 rounded-xl bg-[#F8FAFD] dark:bg-[#18191B] border border-[#E9EEF6] dark:border-[#282A2C] space-y-2"
                        >
                          <p className="text-xs font-medium leading-relaxed">
                            {qIdx + 1}. {q.stem}
                          </p>
                          <div className="space-y-1">
                            {q.options.map((opt, oIdx) => {
                              const picked = chosen === oIdx;
                              const correct = q.correctIndex === oIdx;
                              let cls =
                                "bg-white dark:bg-[#131314] border-[#DDE3EA] dark:border-[#333537]";
                              if (chosen !== undefined) {
                                if (correct)
                                  cls =
                                    "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-200";
                                else if (picked)
                                  cls =
                                    "bg-red-50 dark:bg-red-950/40 border-red-400 text-red-700 dark:text-red-300";
                              }
                              return (
                                <button
                                  key={oIdx}
                                  onClick={() =>
                                    setQuizAnswers((p) => ({
                                      ...p,
                                      [qIdx]: oIdx,
                                    }))
                                  }
                                  className={`w-full text-left px-3 py-1.5 rounded-lg border text-xs ${cls}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {chosen !== undefined && (
                            <p className="text-[11px] text-[#444746] dark:text-[#C4C7C5]">
                              {q.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : studioResult?.mode === "brief" ? (
                  <div className="space-y-3">
                    <h3 className="font-display text-sm font-semibold">
                      {studioResult.title}
                    </h3>
                    <p className="text-xs text-[#444746] dark:text-[#C4C7C5] leading-relaxed">
                      {studioResult.summary}
                    </p>
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
                        Key Examiner Checkpoints
                      </p>
                      <ul className="list-disc pl-4 text-xs space-y-1">
                        {studioResult.keyCheckpoints.map((k, i) => (
                          <li key={i}>{k}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        Practical / Clinic Tips
                      </p>
                      <ul className="list-disc pl-4 text-xs space-y-1">
                        {studioResult.practicalTips.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* RIGHT 7 cols: Course Cases for Term + Interactive Practical Lab + Roleplay */}
          <div className="lg:col-span-7 space-y-5">
            {/* Course-Relevant Cases Card */}
            <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold">
                    {courseMeta.shortTitle} Cases
                    {termFilter !== "all"
                      ? ` · ${TERM_PERIODS.find((t) => t.id === termFilter)?.short}`
                      : ""}
                  </h2>
                  <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                    Jump straight into Notebook Synthesis, Case-Tailored 3D Anatomy, or Histology Microscope
                  </p>
                </div>
                <span className="font-mono text-xs text-[#0B57D0] dark:text-[#A8C7FA]">
                  {courseCases.length} linked
                </span>
              </div>

              {courseCases.length === 0 ? (
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] py-2">
                  No cases tagged to {courseMeta.shortTitle}
                  {termFilter !== "all"
                    ? ` for ${TERM_PERIODS.find((t) => t.id === termFilter)?.short}`
                    : ""}{" "}
                  yet. Select notes in the vault and click &ldquo;Sort Into Cases&rdquo;!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {courseCases.map((c) => {
                    const done = c.learningObjectives.filter(
                      (o) => o.mastered
                    ).length;
                    const total = c.learningObjectives.length;
                    return (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-xl bg-[#F8FAFD] dark:bg-[#18191B] border border-[#E9EEF6] dark:border-[#282A2C] space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                              {c.blockWeek} · {termLabel(c.termPeriod)}
                            </p>
                            <h3 className="font-display text-sm font-semibold">
                              {c.title}
                            </h3>
                          </div>
                          <span className="font-mono text-[11px] text-[#0B57D0] dark:text-[#A8C7FA]">
                            {done}/{total} LOs
                          </span>
                        </div>

                        <p className="text-xs text-[#444746] dark:text-[#C4C7C5] line-clamp-2">
                          {c.patientVignette}
                        </p>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <button
                            onClick={() => onOpenCaseInNotebook(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-[11px] font-medium"
                          >
                            <BookOpen className="w-3 h-3" />
                            Study in Notebook
                          </button>
                          <button
                            onClick={() =>
                              onOpenInAtlas({
                                id: c.id,
                                title: c.title,
                                systemTag: c.systemTag,
                                text: `${c.title}\n${c.patientVignette}\nLOs:\n${c.learningObjectives.map((o) => o.text).join("\n")}\nSlides:\n${c.slideSummaries.join("\n")}`,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F0F4F9] dark:bg-[#282A2C] text-[11px] font-medium text-[#0B57D0] dark:text-[#A8C7FA]"
                          >
                            <Box className="w-3 h-3" />
                            Tailor 3D Atlas
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 1. IHS: Interactive 2x2 Epidemiology & Biostats Sandbox */}
            {activeCourse === "ihs" && (
              <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold">
                      2×2 Epidemiology & Screening Calculator
                    </h2>
                    <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                      Test how disease prevalence shifts PPV & NPV vs. fixed Sensitivity & Specificity
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => {
                        setTp(92);
                        setFp(12);
                        setFn(8);
                        setTn(888);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#F0F4F9] dark:bg-[#282A2C] text-[11px] font-medium"
                    >
                      SA TB Clinic (10% Prev)
                    </button>
                    <button
                      onClick={() => {
                        setTp(9);
                        setFp(49);
                        setFn(1);
                        setTn(941);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#F0F4F9] dark:bg-[#282A2C] text-[11px] font-medium"
                    >
                      Community Screen (1% Prev)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "True Positive (TP)", val: tp, set: setTp, max: 500 },
                    { label: "False Positive (FP)", val: fp, set: setFp, max: 500 },
                    { label: "False Negative (FN)", val: fn, set: setFn, max: 500 },
                    { label: "True Negative (TN)", val: tn, set: setTn, max: 1500 },
                  ].map((cell) => (
                    <div
                      key={cell.label}
                      className="p-3 rounded-xl bg-[#F8FAFD] dark:bg-[#18191B] border border-[#E9EEF6] dark:border-[#282A2C] space-y-1.5"
                    >
                      <span className="text-[11px] font-medium text-[#5F6368] dark:text-[#9AA0A6] block">
                        {cell.label}
                      </span>
                      <span className="font-mono tabular-nums text-lg font-semibold block">
                        {cell.val}
                      </span>
                      <input
                        type="range"
                        min={1}
                        max={cell.max}
                        value={cell.val}
                        onChange={(e) => cell.set(Number(e.target.value))}
                        className="w-full accent-[#0B57D0]"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                  {[
                    {
                      label: "Sensitivity (TP/[TP+FN])",
                      val: `${epiStats.sens.toFixed(1)}%`,
                      hint: "SnOUT: Rules OUT when negative",
                    },
                    {
                      label: "Specificity (TN/[TN+FP])",
                      val: `${epiStats.spec.toFixed(1)}%`,
                      hint: "SpIN: Rules IN when positive",
                    },
                    {
                      label: "PPV (Post-Test +)",
                      val: `${epiStats.ppv.toFixed(1)}%`,
                      hint: "Rises with higher prevalence",
                    },
                    {
                      label: "NPV (Post-Test -)",
                      val: `${epiStats.npv.toFixed(1)}%`,
                      hint: "Rises with lower prevalence",
                    },
                    {
                      label: "Likelihood Ratio (+)",
                      val: epiStats.lrPos.toFixed(2),
                      hint: "Sens / (1 - Spec)",
                    },
                    {
                      label: "Odds Ratio / Prev",
                      val: `${epiStats.oddsRatio.toFixed(1)} · ${epiStats.prev.toFixed(1)}%`,
                      hint: "(TP×TN)/(FP×FN) & Prev%",
                    },
                  ].map((m) => (
                    <div
                      key={m.label}
                      className="p-3 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314]"
                    >
                      <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                        {m.label}
                      </p>
                      <p className="font-mono tabular-nums text-base font-semibold text-[#0B57D0] dark:text-[#A8C7FA] mt-0.5">
                        {m.val}
                      </p>
                      <p className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6]">
                        {m.hint}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 1B. BaDR Core: Bioethics & HPCSA Law Quick Anchors */}
            {activeCourse === "badr_core" && (
              <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 space-y-3">
                <div>
                  <h2 className="font-display text-base font-semibold">
                    UCT BaDR Bioethics & HPCSA Decision Anchors
                  </h2>
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    Drill core South African medical law & reflection rubrics, or practice a bioethics viva below
                  </p>
                </div>
                <div className="space-y-2">
                  {BADR_ETHICS_CHECKLIST.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-[#F8FAFD] dark:bg-[#18191B] border border-[#E9EEF6] dark:border-[#282A2C] space-y-1"
                    >
                      <p className="text-xs font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#444746] dark:text-[#C4C7C5] leading-relaxed">
                        {item.rule}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 2. BaDR Clinical Skills & Family Med: Interactive OSCE Checklists */}
            {(activeCourse === "badr_clinical" ||
              activeCourse === "badr_family") &&
              activeStation && (
                <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-medium text-[#0B57D0] dark:text-[#A8C7FA]">
                        UCT OSCE Station Rubric ({activeStation.durationMinutes} min)
                      </span>
                      <h2 className="font-display text-base font-semibold">
                        {activeStation.title}
                      </h2>
                    </div>

                    <div className="flex gap-1.5">
                      {visibleStations.map((st) => (
                        <button
                          key={st.id}
                          onClick={() => setSelectedStationId(st.id)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium ${
                            st.id === activeStation.id
                              ? "bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49]"
                              : "bg-[#F0F4F9] dark:bg-[#282A2C]"
                          }`}
                        >
                          {st.title.split(" (")[0]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <p className="text-xs text-[#444746] dark:text-[#C4C7C5] p-3 rounded-xl bg-[#F8FAFD] dark:bg-[#18191B] border border-[#E9EEF6] dark:border-[#282A2C]">
                    <strong className="font-medium text-[#1F1F1F] dark:text-[#E3E3E3]">
                      Candidate Brief:{" "}
                    </strong>
                    {activeStation.scenario}
                  </p>

                  <div className="space-y-2">
                    {activeStation.steps.map((step, idx) => {
                      const key = `${activeStation.id}-${idx}`;
                      const done = !!checkedSteps[key];
                      return (
                        <button
                          key={key}
                          onClick={() =>
                            setCheckedSteps((p) => ({ ...p, [key]: !p[key] }))
                          }
                          className={`w-full text-left p-2.5 rounded-xl border flex items-start gap-2.5 text-xs transition-colors ${
                            done
                              ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-400"
                              : "bg-white dark:bg-[#131314] border-[#E9EEF6] dark:border-[#282A2C]"
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-[#80868B] shrink-0 mt-0.5" />
                          )}
                          <span className={done ? "line-through opacity-80" : ""}>
                            {step}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-xs font-mono text-[#0B57D0] dark:text-[#A8C7FA]">
                    OSCE Progress:{" "}
                    {
                      activeStation.steps.filter(
                        (_, i) => checkedSteps[`${activeStation.id}-${i}`]
                      ).length
                    }{" "}
                    / {activeStation.steps.length} marks scored
                  </p>
                </div>
              )}

            {/* 3. BaDR isiXhosa & Afrikaans: Searchable Clinical Phrasebank + Audio Pronunciation */}
            {(activeCourse === "badr_isixhosa" ||
              activeCourse === "badr_afrikaans") && (
              <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 space-y-4">
                <div>
                  <h2 className="font-display text-base font-semibold">
                    {activeCourse === "badr_isixhosa"
                      ? "Clinical isiXhosa Consultation Phrasebank"
                      : "Clinical Afrikaans Consultation Phrasebank"}
                  </h2>
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    Tap Listen to hear pronunciation, or click Practice to roleplay
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={phraseSearch}
                    onChange={(e) => setPhraseSearch(e.target.value)}
                    placeholder="Search English or phrase..."
                    className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-xs"
                  />
                  <div className="flex flex-wrap gap-1">
                    {PHRASE_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setPhraseCat(cat)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap ${
                          phraseCat === cat
                            ? "bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49]"
                            : "bg-[#F0F4F9] dark:bg-[#282A2C]"
                        }`}
                      >
                        {cat === "all" ? "All" : cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
                  {filteredPhrases.map((ph) => (
                    <div
                      key={ph.id}
                      className="p-3 rounded-xl bg-[#F8FAFD] dark:bg-[#18191B] border border-[#E9EEF6] dark:border-[#282A2C] flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <p className="font-display text-sm font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
                          {ph.phrase}
                        </p>
                        <p className="text-xs font-medium text-[#1F1F1F] dark:text-[#E3E3E3]">
                          {ph.english}
                        </p>
                        <p className="text-[11px] font-mono text-[#5F6368] dark:text-[#9AA0A6]">
                          Pronunciation: {ph.phoneticGuide}
                        </p>
                        <p className="text-[11px] text-[#444746] dark:text-[#C4C7C5]">
                          {ph.clinicalTip}
                        </p>
                      </div>
                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          onClick={() =>
                            speakPhrase(
                              ph.phrase,
                              activeCourse === "badr_afrikaans"
                                ? "af-ZA"
                                : "xh-ZA"
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#282A2C] border border-[#DDE3EA] dark:border-[#3C4043] text-[11px] font-medium"
                        >
                          <Volume2 className="w-3 h-3" />
                          Listen
                        </button>
                        <button
                          onClick={() =>
                            handleSendOsceMessage(undefined, ph.phrase)
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#D3E3FD] dark:bg-[#004A77] text-[#041E49] dark:text-[#C2E7FF] text-[11px] font-medium"
                        >
                          Practice
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Shared Interactive AI Consultation / Viva Simulator */}
            <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA]" />
                  <h2 className="font-display text-sm font-semibold">
                    {activeCourse === "ihs"
                      ? "IHS Viva & District Health Case Simulator"
                      : activeCourse === "badr_core"
                      ? "BaDR Bioethics & HPCSA Viva Simulator"
                      : activeCourse === "badr_isixhosa"
                      ? "Bilingual isiXhosa Patient & OSCE Examiner"
                      : activeCourse === "badr_afrikaans"
                      ? "Bilingual Afrikaans Patient & OSCE Examiner"
                      : "Simulated Patient & BaDR OSCE Grader"}
                  </h2>
                </div>
                {osceHistory.length === 0 && (
                  <button
                    onClick={() =>
                      handleSendOsceMessage(
                        undefined,
                        activeCourse === "badr_isixhosa"
                          ? "Molo mama, ndingugqirha waseUCT. Unjani namhlanje, yintoni ikhathazo lakho?"
                          : activeCourse === "badr_afrikaans"
                          ? "Goeie môre mevrou, ek is 'n UCT mediese student. Waarmee kan ek u vandag help?"
                          : activeCourse === "ihs"
                          ? "Walk me through an IHS SA District Health viva question on sensitivity vs PPV and primary healthcare referral pathways."
                          : activeCourse === "badr_core"
                          ? "Give me a BaDR bioethics viva scenario involving a 14-year-old requesting HIV/contraception confidentiality under the Children's Act."
                          : `Good morning, I'm a UCT student here to do ${activeStation?.title}. May I confirm your name and begin?`
                      )
                    }
                    className="px-3 py-1 rounded-xl bg-[#F0F4F9] dark:bg-[#282A2C] text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA]"
                  >
                    Start Roleplay
                  </button>
                )}
              </div>

              <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                {osceHistory.length === 0 ? (
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] py-3">
                    Practice taking a history, breaking down 3-stage assessment, HPCSA ethics vivas, or consulting in isiXhosa / Afrikaans.
                  </p>
                ) : (
                  osceHistory.map((turn, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl text-xs space-y-1.5 ${
                        turn.role === "student"
                          ? "bg-[#F0F4F9] dark:bg-[#282A2C] ml-8"
                          : "bg-[#F8FAFD] dark:bg-[#18191B] border border-[#E9EEF6] dark:border-[#282A2C] mr-4"
                      }`}
                    >
                      <span className="text-[11px] font-semibold text-[#0B57D0] dark:text-[#A8C7FA] block">
                        {turn.role === "student"
                          ? profile.preferredName || "You"
                          : activeCourse === "ihs" || activeCourse === "badr_core"
                          ? "UCT Examiner"
                          : "Western Cape Patient"}
                      </span>
                      <div className="prose-medical">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {turn.text}
                        </ReactMarkdown>
                      </div>
                      {turn.translation && (
                        <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] pt-1 border-t border-[#E9EEF6] dark:border-[#282A2C]">
                          Translation: {turn.translation}
                        </p>
                      )}
                      {turn.examinerTip && (
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                          Examiner Tip: {turn.examinerTip}
                        </p>
                      )}
                      {turn.suggestedNextPhrase && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSendOsceMessage(
                              undefined,
                              turn.suggestedNextPhrase
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D3E3FD]/70 dark:bg-[#004A77]/70 text-[#041E49] dark:text-[#C2E7FF] text-[11px] font-medium mt-1"
                        >
                          Try next: {turn.suggestedNextPhrase}
                        </button>
                      )}
                    </div>
                  ))
                )}
                {osceLoading && (
                  <div className="flex items-center gap-2 text-xs text-[#5F6368] py-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0B57D0]" />
                    Patient / examiner responding...
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => handleSendOsceMessage(e)}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={osceInput}
                  onChange={(e) => setOsceInput(e.target.value)}
                  placeholder={
                    activeCourse === "badr_isixhosa"
                      ? "Type your isiXhosa question (e.g., Kubuhlungu phi?)..."
                      : activeCourse === "badr_afrikaans"
                      ? "Type your Afrikaans question (e.g., Hoe lank het u die pyn?)..."
                      : "Ask the patient or answer the examiner..."
                  }
                  className="flex-1 px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#131314] text-xs"
                />
                <button
                  type="submit"
                  disabled={osceLoading || !osceInput.trim()}
                  className="px-3.5 py-2 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      <CloudDrivePicker
        isOpen={showCloudPicker}
        onClose={() => setShowCloudPicker(false)}
        contextLabel={`${courseMeta.shortTitle} Courses Hub`}
        supportedAiActions={["none", "quiz", "study_guide", "flashcards", "sort_cases"]}
        defaultAiAction="study_guide"
        onSelectFile={(file) => {
          const targetTerm: SpecificTermPeriod =
            termFilter === "all" ? upTerm : termFilter;
          onAddUpload({
            courseId: activeCourse,
            kind: upKind,
            termPeriod: targetTerm,
            title: file.title,
            content: file.content.slice(0, 24000),
          });
        }}
        onSelectFiles={async (
          pickedFiles: CloudPickedFile[],
          aiAction: CloudAiAction
        ) => {
          const targetTerm: SpecificTermPeriod =
            termFilter === "all" ? upTerm : termFilter;
          const addedUploads = pickedFiles.map((file) => {
            const kindGuess: CourseResourceKind =
              file.title.toLowerCase().includes("objective") ||
              file.title.toLowerCase().includes("lo")
                ? "learning_objectives"
                : upKind;
            onAddUpload({
              courseId: activeCourse,
              kind: kindGuess,
              termPeriod: targetTerm,
              title: file.title,
              content: file.content.slice(0, 24000),
            });
            return {
              title: file.title,
              content: file.content.slice(0, 24000),
              kind: kindGuess,
              termPeriod: targetTerm,
            };
          });

          const combinedText = addedUploads
            .map((u) => `=== ${u.title} ===\n${u.content}`)
            .join("\n\n");

          if (aiAction === "quiz") {
            await handleRunCourseStudio("quiz", combinedText);
          } else if (aiAction === "study_guide") {
            await handleRunCourseStudio("brief", combinedText);
          } else if (aiAction === "flashcards") {
            await handleSendCourseToRecall(combinedText);
          } else if (aiAction === "sort_cases") {
            await handleSortCourseIntoCases(addedUploads);
          }
        }}
      />
    </div>
  );
};

