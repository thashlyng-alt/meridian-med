import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  GraduationCap,
  Sparkles,
  HelpCircle,
  Brain,
  MessageSquare,
  Key,
  Timer,
  Clock,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Lightbulb,
  Award,
  ChevronRight,
  TrendingUp,
  Flame,
  Calendar,
  Volume2,
  ArrowRight,
  RefreshCw,
  Trash2,
  Shuffle,
  Eye,
  Layers,
  Send,
  Loader2,
  BookOpen,
  History,
  BookmarkCheck,
  Target,
  WifiOff,
  Zap,
} from "lucide-react";
import type {
  ClinicalCase,
  ExamTrack,
  FlashcardDeck,
  UserProfile,
  WeakSpotTopic,
  SavedQuiz,
  QuizQuestion,
  TeachBackResult,
  SocraticMessage,
  MnemonicItem,
  SavedMnemonicSet,
  StudyStats,
  StudyTask,
  AskLaterItem,
  TurboStudyPack,
  SmartStudySet,
  CustomUWorldBank,
} from "../types";
import { FileDropzone } from "./FileDropzone";
import { extractAnyFile } from "../utils/fileVault";
import { TurboPackTab } from "./TurboPackTab";
import { SmartStudyTab } from "./SmartStudyTab";
import { UWorldExamBuilderView } from "./UWorldExamBuilderView";
import { buildOfflineQuizFromNotesOrDecks } from "../utils/offlineStudyEngine";
import { useFocusTimer } from "../FocusTimerContext";

export type StudyLabTab =
  | "quiz"
  | "exam_sim"
  | "turbo_pack"
  | "smart_study"
  | "teach_back"
  | "socratic"
  | "mnemonic"
  | "focus_stats";

interface StudyLabViewProps {
  profile: UserProfile;
  track: ExamTrack;
  weakSpots: WeakSpotTopic[];
  onLogWeakSpot: (topic: string, source: WeakSpotTopic["source"], detail: string) => void;
  onResolveWeakSpot?: (id: string) => void;

  quizzes: SavedQuiz[];
  onSaveQuiz: (quiz: SavedQuiz) => void;
  onDeleteQuiz: (quizId: string) => void;
  studyStats: StudyStats;
  onUpdateStudyStats: (updater: (prev: StudyStats) => StudyStats) => void;
  onQueueAskLater?: (item: Omit<AskLaterItem, "id" | "queuedAt" | "status">) => void;

  initialTab?: StudyLabTab;
  teachBackHistory?: TeachBackResult[];
  onSaveTeachBack?: (result: TeachBackResult) => void;
  onDeleteTeachBack?: (id: string) => void;
  savedMnemonics?: SavedMnemonicSet[];
  onSaveMnemonicSet?: (set: SavedMnemonicSet) => void;
  onDeleteMnemonicSet?: (id: string) => void;
  turboPacks?: TurboStudyPack[];
  onSaveTurboPack?: (pack: TurboStudyPack) => void;
  onDeleteTurboPack?: (id: string) => void;
  smartStudySets?: SmartStudySet[];
  onSaveSmartStudySet?: (setItem: SmartStudySet) => void;
  onDeleteSmartStudySet?: (id: string) => void;
  decks?: FlashcardDeck[];
  cases?: ClinicalCase[];
  customUWorldBanks?: CustomUWorldBank[];
  onSaveCustomUWorldBanks?: (banks: CustomUWorldBank[]) => void;
  initialSelectedBankTitle?: string | null;
  onConsumeInitialBank?: () => void;
  onSaveCardsToRecall?: (
    deckTitle: string,
    specialty: string,
    cards: Array<{ front: string; back: string; clinicalPearl: string; highYieldTag: string }>
  ) => void;
  onAddTaskToPlanner?: (task: Omit<StudyTask, "id">) => void;
  osceAttempts?: Array<{ stationTitle?: string; specialty?: string; scorePct?: number }>;
}

function getLocalDateStr(d = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function computeUpdatedStreak(prev: StudyStats): {
  currentStreakDays: number;
  bestStreakDays: number;
  lastStudyDate: string;
} {
  const today = getLocalDateStr(new Date());
  if (prev.lastStudyDate === today) {
    const cur = Math.max(1, prev.currentStreakDays || 1);
    return {
      currentStreakDays: cur,
      bestStreakDays: Math.max(cur, prev.bestStreakDays || 1),
      lastStudyDate: today,
    };
  }
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  const yesterday = getLocalDateStr(yest);
  const nextStreak = prev.lastStudyDate === yesterday ? (prev.currentStreakDays || 0) + 1 : 1;
  return {
    currentStreakDays: nextStreak,
    bestStreakDays: Math.max(nextStreak, prev.bestStreakDays || 1),
    lastStudyDate: today,
  };
}

const STARTER_TOPICS = [
  "DKA vs HHS Pathophysiology",
  "Pre-eclampsia & Eclampsia",
  "Renin-Angiotensin-Aldosterone System",
  "Pudendal Nerve & Perineum",
  "Acute Coronary Syndrome",
];

// High-yield pre-seeded sample quizzes for offline immediate readiness
const SEED_OFFLINE_QUIZ: SavedQuiz = {
  id: "seed-quiz-cardio-1",
  title: "Acute Coronary Syndromes & ACS Management",
  topic: "Cardiology & Emergency Medicine",
  difficulty: "standard",
  track: "uct_clinical",
  createdAt: Date.now() - 3600000,
  questions: [
    {
      id: "q-seed-1",
      stem: "A 58-year-old diabetic male presents with 45 minutes of substernal crushing chest pressure radiating to the left jaw. ECG reveals 2.5 mm ST-segment elevation in leads V1-V4 with reciprocal depressions in II, III, and aVF. Blood pressure is 135/85 mmHg, HR 82 bpm, SpO2 98% on ambient air. Which immediate initial pharmacotherapy is indicated first?",
      options: [
        "Aspirin 300 mg chewed + Ticagrelor 180 mg loading dose",
        "Supplemental oxygen via non-rebreather mask at 15 L/min",
        "Intravenous unfractionated heparin bolus before dual antiplatelet therapy",
        "Sublingual nitroglycerin spray followed by IV beta-blocker",
        "Immediate recombinant tissue plasminogen activator (tPA) bolus prior to ECG review",
      ],
      correctIndex: 0,
      explanation: "Dual antiplatelet therapy (DAPT) with chewed soluble Aspirin (150-300 mg) and a potent P2Y12 inhibitor (Ticagrelor or Clopidogrel) is paramount initial management for anterior STEMI while arranging primary PCI or fibrinolysis.",
      whyDistractorsWrong: [
        "Oxygen is only indicated if SpO2 < 90% or patient in respiratory distress (hyperoxia induces coronary vasoconstriction).",
        "Anticoagulation is given in tandem or in the cath lab, not before oral antiplatelets.",
        "Beta-blockers in early acute STEMI carry risk of cardiogenic shock and are deferred until stable.",
        "Fibrinolysis requires clear confirmation and exclusion of contraindications.",
      ],
      clinicalPearl: "Avoid routine supplemental oxygen in normoxic ACS patients; hyperoxemia generates oxygen free radicals and constricts coronary arteries.",
      topicTag: "Anterior STEMI Pharmacotherapy",
    },
    {
      id: "q-seed-2",
      stem: "Which coronary artery occlusion is most commonly responsible for ST elevation in leads II, III, and aVF with concomitant bradycardia and AV block?",
      options: [
        "Right Coronary Artery (RCA)",
        "Left Anterior Descending (LAD)",
        "Left Circumflex Artery (LCx)",
        "Left Main Coronary Artery (LMCA)",
        "Obtuse Marginal Artery (OM)",
      ],
      correctIndex: 0,
      explanation: "The RCA supplies the inferior wall of the left ventricle and provides the AV nodal branch in ~90% of individuals (right-dominant circulation). Inferior MI commonly precipitates sinus bradycardia or second/third-degree AV block.",
      whyDistractorsWrong: [
        "LAD occlusion leads to anterior/septal STEMI (V1-V4).",
        "LCx occlusion produces lateral ST elevation (I, aVL, V5-V6) and is posterior descending in only ~10% (left-dominant).",
        "LMCA occlusion causes profound cardiogenic collapse and diffuse ST depressions with ST elevation in aVR.",
        "OM branches supply the lateral wall.",
      ],
      clinicalPearl: "Inferior STEMI (II, III, aVF) mandates right-sided lead V4R recording to rule out RV infarction prior to giving vasodilators like nitrates.",
      topicTag: "Coronary Vascular Anatomy",
    },
    {
      id: "q-seed-3",
      stem: "A 64-year-old female with an acute inferior myocardial infarction is given sublingual nitroglycerin and suddenly becomes pale, diaphoretic, and hypotensive (BP 72/40 mmHg). Clear lung fields are noted bilaterally. What is the immediate treatment of choice?",
      options: [
        "Intravenous 0.9% normal saline fluid bolus (500-1000 mL)",
        "Intravenous furosemide 40 mg bolus",
        "Intravenous dopamine infusion at 10 mcg/kg/min",
        "Sublingual second dose of nitroglycerin with morphine",
        "Immediate placement of transcutaneous pacemaker",
      ],
      correctIndex: 0,
      explanation: "Right ventricular infarction often coexists with inferior STEMI and depends critically on right ventricular preload. Nitrates cause venodilation, precipitously collapsing preload and cardiac output. The immediate therapy is rapid IV isotonic crystalloid fluid resuscitation.",
      whyDistractorsWrong: [
        "Furosemide further depletes preload and worsens catastrophic RV shock.",
        "Inotropes/vasopressors are secondary to volume expansion in preload-dependent RV failure.",
        "Further nitrates exacerbate the hypotension.",
        "Pacing is indicated for symptomatic high-grade AV block, not isolated preload-collapse hypotension.",
      ],
      clinicalPearl: "Nitrates and diuretics are contraindicated in right ventricular infarction. Volume is the cornerstone.",
      topicTag: "Right Ventricular Infarction",
    },
  ],
};

export const StudyLabView: React.FC<StudyLabViewProps> = ({
  profile,
  track,
  weakSpots,
  onLogWeakSpot,
  onResolveWeakSpot,
  quizzes,
  onSaveQuiz,
  onDeleteQuiz,
  studyStats,
  onUpdateStudyStats,
  onQueueAskLater,
  initialTab,
  teachBackHistory = [],
  onSaveTeachBack,
  onDeleteTeachBack,
  savedMnemonics = [],
  onSaveMnemonicSet,
  onDeleteMnemonicSet,
  turboPacks = [],
  onSaveTurboPack,
  onDeleteTurboPack,
  smartStudySets = [],
  onSaveSmartStudySet,
  onDeleteSmartStudySet,
  decks = [],
  cases = [],
  customUWorldBanks = [],
  onSaveCustomUWorldBanks,
  initialSelectedBankTitle,
  onConsumeInitialBank,
  onSaveCardsToRecall,
  onAddTaskToPlanner,
  osceAttempts: syncedOsceAttempts,
}) => {
  const [activeTab, setActiveTab] = useState<StudyLabTab>(initialTab || "quiz");
  const [requestedSmartSet, setRequestedSmartSet] = useState<SmartStudySet | null>(null);
  const [scheduledWeakIds, setScheduledWeakIds] = useState<Record<string, boolean>>({});
  const [cardSavedWeakIds, setCardSavedWeakIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialSelectedBankTitle) {
      setActiveTab("exam_sim");
    }
  }, [initialSelectedBankTitle]);

  // ============================================================================
  // QUIZ LAB STATE
  // ============================================================================
  const [quizTopic, setQuizTopic] = useState("");
  const [quizNotes, setQuizNotes] = useState("");
  const [quizCount, setQuizCount] = useState<number>(5);
  const [quizDifficulty, setQuizDifficulty] = useState<"standard" | "exam_crunch" | "expert">("standard");
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [quizGenError, setQuizGenError] = useState<string | null>(null);
  const [convertedCardsNotice, setConvertedCardsNotice] = useState<string | null>(null);

  const allAvailableQuizzes = useMemo(
    () => (quizzes.length > 0 ? quizzes : [SEED_OFFLINE_QUIZ]),
    [quizzes]
  );

  // Active Quiz Playing State
  const [activeQuiz, setActiveQuiz] = useState<SavedQuiz>(() => quizzes[0] || SEED_OFFLINE_QUIZ);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [showExplanation, setShowExplanation] = useState<Record<string, boolean>>({});
  const [quizFinished, setQuizFinished] = useState(false);

  // Keep activeQuiz synchronized when quizzes arrive from cloud sync or Ask-Later queue
  useEffect(() => {
    if (quizzes.length === 0) return;
    if (activeQuiz.id === SEED_OFFLINE_QUIZ.id && Object.keys(selectedAnswers).length === 0) {
      setActiveQuiz(quizzes[0]);
      return;
    }
    const updated = quizzes.find((q) => q.id === activeQuiz.id);
    if (updated && updated !== activeQuiz && Object.keys(selectedAnswers).length === 0) {
      setActiveQuiz(updated);
    }
  }, [quizzes, activeQuiz, selectedAnswers]);

  const handleSelectSavedQuiz = (quiz: SavedQuiz) => {
    setActiveQuiz(quiz);
    setCurrentQuestionIndex(0);
    setSelectedAnswers({});
    setShowExplanation({});
    setQuizFinished(false);
    setConvertedCardsNotice(null);
  };

  // ============================================================================
  // TEACH-BACK STATE
  // ============================================================================
  const [tbTopic, setTbTopic] = useState("");
  const [tbExplanation, setTbExplanation] = useState("");
  const [isEvaluatingTb, setIsEvaluatingTb] = useState(false);
  const [tbResult, setTbResult] = useState<TeachBackResult | null>(() => teachBackHistory[0] || null);
  const [tbError, setTbError] = useState<string | null>(null);

  useEffect(() => {
    if (!tbResult && teachBackHistory.length > 0) {
      setTbResult(teachBackHistory[0]);
    }
  }, [teachBackHistory, tbResult]);

  // ============================================================================
  // SOCRATIC TUTOR STATE
  // ============================================================================
  const [socraticTopic, setSocraticTopic] = useState("");
  const [socraticInput, setSocraticInput] = useState("");
  const [socraticMessages, setSocraticMessages] = useState<SocraticMessage[]>([
    {
      id: "soc-welcome",
      role: "tutor",
      text: "Greetings, Doctor. Let's strengthen your clinical reasoning. Tell me what clinical syndrome or pathophysiology case you would like to tackle, or pick a high-yield topic above.",
      timestamp: Date.now(),
    },
  ]);
  const [isSocraticThinking, setIsSocraticThinking] = useState(false);
  const [socraticError, setSocraticError] = useState<string | null>(null);

  // ============================================================================
  // MNEMONIC MAKER STATE
  // ============================================================================
  const [mnemonicTopic, setMnemonicTopic] = useState("");
  const [mnemonicNotes, setMnemonicNotes] = useState("");
  const [isGeneratingMnemonic, setIsGeneratingMnemonic] = useState(false);
  const [mnemonicsList, setMnemonicsList] = useState<MnemonicItem[]>(
    () => savedMnemonics[0]?.items || []
  );
  const [mnemonicError, setMnemonicError] = useState<string | null>(null);
  const [mnemonicFlashcardNotice, setMnemonicFlashcardNotice] = useState<string | null>(null);

  useEffect(() => {
    if (mnemonicsList.length === 0 && savedMnemonics.length > 0) {
      setMnemonicsList(savedMnemonics[0].items);
    }
  }, [savedMnemonics, mnemonicsList.length]);

  // ============================================================================
  // FOCUS & POMODORO TIMER STATE (Shared global context)
  // ============================================================================
  const {
    timerMode,
    secondsRemaining,
    isTimerRunning,
    setIsTimerRunning,
    switchTimerMode,
    formatTimer,
  } = useFocusTimer();

  // ============================================================================
  // QUIZ GENERATION HANDLER
  // ============================================================================
  const handleGenerateQuiz = async () => {
    if (!quizTopic.trim() && !quizNotes.trim()) return;
    setIsGeneratingQuiz(true);
    setQuizGenError(null);

    // If offline, queue into Ask-Later
    if (!navigator.onLine && onQueueAskLater) {
      onQueueAskLater({
        type: "quiz",
        payload: {
          topic: quizTopic,
          notes: quizNotes,
          questionCount: quizCount,
          difficulty: quizDifficulty,
          track,
        },
      });
      setIsGeneratingQuiz(false);
      setQuizGenError("You are offline. This quiz has been added to your Ask-Later Queue and will generate automatically when reconnected!");
      return;
    }

    try {
      const resp = await fetch("/api/ai/quiz-lab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: quizTopic,
          notes: quizNotes,
          questionCount: quizCount,
          difficulty: quizDifficulty,
          track,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to generate quiz.");

      const newQuiz: SavedQuiz = {
        id: `quiz-${Date.now()}`,
        title: data.title || `${quizTopic} Practice Quiz`,
        topic: quizTopic || "Clinical Medicine",
        difficulty: quizDifficulty,
        track,
        createdAt: Date.now(),
        questions: data.questions.map((q: any, i: number) => ({
          ...q,
          id: `q-${Date.now()}-${i}`,
        })),
      };

      onSaveQuiz(newQuiz);
      setActiveQuiz(newQuiz);
      setCurrentQuestionIndex(0);
      setSelectedAnswers({});
      setShowExplanation({});
      setQuizFinished(false);
    } catch (err: any) {
      setQuizGenError(err.message || "Failed to generate quiz.");
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const handleBuildOfflineQuiz = (deckId?: string) => {
    setQuizGenError(null);
    const offlineQuiz = buildOfflineQuizFromNotesOrDecks({
      topic: quizTopic.trim(),
      notes: quizNotes.trim(),
      decks,
      deckId,
      count: quizCount,
      track,
    });
    if (offlineQuiz.questions.length === 0) {
      setQuizGenError(
        "Paste notes (e.g. 'Term: Definition' or clinical sentences) or select a Flashcard Deck to build an offline drill."
      );
      return;
    }
    onSaveQuiz(offlineQuiz);
    setActiveQuiz(offlineQuiz);
    setCurrentQuestionIndex(0);
    setSelectedAnswers({});
    setShowExplanation({});
    setQuizFinished(false);
  };

  // Answer selection in Quiz
  const handleSelectOption = (qId: string, optIndex: number, correctIdx: number, topicTag: string, clinicalPearl: string) => {
    if (selectedAnswers[qId] !== undefined) return; // already answered
    const nextAnswers = { ...selectedAnswers, [qId]: optIndex };
    setSelectedAnswers(nextAnswers);
    setShowExplanation((prev) => ({ ...prev, [qId]: true }));

    const isCorrect = optIndex === correctIdx;
    if (!isCorrect) {
      // Automatically log to weak spots!
      onLogWeakSpot(topicTag || activeQuiz.topic, "quiz", `Missed SBA in Quiz: ${clinicalPearl}`);
    }


    // Update study questions stats and daily streak
    const today = getLocalDateStr(new Date());
    onUpdateStudyStats((prev) => {
      const current = prev.dailyHistory[today] || {
        date: today,
        studyMinutes: 0,
        questionsAnswered: 0,
        pomodorosCompleted: 0,
      };
      const streak = computeUpdatedStreak(prev);
      return {
        ...prev,
        ...streak,
        dailyHistory: {
          ...prev.dailyHistory,
          [today]: {
            ...current,
            questionsAnswered: current.questionsAnswered + 1,
          },
        },
      };
    });

    // Check if finished
    if (Object.keys(nextAnswers).length === activeQuiz.questions.length) {
      setQuizFinished(true);
      let earned = 0;
      activeQuiz.questions.forEach((q) => {
        if (nextAnswers[q.id] === q.correctIndex) earned++;
      });
      const updatedBest =
        !activeQuiz.bestScore || earned >= activeQuiz.bestScore.earned
          ? {
              earned,
              total: activeQuiz.questions.length,
              attemptedAt: Date.now(),
            }
          : activeQuiz.bestScore;
      onSaveQuiz({
        ...activeQuiz,
        bestScore: updatedBest,
      });
    }
  };

  // Shuffle quiz questions
  const handleShuffleQuestions = () => {
    if (!activeQuiz) return;
    const shuffled = [...activeQuiz.questions].sort(() => Math.random() - 0.5);
    setActiveQuiz({ ...activeQuiz, questions: shuffled });
    setCurrentQuestionIndex(0);
  };

  const handleRetakeMissedQuestions = () => {
    const missed = activeQuiz.questions.filter(
      (q) => selectedAnswers[q.id] !== undefined && selectedAnswers[q.id] !== q.correctIndex
    );
    if (missed.length === 0) return;
    setActiveQuiz({
      ...activeQuiz,
      id: `${activeQuiz.id}-missed`,
      title: `${activeQuiz.title} (Missed Only)`,
      questions: missed,
    });
    setSelectedAnswers({});
    setShowExplanation({});
    setCurrentQuestionIndex(0);
    setQuizFinished(false);
    setConvertedCardsNotice(null);
  };

  const handleConvertMissedToFlashcards = () => {
    if (!onSaveCardsToRecall) return;
    const missed = activeQuiz.questions.filter(
      (q) => selectedAnswers[q.id] !== undefined && selectedAnswers[q.id] !== q.correctIndex
    );
    const targetQs = missed.length > 0 ? missed : activeQuiz.questions;
    const cards = targetQs.map((q) => ({
      front: q.stem,
      back: `${q.options[q.correctIndex] || ""}\n\n${q.explanation}`,
      clinicalPearl: q.clinicalPearl || q.topicTag,
      highYieldTag: q.topicTag || activeQuiz.topic,
    }));
    onSaveCardsToRecall(
      `${activeQuiz.topic} — Missed Recall`,
      activeQuiz.topic,
      cards
    );
    setConvertedCardsNotice(
      `Saved ${cards.length} ${missed.length > 0 ? "missed" : "quiz"} card${cards.length === 1 ? "" : "s"} to Active Recall.`
    );
  };

  // ============================================================================
  // TEACH-BACK EVALUATION HANDLER
  // ============================================================================
  const handleEvaluateTeachBack = async () => {
    if (!tbTopic.trim() || !tbExplanation.trim()) return;
    setIsEvaluatingTb(true);
    setTbError(null);

    if (!navigator.onLine && onQueueAskLater) {
      onQueueAskLater({
        type: "teach_back",
        payload: { topic: tbTopic, explanation: tbExplanation, track },
      });
      setIsEvaluatingTb(false);
      setTbError("You are offline. Your teach-back submission is queued and will be evaluated automatically once online.");
      return;
    }

    try {
      const resp = await fetch("/api/ai/teach-back", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: tbTopic,
          explanation: tbExplanation,
          track,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Evaluation failed.");
      const evaluated: TeachBackResult = {
        ...data,
        id: `tb-${Date.now()}`,
        topic: data.topic || tbTopic.trim(),
        assessedAt: Date.now(),
      };
      setTbResult(evaluated);
      onSaveTeachBack?.(evaluated);
    } catch (err: any) {
      setTbError(err.message || "Failed to evaluate teach-back.");
    } finally {
      setIsEvaluatingTb(false);
    }
  };

  // ============================================================================
  // SOCRATIC TUTOR HANDLER
  // ============================================================================
  const handleSendSocraticMessage = async () => {
    if (!socraticInput.trim() || isSocraticThinking) return;
    if (!navigator.onLine) {
      setSocraticError("You are offline. Live Socratic dialogue requires a connection — use Quiz Lab, Saved Teach-Backs, or Mnemonics offline.");
      return;
    }
    const userMsg: SocraticMessage = {
      id: `soc-u-${Date.now()}`,
      role: "student",
      text: socraticInput.trim(),
      timestamp: Date.now(),
    };
    const nextList = [...socraticMessages, userMsg];
    setSocraticMessages(nextList);
    setSocraticInput("");
    setIsSocraticThinking(true);
    setSocraticError(null);

    try {
      const resp = await fetch("/api/ai/socratic-turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: socraticTopic || "Clinical Reasoning",
          messages: nextList,
          studentMessage: userMsg.text,
          track,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Tutor response error.");

      const botMsg: SocraticMessage = {
        id: `soc-a-${Date.now()}`,
        role: "tutor",
        text: `${data.reply}\n\n${data.followUpQuestion}`,
        hint: data.hint,
        isConceptMastered: data.isConceptMastered,
        timestamp: Date.now(),
      };
      setSocraticMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      setSocraticError(err.message || "Tutor communication failed.");
    } finally {
      setIsSocraticThinking(false);
    }
  };

  // ============================================================================
  // MNEMONIC MAKER HANDLER
  // ============================================================================
  const handleGenerateMnemonic = async () => {
    if (!mnemonicTopic.trim() && !mnemonicNotes.trim()) return;
    setIsGeneratingMnemonic(true);
    setMnemonicError(null);
    setMnemonicFlashcardNotice(null);

    if (!navigator.onLine && onQueueAskLater) {
      onQueueAskLater({
        type: "mnemonic",
        payload: { topic: mnemonicTopic, keyPoints: mnemonicNotes },
      });
      setIsGeneratingMnemonic(false);
      setMnemonicError("You are offline. This mnemonic request was added to your Ask-Later Queue and will build automatically when reconnected.");
      return;
    }

    try {
      const resp = await fetch("/api/ai/mnemonic-maker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: mnemonicTopic,
          keyPoints: mnemonicNotes,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Mnemonic generation failed.");
      const items: MnemonicItem[] = (data.mnemonics || []).map((m: any, idx: number) => ({
        ...m,
        id: `mn-${Date.now()}-${idx}`,
      }));
      setMnemonicsList(items);
      if (items.length > 0) {
        onSaveMnemonicSet?.({
          id: `mnset-${Date.now()}`,
          topic: data.topic || mnemonicTopic || "High-Yield Mnemonic",
          createdAt: Date.now(),
          items,
        });
      }
    } catch (err: any) {
      setMnemonicError(err.message || "Failed to generate mnemonics.");
    } finally {
      setIsGeneratingMnemonic(false);
    }
  };

  const handleSaveMnemonicsToFlashcards = (topicLabel: string, items: MnemonicItem[]) => {
    if (!onSaveCardsToRecall || items.length === 0) return;
    const cards = items.map((m) => ({
      front: `${topicLabel}: ${m.title} (${m.mnemonic})`,
      back:
        m.breakdown.map((b) => `${b.letterOrSymbol} — ${b.meaning}`).join("\n") +
        (m.storyOrAnchor ? `\n\nAnchor: ${m.storyOrAnchor}` : ""),
      clinicalPearl: m.memoryTrick || m.storyOrAnchor,
      highYieldTag: topicLabel,
    }));
    onSaveCardsToRecall(`${topicLabel} Mnemonics`, "Mnemonics", cards);
    setMnemonicFlashcardNotice(`Saved ${cards.length} mnemonic cards to Active Recall.`);
  };

  // 7-day stats data calculation
  const last7DaysData = useMemo(() => {
    const days: Array<{ label: string; date: string; minutes: number; questions: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = getLocalDateStr(d);
      const label = d.toLocaleDateString(undefined, { weekday: "short" });
      const record = studyStats.dailyHistory[dateStr];
      days.push({
        label,
        date: dateStr,
        minutes: record ? record.studyMinutes : 0,
        questions: record ? record.questionsAnswered : 0,
      });
    }
    return days;
  }, [studyStats]);

  const activeWeakSpots = useMemo(
    () => weakSpots.filter((w) => !w.resolved).sort((a, b) => b.missCount - a.missCount),
    [weakSpots]
  );

  const quizScoreStats = useMemo(() => {
    const total = activeQuiz?.questions.length || 0;
    const answeredCount = Object.keys(selectedAnswers).length;
    let earned = 0;
    let missedCount = 0;
    (activeQuiz?.questions || []).forEach((q) => {
      if (selectedAnswers[q.id] !== undefined) {
        if (selectedAnswers[q.id] === q.correctIndex) earned++;
        else missedCount++;
      }
    });
    return { total, answeredCount, earned, missedCount };
  }, [activeQuiz, selectedAnswers]);

  const maxMinutes = Math.max(...last7DaysData.map((d) => d.minutes), 30);

  const systemAnalytics = useMemo(() => {
    const SYSTEM_BUCKETS = [
      {
        id: "cardiovascular",
        label: "Cardiovascular",
        keywords: ["cardio", "cv", "ecg", "acs", "stemi", "heart", "hypertension", "arrhythmia", "chest pain", "shock"],
      },
      {
        id: "respiratory",
        label: "Respiratory",
        keywords: ["resp", "pulm", "pneumon", "asthma", "copd", "cxr", "pneumothorax", "pe", "embol", "lung"],
      },
      {
        id: "renal",
        label: "Renal & Electrolytes",
        keywords: ["renal", "nephro", "kidney", "aki", "ckd", "glomerul", "dka", "acid", "abg", "electrolyte", "potassium", "sodium"],
      },
      {
        id: "neuro",
        label: "Neurology & Psych",
        keywords: ["neuro", "brain", "stroke", "seizure", "cranial", "psych", "suicid", "depress", "gcs", "epilept", "pudendal"],
      },
      {
        id: "gi_surg",
        label: "GI & Surgery",
        keywords: ["gi", "digest", "liver", "abdom", "appendic", "pancreat", "bowel", "surg", "rif", "hernia", "ascit"],
      },
      {
        id: "id_tb_hiv",
        label: "ID / TB / HIV",
        keywords: ["tb", "hiv", "sepsis", "infect", "malaria", "genexpert", "art", "cough", "meningitis"],
      },
      {
        id: "paeds_og",
        label: "Paeds & Obs/Gynae",
        keywords: ["paed", "peds", "child", "infant", "dehydrat", "imci", "obs", "gynae", "pregnan", "eclamp", "labour", "preeclamp"],
      },
    ];

    let osceAttempts: Array<{ stationTitle?: string; specialty?: string; scorePct?: number }> =
      syncedOsceAttempts && syncedOsceAttempts.length > 0 ? syncedOsceAttempts : [];
    if (osceAttempts.length === 0) {
      try {
        const raw = localStorage.getItem("meridian_osce_attempts_v1");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) osceAttempts = parsed;
        }
      } catch {
        osceAttempts = [];
      }
    }

    const matchesKeywords = (text: string, kws: string[]) => {
      const lower = text.toLowerCase();
      return kws.some((k) => lower.includes(k));
    };

    const rows = SYSTEM_BUCKETS.map((sys) => {
      const matchedCards = decks.flatMap((d) =>
        matchesKeywords(`${d.title} ${d.specialty}`, sys.keywords)
          ? d.cards
          : d.cards.filter((c) => matchesKeywords(`${c.highYieldTag} ${c.front}`, sys.keywords))
      );
      const matureCards = matchedCards.filter((c) => c.intervalDays >= 7 || c.reviews >= 2).length;

      const matchedQuizzes = quizzes.filter(
        (q) => q.bestScore && matchesKeywords(`${q.title} ${q.topic}`, sys.keywords)
      );
      const quizPctAvg =
        matchedQuizzes.length > 0
          ? Math.round(
              matchedQuizzes.reduce(
                (sum, q) => sum + ((q.bestScore!.earned / Math.max(1, q.bestScore!.total)) * 100),
                0
              ) / matchedQuizzes.length
            )
          : null;

      const matchedCases = cases.filter((c) =>
        matchesKeywords(`${c.title} ${c.systemTag} ${(c as any).chiefComplaint || c.patientVignette}`, sys.keywords)
      );
      const totalObjectives = matchedCases.reduce((s, c) => s + c.learningObjectives.length, 0);
      const masteredObjectives = matchedCases.reduce(
        (s, c) => s + c.learningObjectives.filter((o) => o.mastered).length,
        0
      );

      const matchedOsce = osceAttempts.filter((a) =>
        matchesKeywords(`${a.stationTitle || ""} ${a.specialty || ""}`, sys.keywords)
      );
      const osceAvg =
        matchedOsce.length > 0
          ? Math.round(matchedOsce.reduce((s, a) => s + (a.scorePct || 0), 0) / matchedOsce.length)
          : null;

      const unresolvedWeak = weakSpots.filter(
        (w) => !w.resolved && matchesKeywords(`${w.topic} ${w.detail}`, sys.keywords)
      ).length;

      const uworldCount = customUWorldBanks.filter((b) =>
        matchesKeywords(`${b.title} ${b.system}`, sys.keywords)
      ).reduce((s, b) => s + b.questions.length, 0);

      const signals: number[] = [];
      if (matchedCards.length > 0) signals.push(Math.round((matureCards / matchedCards.length) * 100));
      if (quizPctAvg !== null) signals.push(quizPctAvg);
      if (totalObjectives > 0) signals.push(Math.round((masteredObjectives / totalObjectives) * 100));
      if (osceAvg !== null) signals.push(osceAvg);

      const rawMastery =
        signals.length > 0
          ? Math.max(
              0,
              Math.min(
                100,
                Math.round(signals.reduce((a, b) => a + b, 0) / signals.length) - unresolvedWeak * 6
              )
            )
          : null;

      return {
        ...sys,
        totalCards: matchedCards.length,
        matureCards,
        quizPctAvg,
        quizCount: matchedQuizzes.length,
        totalObjectives,
        masteredObjectives,
        osceAvg,
        osceCount: matchedOsce.length,
        uworldCount,
        unresolvedWeak,
        masteryPct: rawMastery,
      };
    });

    const scoredRows = rows.filter((r) => r.masteryPct !== null);
    const overallMastery =
      scoredRows.length > 0
        ? Math.round(scoredRows.reduce((s, r) => s + (r.masteryPct || 0), 0) / scoredRows.length)
        : null;

    const weakest = [...rows].sort((a, b) => {
      if (a.unresolvedWeak !== b.unresolvedWeak) return b.unresolvedWeak - a.unresolvedWeak;
      const am = a.masteryPct ?? -1;
      const bm = b.masteryPct ?? -1;
      return am - bm;
    })[0];

    return { rows, overallMastery, weakest };
  }, [decks, quizzes, cases, weakSpots, customUWorldBanks, syncedOsceAttempts]);

  return (
    <div className="flex-1 flex flex-col h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden">
      {/* Top Header Strip */}
      <div className="shrink-0 px-4 sm:px-6 py-3 border-b border-[var(--border-dim)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[var(--color-accent)] text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div>
            <h1 className="font-display text-base sm:text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Exams &amp; Active Practice
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Quizzes, Q-Banks, and active study drills
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 bg-[var(--bg-elevated)] border border-[var(--border-dim)] p-1 rounded-xl overflow-x-auto no-scrollbar">
          {[
            { id: "quiz", label: "Quick Quiz", icon: HelpCircle },
            { id: "exam_sim", label: "Practice Q-Bank", icon: Clock },
            { id: "turbo_pack", label: "Turbo Pack", icon: Zap },
            { id: "smart_study", label: "Smart Study", icon: Flame },
            { id: "teach_back", label: "Teach-Back", icon: Brain },
            { id: "socratic", label: "Socratic Tutor", icon: MessageSquare },
            { id: "mnemonic", label: "Mnemonic Maker", icon: Key },
            { id: "focus_stats", label: "Focus & Stats", icon: Timer },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as StudyLabTab)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--bg-surface)] text-[var(--color-accent)] border border-[var(--border-dim)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {/* ================================================================= */}
        {/* TAB 1: QUIZ LAB                                                  */}
        {/* ================================================================= */}
        {activeTab === "quiz" && (
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Generator Card with Drop Box */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-dim)] pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--color-accent)]" />
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">Generate Single-Best-Answer MCQs</h2>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[var(--text-muted)]">Count:</span>
                    {[3, 5, 8, 10].map((c) => (
                      <button
                        key={c}
                        onClick={() => setQuizCount(c)}
                        className={`px-2 py-0.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                          quizCount === c
                            ? "bg-[var(--color-accent)] text-white border-[var(--color-accent)]"
                            : "border-[var(--border-dim)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[var(--text-muted)]">Difficulty:</span>
                    <select
                      value={quizDifficulty}
                      onChange={(e) => setQuizDifficulty(e.target.value as any)}
                      className="px-2 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs"
                    >
                      <option value="standard">Standard MBChB</option>
                      <option value="exam_crunch">Exam Crunch / High Yield</option>
                      <option value="expert">Senior Registrar / Expert</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                      Medical Topic or Clinical Syndrome
                    </label>
                    <input
                      type="text"
                      value={quizTopic}
                      onChange={(e) => setQuizTopic(e.target.value)}
                      placeholder="e.g. Community Acquired Pneumonia, Glomerulonephritis, Cushing Syndrome..."
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs outline-none focus:border-[var(--color-accent)]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                      Paste Notes or Learning Objectives (Optional)
                    </label>
                    <textarea
                      rows={4}
                      value={quizNotes}
                      onChange={(e) => setQuizNotes(e.target.value)}
                      placeholder="Paste textbook excerpts, pharmacology notes, or clinical guidelines..."
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs outline-none focus:border-[var(--color-accent)]"
                    />
                  </div>
                </div>

                {/* Drop Box for Lecture Notes / PDF */}
                <div className="flex flex-col justify-between space-y-3">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      Or Drop Lecture Handout / PDF File
                    </span>
                    <FileDropzone
                      compact
                      title="Drop lecture slides or PDF here"
                      subtitle="Extracts text directly into the Quiz Generator"
                      onFilesSelected={async (files) => {
                        if (files.length > 0) {
                          const file = files[0];
                          const parsed = await extractAnyFile(file, { maxPdfPages: 25 });
                          setQuizNotes((prev) =>
                            [prev.trim(), parsed.fullText || parsed.previewText].filter(Boolean).join("\n\n").slice(0, 8000)
                          );
                          if (!quizTopic) {
                            setQuizTopic(file.name.replace(/\.[^/.]+$/, ""));
                          }
                        }
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Wrong answers automatically save to Weak Spots
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleBuildOfflineQuiz()}
                        disabled={!quizTopic.trim() && !quizNotes.trim() && decks.length === 0}
                        title="Generate an offline MCQ drill directly from your pasted notes or saved flashcard decks"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer"
                      >
                        <WifiOff className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Build Offline Quiz
                      </button>
                      <button
                        onClick={handleGenerateQuiz}
                        disabled={isGeneratingQuiz || (!quizTopic.trim() && !quizNotes.trim())}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--color-accent)] hover:opacity-90 text-white text-xs font-semibold transition-all shadow-sm disabled:opacity-50 cursor-pointer"
                      >
                        {isGeneratingQuiz ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Generating SBAs...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" />
                            Generate Practice Quiz
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {quizGenError && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{quizGenError}</span>
                </div>
              )}

              {activeWeakSpots.length > 0 && (
                <div className="pt-3 border-t border-[var(--border-dim)] flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 min-w-0">
                    <Target className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    <span className="truncate">
                      Weak spots ({activeWeakSpots.length}): {activeWeakSpots.slice(0, 3).map((w) => w.topic).join(" · ")}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const top = activeWeakSpots.slice(0, 4).map((w) => w.topic);
                      setQuizTopic(`Targeted Review: ${top[0]}`);
                      setQuizNotes(
                        activeWeakSpots
                          .slice(0, 4)
                          .map((w) => `${w.topic} (${w.missCount}x missed): ${w.detail}`)
                          .join("\n")
                      );
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--color-accent)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Fill Weak Spots into Generator
                  </button>
                </div>
              )}
            </div>

            {/* Saved Quizzes Library (Offline & Synced Across Devices) */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[var(--color-accent)]" />
                  <h2 className="text-sm font-bold">Saved Offline Quizzes ({allAvailableQuizzes.length})</h2>
                </div>
                <span className="text-xs text-[var(--text-muted)]">
                  Synced via cloud &amp; ready offline
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {allAvailableQuizzes.map((qz) => {
                  const isCurrent = activeQuiz?.id === qz.id || activeQuiz?.id === `${qz.id}-missed`;
                  const isSeed = qz.id === SEED_OFFLINE_QUIZ.id;
                  const bestPct = qz.bestScore
                    ? Math.round((qz.bestScore.earned / Math.max(1, qz.bestScore.total)) * 100)
                    : null;
                  return (
                    <div
                      key={qz.id}
                      className={`p-3 rounded-xl border transition-colors flex items-start justify-between gap-2 ${
                        isCurrent
                          ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                          : "border-[var(--border-dim)] bg-[var(--bg-elevated)]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectSavedQuiz(qz)}
                        className="text-left flex-1 min-w-0 space-y-1 cursor-pointer"
                      >
                        <div className="text-xs font-bold truncate text-[var(--text-primary)]">
                          {qz.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] tabular-nums truncate">
                          {qz.questions.length} Qs · {qz.difficulty.replace("_", " ")}
                          {bestPct !== null ? ` · Best ${bestPct}%` : ""}
                        </div>
                      </button>
                      {!isSeed && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteQuiz(qz.id);
                            if (activeQuiz?.id === qz.id) {
                              const next = allAvailableQuizzes.find((item) => item.id !== qz.id) || SEED_OFFLINE_QUIZ;
                              handleSelectSavedQuiz(next);
                            }
                          }}
                          title="Delete saved quiz"
                          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quiz Player / Review */}
            {activeQuiz && activeQuiz.questions.length > 0 && (
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-dim)] pb-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[var(--color-accent)]">
                        {activeQuiz.topic}
                      </span>
                      <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                      <span className="text-[var(--text-muted)] tabular-nums">
                        Question {currentQuestionIndex + 1} of {activeQuiz.questions.length}
                      </span>
                    </div>
                    <h2 className="text-base font-bold mt-0.5">{activeQuiz.title}</h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleShuffleQuestions}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-medium hover:bg-[var(--bg-elevated)] cursor-pointer"
                      title="Shuffle questions order"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      Shuffle
                    </button>

                    <button
                      onClick={() => {
                        setSelectedAnswers({});
                        setShowExplanation({});
                        setCurrentQuestionIndex(0);
                        setQuizFinished(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-medium hover:bg-[var(--bg-elevated)] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                  </div>
                </div>

                {/* Completion Summary Card */}
                {quizFinished && (
                  <div className="rounded-2xl border border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[var(--color-accent)] text-white flex items-center justify-center shrink-0">
                          <Award className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[var(--text-primary)]">
                            Quiz Complete ·{" "}
                            <span className="tabular-nums">
                              {quizScoreStats.earned}/{quizScoreStats.total} (
                              {Math.round(
                                (quizScoreStats.earned / Math.max(1, quizScoreStats.total)) * 100
                              )}
                              %)
                            </span>
                          </div>
                          <div className="text-xs text-[var(--text-muted)]">
                            {quizScoreStats.missedCount === 0
                              ? "Clean sweep — zero missed items."
                              : `${quizScoreStats.missedCount} missed question${quizScoreStats.missedCount === 1 ? "" : "s"} logged to Weak Spots.`}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {quizScoreStats.missedCount > 0 && (
                          <button
                            type="button"
                            onClick={handleRetakeMissedQuestions}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Retake Missed ({quizScoreStats.missedCount})
                          </button>
                        )}
                        {onSaveCardsToRecall && (
                          <button
                            type="button"
                            onClick={handleConvertMissedToFlashcards}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] hover:opacity-90 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Layers className="w-3.5 h-3.5" />
                            {quizScoreStats.missedCount > 0
                              ? "Make Flashcards from Missed"
                              : "Save Quiz as Flashcards"}
                          </button>
                        )}
                      </div>
                    </div>
                    {convertedCardsNotice && (
                      <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{convertedCardsNotice}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Question Stem */}
                {(() => {
                  const q = activeQuiz.questions[currentQuestionIndex];
                  if (!q) return null;
                  const answered = selectedAnswers[q.id] !== undefined;
                  const selectedIdx = selectedAnswers[q.id];
                  const isCorrect = selectedIdx === q.correctIndex;

                  return (
                    <div className="space-y-5">
                      <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)]">
                        <p className="text-sm font-medium leading-relaxed">{q.stem}</p>
                      </div>

                      {/* Options */}
                      <div className="space-y-2.5">
                        {q.options.map((option, idx) => {
                          const optionLetter = String.fromCharCode(65 + idx);
                          let btnStyle = "border-[var(--border-dim)] hover:border-[var(--color-accent)] hover:bg-[var(--bg-elevated)]";

                          if (answered) {
                            if (idx === q.correctIndex) {
                              btnStyle = "border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 font-semibold";
                            } else if (idx === selectedIdx && !isCorrect) {
                              btnStyle = "border-rose-500 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200 line-through";
                            } else {
                              btnStyle = "border-[var(--border-dim)] opacity-60";
                            }
                          }

                          return (
                            <button
                              key={idx}
                              onClick={() => handleSelectOption(q.id, idx, q.correctIndex, q.topicTag, q.clinicalPearl)}
                              disabled={answered}
                              className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 text-xs leading-relaxed cursor-pointer ${btnStyle}`}
                            >
                              <span className="w-5 h-5 rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-bold flex items-center justify-center shrink-0">
                                {optionLetter}
                              </span>
                              <span className="flex-1">{option}</span>
                              {answered && idx === q.correctIndex && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              )}
                              {answered && idx === selectedIdx && !isCorrect && (
                                <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Explanation Section */}
                      {answered && (
                        <div className="rounded-2xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-sky-900 dark:text-sky-200">
                              <Lightbulb className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                              <span>Clinical Explanation &amp; Rationale</span>
                            </div>
                            <span
                              className={`text-xs font-semibold ${
                                isCorrect ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"
                              }`}
                            >
                              {isCorrect ? "Correct Choice" : "Incorrect · Logged to Weak Spots"}
                            </span>
                          </div>

                          <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                            {q.explanation}
                          </p>

                          {q.whyDistractorsWrong && q.whyDistractorsWrong.length > 0 && (
                            <div className="border-t border-sky-200/60 dark:border-sky-800/60 pt-2 space-y-1">
                              <span className="text-[11px] font-bold text-sky-800 dark:text-sky-300">
                                Distractor Analysis:
                              </span>
                              <ul className="list-disc list-inside text-[11px] text-[var(--text-muted)] space-y-0.5">
                                {q.whyDistractorsWrong.map((dist, dIdx) => (
                                  <li key={dIdx}>{dist}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {q.clinicalPearl && (
                            <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-sky-300 dark:border-sky-700 text-xs text-[var(--text-primary)] flex items-start gap-2">
                              <Award className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-bold">Exam Pearl: </span>
                                {q.clinicalPearl}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Question Navigation Footer */}
                      <div className="flex items-center justify-between border-t border-[var(--border-dim)] pt-4">
                        <button
                          onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
                          disabled={currentQuestionIndex === 0}
                          className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-medium hover:bg-[var(--bg-elevated)] disabled:opacity-40 cursor-pointer"
                        >
                          Previous Question
                        </button>

                        <div className="flex items-center gap-1.5">
                          {activeQuiz.questions.map((_, i) => {
                            const isAnswered = selectedAnswers[activeQuiz.questions[i].id] !== undefined;
                            const isCurr = i === currentQuestionIndex;
                            return (
                              <button
                                key={i}
                                onClick={() => setCurrentQuestionIndex(i)}
                                className={`w-6 h-6 rounded-lg text-xs font-semibold tabular-nums flex items-center justify-center transition-all cursor-pointer ${
                                  isCurr
                                    ? "bg-[var(--color-accent)] text-white"
                                    : isAnswered
                                    ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300"
                                    : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                                }`}
                              >
                                {i + 1}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          onClick={() => setCurrentQuestionIndex((prev) => Math.min(activeQuiz.questions.length - 1, prev + 1))}
                          disabled={currentQuestionIndex === activeQuiz.questions.length - 1}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-medium hover:opacity-90 disabled:opacity-40 cursor-pointer"
                        >
                          Next Question
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 2: TEACH-BACK SIMULATOR                                      */}
        {/* ================================================================= */}
        {activeTab === "teach_back" && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Brain className="w-5 h-5 text-[var(--color-accent)]" />
                  <h2 className="text-base font-bold">Teach-Back: Explain from Memory</h2>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Select a tough clinical topic and write or dictate your understanding without looking at notes. The AI assesses your pathophysiological depth, omissions, and exam traps.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)] mr-1">
                    High-yield starters:
                  </span>
                  {STARTER_TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTbTopic(t)}
                      className="px-2.5 py-1 rounded-lg border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                    Topic to Explain
                  </label>
                  <input
                    type="text"
                    value={tbTopic}
                    onChange={(e) => setTbTopic(e.target.value)}
                    placeholder="e.g. Renin-Angiotensin-Aldosterone System, Staging of Heart Failure, Glasgow Coma Scale..."
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[var(--color-accent)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                    Your Memory Explanation (Teach the Attendings)
                  </label>
                  <textarea
                    rows={8}
                    value={tbExplanation}
                    onChange={(e) => setTbExplanation(e.target.value)}
                    placeholder="Explain the mechanism, anatomy, triggers, presentation, and management from memory as if teaching a junior peer..."
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[var(--color-accent)]"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {tbExplanation.length} characters written
                  </span>
                  <button
                    onClick={handleEvaluateTeachBack}
                    disabled={isEvaluatingTb || !tbTopic.trim() || !tbExplanation.trim()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--color-accent)] hover:opacity-90 text-white text-xs font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    {isEvaluatingTb ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Evaluating Clinical Precision...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Grade My Teach-Back
                      </>
                    )}
                  </button>
                </div>
              </div>

              {tbError && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs">
                  {tbError}
                </div>
              )}
            </div>

            {/* Evaluation Results Card */}
            {tbResult && (
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-dim)] pb-4">
                  <div>
                    <span className="text-xs font-bold text-[var(--color-accent)]">
                      Teach-Back Evaluation
                    </span>
                    <h3 className="text-lg font-bold">{tbResult.topic}</h3>
                  </div>

                  {/* Score Gauge */}
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-xs text-[var(--text-muted)] block">Recall Score</span>
                      <span className="text-2xl font-black tabular-nums text-[var(--color-accent)]">
                        {tbResult.score}/100
                      </span>
                    </div>
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-white text-xs ${
                      tbResult.score >= 80 ? "bg-emerald-600" : tbResult.score >= 60 ? "bg-amber-500" : "bg-rose-500"
                    }`}>
                      {tbResult.score >= 80 ? "Honors" : tbResult.score >= 60 ? "Pass" : "Review"}
                    </div>
                  </div>
                </div>

                {/* 3 Pillars: Nailed, Gaps, Misconceptions */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Accurate Concepts Nailed</span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-emerald-900 dark:text-emerald-200">
                      {tbResult.keyAccuracies.map((item, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-emerald-500 font-bold">✓</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300 text-xs font-bold">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Missing Knowledge Gaps</span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
                      {tbResult.missingGaps.map((item, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-amber-500 font-bold">!</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/20 p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-rose-800 dark:text-rose-300 text-xs font-bold">
                      <XCircle className="w-4 h-4" />
                      <span>Misconceptions / Traps</span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-rose-900 dark:text-rose-200">
                      {tbResult.misconceptions.map((item, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-rose-500 font-bold">✕</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Examiner Feedback & Action */}
                <div className="p-4 rounded-xl bg-[var(--bg-elevated)] space-y-2 text-xs">
                  <div className="font-bold flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-[var(--color-accent)]" />
                    <span>Senior Examiner Feedback:</span>
                  </div>
                  <p className="leading-relaxed">{tbResult.examinerFeedback}</p>
                  <div className="pt-2 border-t border-[var(--border-dim)] flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--color-accent)]">
                      Recommended Follow-up: {tbResult.nextAction}
                    </span>
                    {tbResult.missingGaps.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onLogWeakSpot(
                            tbResult.topic,
                            "quiz",
                            `Teach-Back (${tbResult.score}/100): ${tbResult.missingGaps.slice(0, 2).join("; ")}`
                          )
                        }
                        className="px-3 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs font-semibold hover:bg-[var(--bg-canvas)] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Log Gaps to Weak Spots
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Saved Teach-Back History */}
            {teachBackHistory.length > 0 && (
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <History className="w-4 h-4 text-[var(--color-accent)]" />
                    Past Teach-Back Evaluations ({teachBackHistory.length})
                  </h3>
                  <span className="text-xs text-[var(--text-muted)]">
                    Saved offline &amp; synced across devices
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {teachBackHistory.map((item, idx) => {
                    const itemId = item.id || `tb-${item.assessedAt}-${idx}`;
                    const isSelected = tbResult?.assessedAt === item.assessedAt && tbResult?.topic === item.topic;
                    return (
                      <div
                        key={itemId}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          isSelected
                            ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                            : "border-[var(--border-dim)] bg-[var(--bg-elevated)]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setTbResult(item)}
                          className="text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <div className="text-xs font-bold truncate">{item.topic}</div>
                          <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                            Score {item.score}/100 · {new Date(item.assessedAt).toLocaleDateString()}
                          </div>
                        </button>
                        {onDeleteTeachBack && item.id && (
                          <button
                            type="button"
                            onClick={() => onDeleteTeachBack(item.id!)}
                            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-rose-600 shrink-0 cursor-pointer"
                            title="Delete evaluation"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: SOCRATIC TUTOR                                            */}
        {/* ================================================================= */}
        {activeTab === "socratic" && (
          <div className="max-w-4xl mx-auto flex flex-col h-[650px] rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] shadow-sm overflow-hidden">
            {/* Socratic Top Bar */}
            <div className="p-4 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)] space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-[var(--color-accent)]" />
                    Socratic Registrar Dialogue
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    The attending will never simply give you the answer. They ask one question at a time and provide subtle hints.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={socraticTopic}
                    onChange={(e) => setSocraticTopic(e.target.value)}
                    placeholder="Focus topic / Case..."
                    className="px-2.5 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs outline-none focus:border-[var(--color-accent)] w-48"
                  />
                  <button
                    onClick={() => {
                      setSocraticError(null);
                      setSocraticMessages([
                        {
                          id: `soc-reset-${Date.now()}`,
                          role: "tutor",
                          text: `Let's discuss ${socraticTopic || "clinical pathophysiology"}. What initial symptom or vital sign disturbance catches your clinical eye first?`,
                          timestamp: Date.now(),
                        },
                      ]);
                    }}
                    className="px-3 py-1 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Start Case
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[var(--text-muted)] mr-1">
                  Quick cases:
                </span>
                {STARTER_TOPICS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setSocraticTopic(t);
                      setSocraticError(null);
                      setSocraticMessages([
                        {
                          id: `soc-reset-${Date.now()}`,
                          role: "tutor",
                          text: `Let's examine ${t}. What initial clinical feature, risk factor, or physiological mechanism do you check first?`,
                          timestamp: Date.now(),
                        },
                      ]);
                    }}
                    className="px-2 py-0.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)] text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Conversation Flow */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {socraticMessages.map((m) => {
                const isStudent = m.role === "student";
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isStudent ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed space-y-2 ${
                        isStudent
                          ? "bg-[var(--color-accent)] text-white rounded-br-xs"
                          : "bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-bl-xs border border-[var(--border-dim)]"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{m.text}</p>

                      {!isStudent && m.hint && (
                        <div className="mt-2 p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[11px] flex items-start gap-1.5">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <span><strong>Hint: </strong>{m.hint}</span>
                        </div>
                      )}

                      {!isStudent && m.isConceptMastered && (
                        <div className="mt-2 p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 text-[11px] font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>Concept Mastered! Excellent clinical deduction.</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {isSocraticThinking && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] p-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--color-accent)]" />
                  <span>The Registrar is evaluating your response...</span>
                </div>
              )}

              {socraticError && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{socraticError}</span>
                </div>
              )}
            </div>

            {/* Input Bar */}
            <div className="p-3 border-t border-[var(--border-dim)] bg-[var(--bg-surface)] flex items-center gap-2">
              <input
                type="text"
                value={socraticInput}
                onChange={(e) => setSocraticInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendSocraticMessage()}
                placeholder="Explain your thinking or ask a question to the attending..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[var(--color-accent)]"
              />
              <button
                onClick={handleSendSocraticMessage}
                disabled={!socraticInput.trim() || isSocraticThinking}
                className="p-2.5 rounded-xl bg-[var(--color-accent)] text-white hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 4: MNEMONIC MAKER                                            */}
        {/* ================================================================= */}
        {activeTab === "mnemonic" && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Key className="w-5 h-5 text-[var(--color-accent)]" />
                  <h2 className="text-base font-bold">Mnemonic Maker: 3 Memory Retention Styles</h2>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Enter any challenging anatomical list, pharmacology table, or diagnostic criteria. The AI generates an Acronym, a Visual Story memory palace, and a Clinical Bedside Rhyme.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[var(--text-muted)]">
                    Topic / Condition
                  </label>
                  <input
                    type="text"
                    value={mnemonicTopic}
                    onChange={(e) => setMnemonicTopic(e.target.value)}
                    placeholder="e.g. Acute Pancreatitis causes, Facial Nerve branches..."
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[var(--color-accent)]"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[var(--text-muted)]">
                    Key Items / List to Remember
                  </label>
                  <input
                    type="text"
                    value={mnemonicNotes}
                    onChange={(e) => setMnemonicNotes(e.target.value)}
                    placeholder="e.g. Gallstones, Ethanol, Trauma, Steroids, Mumps, Autoimmune..."
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[var(--color-accent)]"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={handleGenerateMnemonic}
                  disabled={isGeneratingMnemonic || (!mnemonicTopic.trim() && !mnemonicNotes.trim())}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--color-accent)] hover:opacity-90 text-white text-xs font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isGeneratingMnemonic ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Forging 3 Mnemonics...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Generate 3 Mnemonic Styles
                    </>
                  )}
                </button>
              </div>

              {mnemonicError && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{mnemonicError}</span>
                </div>
              )}
            </div>

            {/* Mnemonics Result Grid */}
            {mnemonicsList.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    Active Mnemonic Set · Saved locally &amp; synced across devices
                  </span>
                  {onSaveCardsToRecall && (
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveMnemonicsToFlashcards(
                          mnemonicTopic || savedMnemonics[0]?.topic || "Medical Mnemonic",
                          mnemonicsList
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] hover:opacity-90 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      Save Set to Flashcards
                    </button>
                  )}
                </div>
                {mnemonicFlashcardNotice && (
                  <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{mnemonicFlashcardNotice}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {mnemonicsList.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <span className="text-[11px] font-semibold text-[var(--color-accent)] block">
                          {m.type === "acronym" ? "Style 1 · Acronym" : m.type === "visual_story" ? "Style 2 · Visual Story" : "Style 3 · Clinical Anchor"}
                        </span>
                        <h4 className="text-sm font-bold text-[var(--text-primary)]">{m.title}</h4>
                        <div className="p-2 rounded-xl bg-[var(--bg-elevated)] text-xs font-mono font-bold text-[var(--color-accent)]">
                          {m.mnemonic}
                        </div>

                        {/* Letter Breakdown Table */}
                        <div className="space-y-1 pt-1 text-xs">
                          {m.breakdown.map((b, bIdx) => (
                            <div key={bIdx} className="flex items-start gap-2 border-b border-[var(--border-dim)] pb-0.5">
                              <span className="font-bold text-[var(--color-accent)] w-4">{b.letterOrSymbol}</span>
                              <span className="text-[var(--text-muted)]">{b.meaning}</span>
                            </div>
                          ))}
                        </div>

                        <p className="text-[11px] text-[var(--text-muted)] italic pt-1">
                          &ldquo;{m.storyOrAnchor}&rdquo;
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[var(--border-dim)] text-[10px] text-[var(--text-muted)]">
                        <strong>Trick: </strong>{m.memoryTrick}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Saved Mnemonics Library */}
            {savedMnemonics.length > 0 && (
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <History className="w-4 h-4 text-[var(--color-accent)]" />
                    Saved Mnemonic Sets ({savedMnemonics.length})
                  </h3>
                  <span className="text-xs text-[var(--text-muted)]">
                    Available offline across synced devices
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {savedMnemonics.map((set) => (
                    <div
                      key={set.id}
                      className="p-3 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setMnemonicsList(set.items);
                          setMnemonicTopic(set.topic);
                          setMnemonicFlashcardNotice(null);
                        }}
                        className="text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <div className="text-xs font-bold truncate">{set.topic}</div>
                        <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {set.items.length} styles · {new Date(set.createdAt).toLocaleDateString()}
                        </div>
                      </button>
                      {onDeleteMnemonicSet && (
                        <button
                          type="button"
                          onClick={() => onDeleteMnemonicSet(set.id)}
                          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-rose-600 shrink-0 cursor-pointer"
                          title="Delete mnemonic set"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 5: FOCUS & STATS (POMODORO & 7-DAY STUDY CHART)              */}
        {/* ================================================================= */}
        {activeTab === "focus_stats" && (
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Pomodoro Timer Card */}
            <div className="rounded-3xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-8 shadow-sm text-center relative overflow-hidden">
              <div className="inline-flex items-center gap-1.5 p-1 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-dim)] mb-6">
                {[
                  { id: "focus", label: "25m Deep Focus" },
                  { id: "shortBreak", label: "5m Short Break" },
                  { id: "longBreak", label: "15m Long Break" },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    onClick={() => switchTimerMode(mode.id as any)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      timerMode === mode.id
                        ? "bg-[var(--color-accent)] text-white shadow-xs"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {/* Digital Countdown */}
              <div className="text-6xl font-black tracking-tight text-[var(--text-primary)] mb-6 font-mono">
                {formatTimer(secondsRemaining)}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-center gap-4">
                <button
                  onClick={() => setIsTimerRunning(!isTimerRunning)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[var(--color-accent)] hover:brightness-110 text-white text-sm font-bold shadow-md transition-all cursor-pointer"
                >
                  {isTimerRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                  {isTimerRunning ? "Pause Timer" : "Start Session"}
                </button>
                <button
                  onClick={() => switchTimerMode(timerMode)}
                  className="p-3 rounded-2xl border border-[var(--border-dim)] hover:bg-[var(--bg-elevated)] transition-all cursor-pointer"
                  title="Reset Timer"
                >
                  <RotateCcw className="w-5 h-5 text-[var(--text-muted)]" />
                </button>
              </div>
            </div>

            {/* Streak & Weekly Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                  <Flame className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-[var(--text-muted)] block font-medium">Study Streak</span>
                  <span className="text-2xl font-black text-[var(--text-primary)]">{studyStats.currentStreakDays} Days</span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block font-semibold">
                    Best: {studyStats.bestStreakDays} days
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] flex items-center justify-center shrink-0">
                  <Timer className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-[var(--text-muted)] block font-medium">Total Pomodoros</span>
                  <span className="text-2xl font-black text-[var(--text-primary)]">{studyStats.totalPomodoros} Cycles</span>
                  <span className="text-[10px] text-[var(--text-muted)] block">
                    {studyStats.totalPomodoros * 25} minutes focused
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-[var(--text-muted)] block font-medium">Active Weak Spots</span>
                  <span className="text-2xl font-black text-[var(--text-primary)]">{weakSpots.filter((w) => !w.resolved).length} Topics</span>
                  <span className="text-[10px] text-[var(--text-muted)] block">
                    Saved from missed MCQs
                  </span>
                </div>
              </div>
            </div>

            {/* 7-Day Visual Study Chart */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2 text-[var(--text-primary)]">
                    <TrendingUp className="w-4 h-4 text-[var(--color-accent)]" />
                    7-Day Study Minutes & Questions History
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Track your daily cognitive load and active question practice.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2 pt-4 items-end h-44 border-b border-[var(--border-dim)] pb-3">
                {last7DaysData.map((d, idx) => {
                  const heightPercent = Math.min(100, Math.max(10, Math.round((d.minutes / maxMinutes) * 100)));
                  return (
                    <div key={idx} className="flex flex-col items-center gap-2 h-full justify-end">
                      <span className="text-[10px] text-[var(--text-muted)] font-mono tabular-nums">
                        {d.minutes}m
                      </span>
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className="w-full max-w-[40px] rounded-t-xl bg-[var(--color-accent)] opacity-85 hover:opacity-100 transition-all"
                        title={`${d.date}: ${d.minutes} min, ${d.questions} questions`}
                      />
                      <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                        {d.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* System Mastery Heatmap & Exam Analytics */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2 text-[var(--text-primary)]">
                    <Award className="w-4 h-4 text-[var(--color-accent)]" />
                    Cross-Workspace System Mastery Heatmap
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Aggregates Active Recall maturity, Quiz &amp; Q-Bank scores, Case objectives, OSCE attempts, and unresolved Weak Spots.
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {systemAnalytics.overallMastery !== null && (
                    <span className="text-xs font-bold tabular-nums text-[var(--color-accent)]">
                      Overall Readiness: {systemAnalytics.overallMastery}%
                    </span>
                  )}
                  {systemAnalytics.weakest && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuizTopic(`${systemAnalytics.weakest.label} Targeted Review`);
                        setQuizNotes(
                          weakSpots
                            .filter((w) => !w.resolved)
                            .slice(0, 4)
                            .map((w) => `${w.topic}: ${w.detail}`)
                            .join("\n")
                        );
                        setActiveTab("quiz");
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[var(--color-accent)] hover:opacity-90 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Drill {systemAnalytics.weakest.label}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {systemAnalytics.rows.map((sys) => {
                  const barPct = sys.masteryPct ?? 0;
                  const tone =
                    sys.masteryPct === null
                      ? "bg-[var(--text-muted)]/30"
                      : sys.masteryPct >= 75
                      ? "bg-emerald-500"
                      : sys.masteryPct >= 50
                      ? "bg-amber-500"
                      : "bg-rose-500";
                  return (
                    <div
                      key={sys.id}
                      className="p-4 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                          {sys.label}
                        </span>
                        <span className="text-xs font-mono font-bold tabular-nums text-[var(--color-accent)] shrink-0">
                          {sys.masteryPct !== null ? `${sys.masteryPct}%` : "No data"}
                        </span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                        <div className={`h-full transition-all ${tone}`} style={{ width: `${barPct}%` }} />
                      </div>

                      <div className="text-[11px] text-[var(--text-muted)] tabular-nums space-y-0.5">
                        <div>
                          Cards: {sys.matureCards}/{sys.totalCards} mature · Quiz:{" "}
                          {sys.quizPctAvg !== null ? `${sys.quizPctAvg}%` : "—"}
                        </div>
                        <div>
                          Cases: {sys.masteredObjectives}/{sys.totalObjectives} · OSCE:{" "}
                          {sys.osceAvg !== null ? `${sys.osceAvg}%` : "—"}
                          {sys.unresolvedWeak > 0 ? (
                            <span className="text-rose-600 dark:text-rose-400 font-semibold">
                              {" "}· {sys.unresolvedWeak} weak spot{sys.unresolvedWeak === 1 ? "" : "s"}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Weak Spots Recovery Panel */}
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2 text-[var(--text-primary)]">
                    <Target className="w-4 h-4 text-rose-500" />
                    Weak Spots Recovery Queue ({activeWeakSpots.length})
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Topics automatically logged from missed quiz questions, flashcards, or Teach-Back gaps.
                  </p>
                </div>
              </div>

              {activeWeakSpots.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-dim)] rounded-xl">
                  No unresolved weak spots right now. Missed SBA quiz items will appear here automatically.
                </div>
              ) : (
                <div className="space-y-2">
                  {activeWeakSpots.map((w) => (
                    <div
                      key={w.id}
                      className="p-3.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-bold flex items-center gap-2 text-[var(--text-primary)]">
                          <span className="truncate">{w.topic}</span>
                          <span className="text-[11px] font-normal text-[var(--text-muted)] tabular-nums shrink-0">
                            {w.missCount}x missed · {w.source}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {w.detail}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setQuizTopic(w.topic);
                            setQuizNotes(w.detail);
                            setActiveTab("quiz");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[var(--color-accent)] hover:brightness-110 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Quiz Topic
                        </button>
                        {onSaveCardsToRecall && (
                          <button
                            type="button"
                            onClick={() => {
                              onSaveCardsToRecall(
                                `Weak Spot: ${w.topic.slice(0, 36)}`,
                                "Targeted Review",
                                [
                                  {
                                    front: `Weak Spot Review (${w.topic}): Key reasoning & red flags?`,
                                    back: w.detail || `Review core diagnostic criteria, differentials, and SA STG management for ${w.topic}.`,
                                    clinicalPearl: `Logged ${w.missCount}x from ${w.source} — retest after 24 hours.`,
                                    highYieldTag: w.topic.slice(0, 32),
                                  },
                                ]
                              );
                              setCardSavedWeakIds((prev) => ({ ...prev, [w.id]: true }));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Layers className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                            {cardSavedWeakIds[w.id] ? "Card Saved ✓" : "Make Card"}
                          </button>
                        )}
                        {onAddTaskToPlanner && (
                          <button
                            type="button"
                            onClick={() => {
                              onAddTaskToPlanner({
                                title: `Remediation Drill: ${w.topic}`,
                                category: "qbank",
                                dayLabel: "Today",
                                suggestedTime: "19:00",
                                durationMinutes: 20,
                                gentleTip: w.detail.slice(0, 120),
                                completed: false,
                              });
                              setScheduledWeakIds((prev) => ({ ...prev, [w.id]: true }));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Calendar className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                            {scheduledWeakIds[w.id] ? "Scheduled ✓" : "+ Planner"}
                          </button>
                        )}
                        {onResolveWeakSpot && (
                          <button
                            type="button"
                            onClick={() => onResolveWeakSpot(w.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <BookmarkCheck className="w-3.5 h-3.5" />
                            Resolve
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "turbo_pack" && (
          <TurboPackTab
            profile={profile}
            track={track}
            packs={turboPacks}
            onSavePack={(pack) => onSaveTurboPack?.(pack)}
            onDeletePack={(id) => onDeleteTurboPack?.(id)}
            onSaveQuizToLab={(quiz) => {
              onSaveQuiz(quiz);
              handleSelectSavedQuiz(quiz);
              setActiveTab("quiz");
            }}
            onSaveCardsToRecall={onSaveCardsToRecall}
            onStartSmartStudyFromSet={(setItem) => {
              onSaveSmartStudySet?.(setItem);
              setRequestedSmartSet(setItem);
              setActiveTab("smart_study");
            }}
            onQueueAskLater={onQueueAskLater}
          />
        )}

        {activeTab === "smart_study" && (
          <SmartStudyTab
            track={track}
            smartStudySets={smartStudySets}
            onSaveSmartStudySet={(setItem) => onSaveSmartStudySet?.(setItem)}
            onDeleteSmartStudySet={(id) => onDeleteSmartStudySet?.(id)}
            quizzes={quizzes}
            decks={decks}
            weakSpots={weakSpots}
            onLogWeakSpot={onLogWeakSpot}
            onQueueAskLater={onQueueAskLater}
            onSaveCardsToRecall={onSaveCardsToRecall}
            requestedSet={requestedSmartSet}
          />
        )}

        {activeTab === "exam_sim" && (
          <UWorldExamBuilderView
            profile={profile}
            customBanks={customUWorldBanks}
            onSaveCustomBanks={onSaveCustomUWorldBanks}
            initialSelectedBankTitle={initialSelectedBankTitle}
            onConsumeInitialBank={onConsumeInitialBank}
            onSaveCardsToRecall={onSaveCardsToRecall}
          />
        )}
      </div>
    </div>
  );
};
