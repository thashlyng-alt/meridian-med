export type WorkspaceView =
  | "notebook"
  | "anatomy"
  | "cases"
  | "recall"
  | "study_lab"
  | "planner"
  | "courses"
  | "resources_vault"
  | "diagnostics_lab"
  | "osce_sim"
  | "ward_log"
  | "arcade"
  | "offline_backup"
  | "ai_vignettes"
  | "mastery_analytics"
  | "podcast_mode"
  | "peer_discussion"
  | "surgical_masterclass"
  | "atls_resus"
  | "pharmacology_matrix"
  | "ecg_lab"
  | "radiology_pacs"
  | "pediatric_pals"
  | "abg_wizard"
  | "ward_lexicon"
  | "biochem_pathways"
  | "histology_atlas"
  | "physiology_autonomics"
  | "obgyn_ctg"
  | "antimicrobial_guide"
  | "neuro_localizer"
  | "toxicology_antidotes"
  | "medical_genetics"
  | "immunology_lab"
  | "renal_physiology"
  | "pathway_canvas"
  | "scribe_lab"
  | "timetable";



export type WorkspacePresetId =
  | "custom"
  | "preclin_anatomy"
  | "clinical_ward"
  | "badr_osce"
  | "exam_crunch";

export type NotebookLayoutMode =
  | "three_pane"
  | "focus_chat"
  | "sources_chat"
  | "chat_studio"
  | "swapped_studio";

export type TutorMode = "synthesis" | "socratic" | "drill" | "planner";

export type ExamTrack =
  | "uct_preclin"
  | "uct_clinical"
  | "uct_final"
  | "amboss_intl";

export type ThinkingDepth = "balanced" | "deep";

export type BodySystemId =
  | "all"
  | "skeletal"
  | "muscular"
  | "cardiovascular"
  | "respiratory"
  | "nervous"
  | "digestive"
  | "renal"
  | "lymphatic"
  | "integumentary";

export type CourseId = string;

export type SpecificTermPeriod = string;

export type TermPeriod = "all" | SpecificTermPeriod;

export type CourseResourceKind =
  | "lecture_notes"
  | "learning_objectives"
  | "resource"
  | "case_notes"
  | "mcq_bank";

export type TutorPersona =
  | "study_buddy"
  | "amboss_attending"
  | "socratic_registrar"
  | "mnemonic_coach";

export type AccentTheme = "gemini" | "uct_navy" | "sage" | "coral";

export interface CustomQuickPrompt {
  id: string;
  label: string;
  prompt: string;
}

export interface CustomCourseDefinition {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  code: string;
}

export interface CustomTermDefinition {
  id: string;
  short: string;
  label: string;
}

export interface UserProfile {
  preferredName: string;
  salutation: string;
  institution: string;
  yearLabel: string;
  tutorPersona: TutorPersona;
  customInstructions: string;
  accentTheme: AccentTheme;
  visibleViews: WorkspaceView[];
  defaultView?: WorkspaceView;
  courseOrder?: CourseId[];
  activeWorkspacePreset?: WorkspacePresetId;
  notebookLayout?: NotebookLayoutMode;
  simpleMode?: boolean;
  quickPrompts: CustomQuickPrompt[];
  customCourses?: CustomCourseDefinition[];
  customTerms?: CustomTermDefinition[];
}

export interface CaseObjective {
  id: string;
  text: string;
  mastered: boolean;
}

export interface ClinicalCase {
  id: string;
  title: string;
  blockWeek: string;
  systemTag: Exclude<BodySystemId, "all">;
  courseId?: CourseId | "biomedical";
  termPeriod?: SpecificTermPeriod;
  priority: "high" | "medium" | "standard";
  pinned?: boolean;
  order?: number;
  patientVignette: string;
  learningObjectives: CaseObjective[];
  slideSummaries: string[];
  teachingPlan: string;
  examPrepStrategy: string;
  ambossPearls: string[];
  uctContext: string;
  createdAt: number;
}

export interface CourseUpload {
  id: string;
  courseId: CourseId;
  kind?: CourseResourceKind;
  termPeriod?: SpecificTermPeriod;
  caseId?: string;
  title: string;
  content: string;
  vaultId?: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  numPages?: number;
  bookmarks?: Array<{ title: string; pageNumber: number; depth?: number }>;
  addedAt: number;
}

export interface SourceGuideResult {
  title: string;
  summary: string;
  keyTopics: string[];
  suggestedQuestions: string[];
}

export interface TailoredLabContext {
  id: string;
  title: string;
  text: string;
  systemTag?: BodySystemId;
  targetId?: string;
  timestamp: number;
}

export interface LanguagePhrase {
  id: string;
  language: "isixhosa" | "afrikaans";
  category: "Greeting & Rapport" | "Pain & Symptoms" | "TB / Respiratory" | "Exam & Consent";
  phrase: string;
  phoneticGuide: string;
  english: string;
  clinicalTip: string;
}

export interface OsceChecklistStation {
  id: string;
  courseId: "badr_clinical" | "badr_family";
  title: string;
  durationMinutes: number;
  scenario: string;
  steps: string[];
  examinerPearls: string[];
}

export interface NotebookSource {
  id: string;
  title: string;
  kind: "lecture_notes" | "timetable" | "syllabus" | "case_excerpt" | "studio_saved";
  systemTag: BodySystemId;
  content: string;
  vaultId?: string;
  pageCount?: number;
  selected: boolean;
  pinned?: boolean;
  order?: number;
  addedAt: number;
}

export interface AttachmentPayload {
  name: string;
  mimeType: string;
  data: string;
  previewUrl?: string;
}

export interface MeridianUiAction {
  id: string;
  action:
    | "SWITCH_VIEW"
    | "OPEN_ATLAS_STRUCTURE"
    | "OPEN_STUDY_LAB"
    | "ADD_SOURCE"
    | "ADD_COURSE_UPLOAD"
    | "ADD_TASK"
    | "ADD_FLASHCARD_DECK";
  label: string;
  reason?: string;
  view?: WorkspaceView;
  system?: BodySystemId;
  structure?: string;
  tab?: "quiz" | "turbo_pack" | "smart_study" | "teach_back" | "socratic" | "mnemonic" | "focus_stats";
  executed?: boolean;
}

export interface TokenUsageSnapshot {
  promptTokens?: number;
  outputTokens?: number;
  thoughtTokens?: number;
  totalTokens?: number;
}

export interface AiQuotaSnapshot {
  dayLimit: number;
  dayRemaining: number;
  minuteLimit: number;
  minuteRemaining: number;
  contextWindowTokens?: number;
  model?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  thinkingStartedAt?: number;
  thinkingDurationMs?: number;
  isReasoningComplete?: boolean;
  usage?: TokenUsageSnapshot;
  mode?: TutorMode;
  createdAt: number;
  attachment?: AttachmentPayload;
  suggestedActions?: MeridianUiAction[];
  isStreaming?: boolean;
  error?: string;
}

export interface StudySession {
  id: string;
  title: string;
  track: ExamTrack;
  mode: TutorMode;
  updatedAt: number;
  messages: ChatMessage[];
}

export type StudyTaskCategory =
  | "lecture_review"
  | "recall"
  | "qbank"
  | "anatomy_lab"
  | "rest";

export interface StudyTask {
  id: string;
  title: string;
  category: StudyTaskCategory;
  dayLabel: string;
  suggestedTime: string;
  durationMinutes: number;
  completed: boolean;
  gentleTip?: string;
  syncedToGoogle?: boolean;
}

export interface ExamMilestone {
  id: string;
  name: string;
  date: string;
  track: ExamTrack;
}

export interface OcclusionRect {
  id: string;
  /** Normalized 0..1 coordinates relative to image dimensions */
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  clinicalPearl: string;
  highYieldTag: string;
  intervalDays: number;
  easeFactor: number;
  reviews: number;
  nextReviewAt: number;
  occlusionImageDataUrl?: string;
  occlusionRects?: OcclusionRect[];
  occlusionTargetId?: string;
}

export interface FlashcardDraftInput {
  front: string;
  back: string;
  clinicalPearl: string;
  highYieldTag: string;
  occlusionImageDataUrl?: string;
  occlusionRects?: OcclusionRect[];
  occlusionTargetId?: string;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  specialty: string;
  createdAt: number;
  cards: Flashcard[];
}

export interface WeakSpotTopic {
  id: string;
  topic: string;
  source: "recall" | "quiz" | "arcade" | "crossword" | "anatomy";
  detail: string;
  missCount: number;
  lastSeenAt: number;
  resolved?: boolean;
}

export type StudioOutput =
  | {
      kind: "study_guide";
      title: string;
      overview: string;
      keyConcepts: Array<{ term: string; explanation: string }>;
      examTraps: string[];
    }
  | {
      kind: "slides";
      title: string;
      subtitle: string;
      slides: Array<{
        title: string;
        bullets: string[];
        clinicalCallout: string;
        speakerNotes: string;
      }>;
    }
  | {
      kind: "video_overview";
      title: string;
      durationLabel: string;
      scenes: Array<{
        title: string;
        visualHeadline: string;
        visualPoints: string[];
        narration: string;
        highlightTag: string;
      }>;
    }
  | {
      kind: "briefing";
      title: string;
      summary: string;
      diagnostics: string[];
      managementSA: string[];
      redFlags: string[];
    }
  | {
      kind: "faq";
      title: string;
      items: Array<{
        question: string;
        answer: string;
        examinerTip: string;
      }>;
    }
  | {
      kind: "timeline";
      title: string;
      subtitle: string;
      steps: Array<{
        stage: string;
        mechanism: string;
        clinicalCorrelate: string;
      }>;
    }
  | {
      kind: "audio_overview";
      title: string;
      estimatedMinutes: number;
      turns: Array<{ speaker: string; line: string }>;
    }
  | {
      kind: "mind_map";
      centralTopic: string;
      branches: Array<{
        title: string;
        nodes: string[];
        clinicalLink: string;
      }>;
    }
  | {
      kind: "quiz";
      title: string;
      questions: Array<{
        stem: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>;
    }
  | {
      kind: "matrix";
      title: string;
      subtitle: string;
      columns: string[];
      rows: string[][];
      keyTakeaway: string;
    }
  | {
      kind: "interactive_artifact";
      title: string;
      artifactType: string;
      summary: string;
      htmlCode: string;
    };

export type ResourceCategory =
  | "ashraaf_basic_science"
  | "past_paper"
  | "past_paper_summary"
  | "lecture_notes"
  | "clinical_guideline"
  | "other";

export interface ResourceVaultItem {
  id: string;
  vaultId?: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category: ResourceCategory;
  subjectTag: string;
  examYear?: string;
  paperType?: string;
  numPages?: number;
  bookmarks?: Array<{ title: string; pageNumber: number; depth?: number }>;
  previewText: string;
  aiSummary?: string;
  keyTopics?: string[];
  blueprintNotes?: string;
  hasIndexedDbBlob?: boolean;
  isCompacted?: boolean;
  isScannedPdf?: boolean;
  googleDriveFileId?: string;
  googleDriveWebLink?: string;
  addedAt: number;
}

export interface TailoredExamQuestion {
  id: string;
  type: "mcq" | "saq";
  stem: string;
  options?: string[];
  correctIndex?: number;
  marks: number;
  modelAnswer: string;
  explanation: string;
  examinerTip: string;
  sourceRef: string;
  topic?: string;
}

export interface TailoredExamPaper {
  id: string;
  title: string;
  focusTopics: string;
  format: "mcq" | "saq" | "mixed";
  difficulty: string;
  durationMinutes?: number;
  createdAt: number;
  sourceTitles: string[];
  questions: TailoredExamQuestion[];
  lastScore?: {
    earned: number;
    total: number;
    attemptedAt: number;
    durationSeconds?: number;
    flaggedCount?: number;
    topicBreakdown?: Array<{ topic: string; earned: number; total: number }>;
  };
}

// ============================================================================
// STUDY LAB & OFFLINE HUB TYPES (MERIDIAN UPDATE 3)
// ============================================================================

export interface QuizQuestion {
  id: string;
  stem: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  whyDistractorsWrong?: string[];
  clinicalPearl: string;
  topicTag: string;
  userAnswerIndex?: number;
  isMarked?: boolean;
}

export interface SavedQuiz {
  id: string;
  title: string;
  topic: string;
  difficulty: "standard" | "exam_crunch" | "expert";
  track: ExamTrack;
  createdAt: number;
  questions: QuizQuestion[];
  bestScore?: { earned: number; total: number; attemptedAt: number };
}

export interface TeachBackResult {
  id?: string;
  topic: string;
  score: number;
  keyAccuracies: string[];
  missingGaps: string[];
  misconceptions: string[];
  examinerFeedback: string;
  nextAction: string;
  assessedAt: number;
}

export interface SocraticMessage {
  id: string;
  role: "student" | "tutor";
  text: string;
  hint?: string;
  isConceptMastered?: boolean;
  timestamp: number;
}

export interface MnemonicItem {
  id: string;
  type: "acronym" | "visual_story" | "clinical_anchor";
  title: string;
  mnemonic: string;
  breakdown: Array<{ letterOrSymbol: string; meaning: string }>;
  storyOrAnchor: string;
  memoryTrick: string;
}

export interface SavedMnemonicSet {
  id: string;
  topic: string;
  createdAt: number;
  items: MnemonicItem[];
}

export interface StudyDayStat {
  date: string; // YYYY-MM-DD
  studyMinutes: number;
  questionsAnswered: number;
  pomodorosCompleted: number;
}

export interface StudyStats {
  currentStreakDays: number;
  lastStudyDate: string;
  bestStreakDays: number;
  totalPomodoros: number;
  dailyHistory: Record<string, StudyDayStat>;
}

export interface AskLaterItem {
  id: string;
  type: "quiz" | "teach_back" | "mnemonic" | "socratic" | "turbo_pack" | "smart_study";
  payload: any;
  queuedAt: number;
  status: "pending" | "processing" | "completed" | "failed";
  error?: string;
  result?: any;
}

export interface TurboCheatSection {
  heading: string;
  bullets: string[];
  keyNumbers: string[];
}

export interface TurboClozeCard {
  id: string;
  promptWithBlank: string;
  answer: string;
  hint: string;
  clinicalPearl: string;
}

export interface TurboPodcastTurn {
  speaker: string;
  line: string;
}

export interface TurboStudyPack {
  id: string;
  title: string;
  topic: string;
  track: ExamTrack;
  createdAt: number;
  executiveSummary: string;
  cheatSheet: TurboCheatSection[];
  clozeCards: TurboClozeCard[];
  questions: QuizQuestion[];
  flashcards: Array<{
    front: string;
    back: string;
    clinicalPearl: string;
    highYieldTag: string;
  }>;
  podcastScript: TurboPodcastTurn[];
}

export interface SmartStudyItem {
  id: string;
  promptWithBlank: string;
  answer: string;
  distractors: string[];
  hint: string;
  explanation: string;
  topicTag: string;
}

export interface SmartStudySet {
  id: string;
  title: string;
  topic: string;
  track: ExamTrack;
  createdAt: number;
  items: SmartStudyItem[];
  lastMasteryPct?: number;
}

export interface CustomUWorldQuestion {
  id: string;
  system: string;
  vignette: string;
  question: string;
  options: { id: string; text: string; isCorrect: boolean }[];
  explanation: string;
  educationalObjective: string;
}

export interface CustomUWorldBank {
  title: string;
  system: string;
  courseId?: CourseId;
  termPeriod?: SpecificTermPeriod;
  caseId?: string;
  createdAt?: number;
  questions: CustomUWorldQuestion[];
}

export type PathwayNodeShape = "rect" | "diamond" | "pill" | "callout";
export type PathwayNodeColor = "accent" | "crimson" | "emerald" | "amber" | "violet";

export interface PathwayCanvasNode {
  id: string;
  label: string;
  detail: string;
  shape: PathwayNodeShape;
  color: PathwayNodeColor;
  x: number;
  y: number;
}

export interface PathwayCanvasEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface PathwayCanvasGraph {
  id: string;
  title: string;
  subtitle: string;
  nodes: PathwayCanvasNode[];
  edges: PathwayCanvasEdge[];
  updatedAt: number;
}



