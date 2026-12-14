import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookmarkPlus,
  BookPlus,
  Box,
  Layers,
  Loader2,
  Mic,
  Pause,
  Play,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  BodySystemId,
  ExamTrack,
  FlashcardDraftInput,
  NotebookSource,
} from "../types";
import { STRUCTURE_CATALOG } from "../data/anatomyCatalog";
import {
  deleteLectureRecording,
  listLectureRecordings,
  saveLectureRecording,
  type LectureDetectedStructure,
  type LecturePinnedNote,
  type LectureTranscriptSegment,
  type StoredLectureRecording,
} from "../utils/audioRecordingStore";
import { buildOfflineDeckFromNotes } from "../utils/offlineStudyEngine";

interface LectureRecorderViewProps {
  track?: ExamTrack;
  onJumpToAnatomyStructure?: (
    system: Exclude<BodySystemId, "all">,
    structureId: string
  ) => void;
  onOpenInAtlas?: (payload: {
    id: string;
    title: string;
    text: string;
    systemTag?: BodySystemId;
  }) => void;
  onSaveCardsToRecall?: (
    title: string,
    specialty: string,
    cards: FlashcardDraftInput[],
    skipNavigate?: boolean
  ) => void;
  onAddSourceToNotebook?: (src: Omit<NotebookSource, "id" | "addedAt">) => void;
}

const ANATOMY_KEYWORDS: Array<{
  pattern: RegExp;
  structureId: string;
}> = [
  { pattern: /\b(cerebrum|cerebral cortex|frontal lobe|parietal lobe|temporal lobe|occipital lobe|hippocampus|thalamus)\b/i, structureId: "cerebrum" },
  { pattern: /\b(circle of willis|dural venous|sagittal sinus|middle cerebral|anterior cerebral|posterior cerebral|basilar artery)\b/i, structureId: "circle_of_willis" },
  { pattern: /\b(cerebellum|cerebellar|vermis)\b/i, structureId: "cerebellum" },
  { pattern: /\b(brainstem|pons|medulla|midbrain|spinal cord|phrenic nerve|vagus nerve)\b/i, structureId: "brainstem_cord" },
  { pattern: /\b(brachial plexus|median nerve|ulnar nerve|radial nerve|axillary nerve|musculocutaneous)\b/i, structureId: "brachial_plexus" },
  { pattern: /\b(sciatic nerve|tibial nerve|common fibular|peroneal nerve|pudendal nerve)\b/i, structureId: "sciatic_nerve" },
  { pattern: /\b(coronary artery|left anterior descending|myocardium|ventricle|atrium|heart)\b/i, structureId: "heart" },
  { pattern: /\b(mitral valve|tricuspid valve|aortic valve|pulmonary valve|sa node|av node|bundle of his)\b/i, structureId: "cardiac_valves" },
  { pattern: /\b(aorta|aortic arch|celiac trunk|superior mesenteric|inferior mesenteric)\b/i, structureId: "aorta" },
  { pattern: /\b(vena cava|svc|ivc|jugular vein|portal vein|renal vein)\b/i, structureId: "vena_cava" },
  { pattern: /\b(intercostal|safe triangle)\b/i, structureId: "intercostal_van" },
  { pattern: /\b(femoral triangle|femoral artery|femoral vein|saphenous)\b/i, structureId: "femoral_triangle" },
  { pattern: /\b(trachea|larynx|carina|bronchus|bronchi|epiglottis|thyroid)\b/i, structureId: "trachea" },
  { pattern: /\b(lung|pleura|pulmonary|lingula|alveoli)\b/i, structureId: "lungs" },
  { pattern: /\b(diaphragm|phrenic|hiatus)\b/i, structureId: "diaphragm" },
  { pattern: /\b(liver|hepatic|gallbladder|cystic duct|calot)\b/i, structureId: "liver_gallbladder" },
  { pattern: /\b(portal triad|bile duct|hepatoduodenal|foramen of winslow)\b/i, structureId: "portal_triad" },
  { pattern: /\b(stomach|esophagus|oesophagus|pancreas|duodenum|pylorus)\b/i, structureId: "stomach" },
  { pattern: /\b(intestine|colon|cecum|appendix|jejunum|ileum|rectum|sigmoid)\b/i, structureId: "intestines" },
  { pattern: /\b(kidney|renal|adrenal|nephron|hilum)\b/i, structureId: "kidneys" },
  { pattern: /\b(ureter|bladder|urethra|trigone)\b/i, structureId: "ureters_bladder" },
  { pattern: /\b(pelvic floor|levator ani|obturator canal|perineum)\b/i, structureId: "pelvic_floor" },
  { pattern: /\b(uterus|ovary|ovaries|fallopian|cervix|vagina|pouch of douglas)\b/i, structureId: "female_reproductive" },
  { pattern: /\b(prostate|testis|testes|seminal vesicle|vas deferens|spermatic cord)\b/i, structureId: "male_reproductive" },
  { pattern: /\b(cranium|skull|vertebra|spine|rib|ribs|sternum|pelvis|sacrum)\b/i, structureId: "skeleton" },
  { pattern: /\b(humerus|radius|ulna|clavicle|scapula|scaphoid|carpal)\b/i, structureId: "upper_limb_bones" },
  { pattern: /\b(femur|patella|tibia|fibula|calcaneus|talus|metatarsal)\b/i, structureId: "lower_limb_bones" },
  { pattern: /\b(pectoralis|deltoid|rectus abdominis|oblique|latissimus|trapezius)\b/i, structureId: "pectoralis_deltoid" },
  { pattern: /\b(biceps brachii|triceps|brachioradialis|cubital fossa|forearm)\b/i, structureId: "biceps_forearm" },
  { pattern: /\b(quadriceps|hamstring|sartorius|gluteus|gastrocnemius|achilles)\b/i, structureId: "quadriceps_hamstrings" },
  { pattern: /\b(thoracic duct|cisterna chyli|thymus|lymph node|virchow)\b/i, structureId: "thoracic_duct_lymphatics" },
  { pattern: /\b(spleen|splenic)\b/i, structureId: "spleen_lymphoid" },
];

export function matchCatalogStructuresFromText(
  text: string
): Array<{ structureId: string; system: Exclude<BodySystemId, "all">; label: string }> {
  const hits: Array<{ structureId: string; system: Exclude<BodySystemId, "all">; label: string }> = [];
  const seen = new Set<string>();
  const lower = text.toLowerCase();

  for (const kw of ANATOMY_KEYWORDS) {
    if (kw.pattern.test(lower) && !seen.has(kw.structureId)) {
      const meta = STRUCTURE_CATALOG[kw.structureId];
      if (meta) {
        seen.add(kw.structureId);
        hits.push({ structureId: meta.id, system: meta.system, label: meta.pinLabel });
      }
    }
  }
  return hits;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const LectureRecorderView: React.FC<LectureRecorderViewProps> = ({
  track = "uct_clinical",
  onJumpToAnatomyStructure,
  onOpenInAtlas,
  onSaveCardsToRecall,
  onAddSourceToNotebook,
}) => {
  const [recordings, setRecordings] = useState<StoredLectureRecording[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [lectureTitleInput, setLectureTitleInput] = useState("");

  // Live MediaRecorder state
  const [isRecording, setIsRecording] = useState(false);
  const [isRecPaused, setIsRecPaused] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  // Audio playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);

  // AI transcription & export state
  const [transcribingId, setTranscribingId] = useState<string | null>(null);
  const [buildingCards, setBuildingCards] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  // FreeNotes-style audio-linked timestamped notes (live + playback)
  const [pinNoteDraft, setPinNoteDraft] = useState("");
  const [livePinnedNotes, setLivePinnedNotes] = useState<LecturePinnedNote[]>([]);
  const livePinnedNotesRef = useRef<LecturePinnedNote[]>([]);
  const recSecondsRef = useRef(0);

  useEffect(() => {
    void listLectureRecordings().then((list) => {
      setRecordings(list);
      if (list[0]) setSelectedId(list[0].id);
    });
  }, []);

  useEffect(() => {
    recSecondsRef.current = recSeconds;
  }, [recSeconds]);

  useEffect(() => {
    if (!isRecording || isRecPaused) return;
    const id = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording, isRecPaused]);

  const activeRecording = useMemo(
    () => recordings.find((r) => r.id === selectedId) || recordings[0] || null,
    [recordings, selectedId]
  );

  // Maintain object URL for active recording
  useEffect(() => {
    if (!activeRecording?.blob) {
      setAudioUrl(null);
      return;
    }
    const url = URL.createObjectURL(activeRecording.blob);
    setAudioUrl(url);
    setIsPlaying(false);
    setCurrentTimeSec(0);
    setAudioDuration(activeRecording.durationSec || 0);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [activeRecording?.id]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, audioUrl]);

  const handleStartRecording = async () => {
    setMicError(null);
    setStatusMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      let mimeType = "";
      if (typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported === "function") {
        const candidates = [
          "audio/webm;codecs=opus",
          "audio/webm",
          "audio/mp4",
          "audio/aac",
          "audio/ogg",
        ];
        mimeType = candidates.find((c) => MediaRecorder.isTypeSupported(c)) || "";
      }
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const finalMime = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size < 200) return;
        const now = Date.now();
        const newRec: StoredLectureRecording = {
          id: `lec-${now}`,
          title:
            lectureTitleInput.trim() ||
            `Recorded Lecture (${new Date(now).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })})`,
          createdAt: now,
          durationSec: Math.max(1, recSecondsRef.current),
          mimeType: finalMime,
          blob,
          pinnedNotes:
            livePinnedNotesRef.current.length > 0
              ? [...livePinnedNotesRef.current]
              : undefined,
        };
        await saveLectureRecording(newRec);
        setRecordings((prev) => [newRec, ...prev]);
        setSelectedId(newRec.id);
        setLectureTitleInput("");
        livePinnedNotesRef.current = [];
        setLivePinnedNotes([]);
        setStatusMsg("Lecture saved locally! Tap 'Transcribe & Link 3D Anatomy' to clean notes.");
      };

      livePinnedNotesRef.current = [];
      setLivePinnedNotes([]);
      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setRecSeconds(0);
      setIsRecording(true);
      setIsRecPaused(false);
    } catch (err) {
      setMicError(
        err instanceof Error
          ? `Microphone permission or capture failed: ${err.message}`
          : "Could not access microphone."
      );
    }
  };

  const handleStopRecording = () => {
    if (!mediaRecorderRef.current) return;
    try {
      mediaRecorderRef.current.stop();
    } catch {
      // ignore stop error
    }
    setIsRecording(false);
    setIsRecPaused(false);
  };

  const handleUploadAudio = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const now = Date.now();
    const rec: StoredLectureRecording = {
      id: `lec-${now}`,
      title: file.name.replace(/\.[^/.]+$/, "") || "Uploaded Lecture Audio",
      createdAt: now,
      durationSec: 0,
      mimeType: file.type || "audio/mpeg",
      blob: file,
    };
    await saveLectureRecording(rec);
    setRecordings((prev) => [rec, ...prev]);
    setSelectedId(rec.id);
    setStatusMsg(`Imported "${rec.title}" — ready for playback & AI transcription.`);
  };

  const handleSeekAndPlay = (startSec: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, startSec);
    el.playbackRate = playbackSpeed;
    void el.play().catch(() => {
      /* ignore autoplay error */
    });
    setIsPlaying(true);
  };

  const handlePinTimestampNote = async (textOverride?: string, tag?: string) => {
    const clean = (textOverride ?? pinNoteDraft).trim();
    if (!clean) return;
    const note: LecturePinnedNote = {
      id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      timeSec: isRecording ? recSeconds : Math.round(currentTimeSec),
      text: clean,
      tag,
      createdAt: Date.now(),
    };
    if (isRecording) {
      livePinnedNotesRef.current = [...livePinnedNotesRef.current, note];
      setLivePinnedNotes(livePinnedNotesRef.current);
      if (!textOverride) setPinNoteDraft("");
      return;
    }
    if (!activeRecording) return;
    const updated: StoredLectureRecording = {
      ...activeRecording,
      pinnedNotes: [...(activeRecording.pinnedNotes || []), note].sort(
        (a, b) => a.timeSec - b.timeSec
      ),
    };
    await saveLectureRecording(updated);
    setRecordings((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    if (!textOverride) setPinNoteDraft("");
  };

  const handleDeletePinnedNote = async (noteId: string) => {
    if (!activeRecording) return;
    const updated: StoredLectureRecording = {
      ...activeRecording,
      pinnedNotes: (activeRecording.pinnedNotes || []).filter((n) => n.id !== noteId),
    };
    await saveLectureRecording(updated);
    setRecordings((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const handleTranscribe = async (rec: StoredLectureRecording) => {
    if (transcribingId) return;
    if (rec.blob.size > 14 * 1024 * 1024) {
      setStatusMsg(
        "Audio file exceeds 14 MB inline limit — split or trim shorter lecture clips for instant AI transcription."
      );
      return;
    }
    setTranscribingId(rec.id);
    setStatusMsg(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || "");
          resolve(result.split(",")[1] || "");
        };
        reader.onerror = () => reject(new Error("Could not read audio data."));
        reader.readAsDataURL(rec.blob);
      });

      const resp = await fetch("/api/ai/transcribe-lecture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: rec.mimeType || rec.blob.type || "audio/webm",
          title: rec.title,
          track,
        }),
      });
      const data = (await resp.json()) as {
        summary?: string;
        cleanedTranscript?: string;
        segments?: LectureTranscriptSegment[];
        detectedStructures?: LectureDetectedStructure[];
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || "Transcription failed.");

      const updated: StoredLectureRecording = {
        ...rec,
        summary: data.summary || "",
        cleanedTranscript: data.cleanedTranscript || "",
        segments: Array.isArray(data.segments) ? data.segments : [],
        detectedStructures: Array.isArray(data.detectedStructures)
          ? data.detectedStructures
          : [],
      };
      await saveLectureRecording(updated);
      setRecordings((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setStatusMsg("AI transcription complete & anatomical structures linked!");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setTranscribingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    await deleteLectureRecording(id);
    setRecordings((prev) => {
      const next = prev.filter((r) => r.id !== id);
      if (selectedId === id) setSelectedId(next[0]?.id || "");
      return next;
    });
  };

  const detectedCatalogLinks = useMemo(() => {
    if (!activeRecording) return [];
    const blobText = [
      activeRecording.cleanedTranscript || "",
      ...(activeRecording.segments || []).map((s) => s.text),
      ...(activeRecording.detectedStructures || []).map((d) => d.term),
    ].join("\n");
    return matchCatalogStructuresFromText(blobText);
  }, [activeRecording]);

  const handleCreateFlashcardsFromTranscript = async () => {
    if (!activeRecording || !onSaveCardsToRecall || buildingCards) return;
    const text =
      activeRecording.cleanedTranscript ||
      (activeRecording.segments || []).map((s) => s.text).join(" ");
    if (!text.trim()) return;

    setBuildingCards(true);
    try {
      if (navigator.onLine) {
        const resp = await fetch("/api/ai/flashcards", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topicOrNotes: text.slice(0, 4500), track, count: 6 }),
        });
        const data = await resp.json();
        if (resp.ok && Array.isArray(data.cards)) {
          onSaveCardsToRecall(
            data.deckTitle || activeRecording.title,
            "Lecture Recall",
            data.cards,
            false
          );
          return;
        }
      }
      const offline = buildOfflineDeckFromNotes({
        rawText: text,
        deckTitle: activeRecording.title,
        specialty: "Lecture Recall",
        maxCards: 8,
      });
      if (offline.cards.length > 0) {
        onSaveCardsToRecall(activeRecording.title, "Lecture Recall", offline.cards, false);
      }
    } finally {
      setBuildingCards(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Record or Upload Strip */}
      <section className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Record Lecture or Import Audio
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Record live classes, replay at 1x–2x speed, tap any transcript line to jump audio, and click detected structures straight into the 3D Atlas.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={uploadInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg"
              className="hidden"
              onChange={(e) => {
                void handleUploadAudio(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              Upload Audio
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={lectureTitleInput}
            onChange={(e) => setLectureTitleInput(e.target.value)}
            placeholder="Lecture title (e.g., Thorax & Phrenic Nerve Anatomy)..."
            disabled={isRecording}
            className="flex-1 min-w-[210px] px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
          />

          {!isRecording ? (
            <button
              type="button"
              onClick={() => void handleStartRecording()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              Record Lecture
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-300">
                <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
                {formatClock(recSeconds)}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!mediaRecorderRef.current) return;
                  if (isRecPaused) {
                    mediaRecorderRef.current.resume();
                    setIsRecPaused(false);
                  } else {
                    mediaRecorderRef.current.pause();
                    setIsRecPaused(true);
                  }
                }}
                className="px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium cursor-pointer"
              >
                {isRecPaused ? "Resume" : "Pause"}
              </button>
              <button
                type="button"
                onClick={handleStopRecording}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                Stop &amp; Save
              </button>
            </div>
          )}
        </div>

        {isRecording && (
          <div className="pt-2 border-t border-[var(--border-dim)] space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={pinNoteDraft}
                onChange={(e) => setPinNoteDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handlePinTimestampNote();
                  }
                }}
                placeholder={`Pin quick note at ${formatClock(recSeconds)} (e.g., Exam hint / drug dose)...`}
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
              />
              <button
                type="button"
                disabled={!pinNoteDraft.trim()}
                onClick={() => void handlePinTimestampNote()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--color-accent)] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Pin @ {formatClock(recSeconds)}
              </button>
            </div>
            {livePinnedNotes.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {livePinnedNotes.map((pn) => (
                  <span
                    key={pn.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[11px]"
                  >
                    <span className="font-mono font-semibold text-[var(--color-accent)]">
                      {formatClock(pn.timeSec)}
                    </span>
                    <span className="text-[var(--text-primary)]">{pn.text}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {micError && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{micError}</p>
        )}
        {statusMsg && (
          <p className="text-xs text-[var(--color-accent)] font-medium">{statusMsg}</p>
        )}
      </section>

      {/* Main 2-Column Recordings + Synced Transcript */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 space-y-2">
          <h3 className="text-xs font-semibold text-[var(--text-muted)] px-1">
            Saved Recordings ({recordings.length})
          </h3>
          {recordings.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 text-xs text-[var(--text-muted)] text-center">
              No lecture recordings yet. Tap <strong>Record Lecture</strong> or upload an MP3/M4A file above.
            </div>
          ) : (
            recordings.map((rec) => {
              const active = activeRecording?.id === rec.id;
              return (
                <div
                  key={rec.id}
                  onClick={() => setSelectedId(rec.id)}
                  className={`rounded-xl border p-3.5 cursor-pointer transition-colors flex items-start justify-between gap-2 ${
                    active
                      ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]"
                      : "bg-[var(--bg-surface)] border-[var(--border-dim)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {rec.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {rec.durationSec ? formatClock(rec.durationSec) : "Audio"} ·{" "}
                      {rec.segments?.length
                        ? `${rec.segments.length} segments`
                        : "Not transcribed"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDelete(rec.id);
                    }}
                    title="Delete recording"
                    className="p-1 text-[var(--text-muted)] hover:text-rose-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="lg:col-span-8">
          {!activeRecording ? (
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-muted)]">
              Select a recording to play audio, adjust playback speed, or generate a 3D-linked transcript.
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-4">
              {/* Hidden native audio element controlled by custom bar */}
              {audioUrl && (
                <audio
                  ref={audioRef}
                  src={audioUrl}
                  onTimeUpdate={(e) => setCurrentTimeSec(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => {
                    const dur = e.currentTarget.duration;
                    if (Number.isFinite(dur) && dur > 0) setAudioDuration(dur);
                  }}
                  onEnded={() => setIsPlaying(false)}
                />
              )}

              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-semibold text-[var(--text-primary)] truncate">
                    {activeRecording.title}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] tabular-nums">
                    Recorded {new Date(activeRecording.createdAt).toLocaleString()}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={transcribingId === activeRecording.id}
                  onClick={() => void handleTranscribe(activeRecording)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-60 cursor-pointer"
                >
                  {transcribingId === activeRecording.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {transcribingId === activeRecording.id
                    ? "Transcribing Lecture..."
                    : activeRecording.segments?.length
                    ? "Re-Transcribe"
                    : "Transcribe & Link 3D Anatomy"}
                </button>
              </div>

              {/* Audio Player Bar with Speed Control */}
              <div className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const el = audioRef.current;
                    if (!el) return;
                    if (isPlaying) {
                      el.pause();
                      setIsPlaying(false);
                    } else {
                      el.playbackRate = playbackSpeed;
                      void el.play().catch(() => {});
                      setIsPlaying(true);
                    }
                  }}
                  className="w-9 h-9 rounded-full bg-[var(--color-accent)] text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>

                <div className="flex-1 min-w-[160px] flex items-center gap-2">
                  <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                    {formatClock(currentTimeSec)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, audioDuration || activeRecording.durationSec || 60)}
                    step={0.5}
                    value={currentTimeSec}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      if (audioRef.current) audioRef.current.currentTime = t;
                      setCurrentTimeSec(t);
                    }}
                    className="flex-1 accent-[var(--color-accent)] cursor-pointer"
                  />
                  <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                    {formatClock(audioDuration || activeRecording.durationSec)}
                  </span>
                </div>

                <div className="inline-flex items-center rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
                  {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setPlaybackSpeed(spd)}
                      className={`px-2 py-1 rounded-md font-mono tabular-nums cursor-pointer ${
                        playbackSpeed === spd
                          ? "bg-[var(--color-accent)] text-white font-semibold"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Audio-Linked Timestamped Margin Notes (FreeNotes-style Jump Pins) */}
              {!isRecording && (
                <div className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <BookmarkPlus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      Timestamped Audio Notes
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {["Exam Pearl", "High-Yield", "Re-listen"].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => void handlePinTimestampNote(`${chip} marker`, chip)}
                          className="px-2 py-0.5 rounded-md border border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)] text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer"
                        >
                          + {chip} @ {formatClock(currentTimeSec)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={pinNoteDraft}
                      onChange={(e) => setPinNoteDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handlePinTimestampNote();
                        }
                      }}
                      placeholder={`Write note pinned to ${formatClock(currentTimeSec)} (click any pin later to jump audio)...`}
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                    />
                    <button
                      type="button"
                      disabled={!pinNoteDraft.trim()}
                      onClick={() => void handlePinTimestampNote()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--color-accent)] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
                    >
                      Pin @ {formatClock(currentTimeSec)}
                    </button>
                  </div>

                  {(activeRecording.pinnedNotes || []).length > 0 && (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {(activeRecording.pinnedNotes || []).map((pn) => (
                        <div
                          key={pn.id}
                          onClick={() => handleSeekAndPlay(pn.timeSec)}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)] text-xs cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-1.5 py-0.5 rounded bg-[var(--color-accent-soft)] font-mono text-[10px] font-semibold tabular-nums text-[var(--color-accent)] shrink-0">
                              {formatClock(pn.timeSec)}
                            </span>
                            <span className="text-[var(--text-primary)] truncate">{pn.text}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeletePinnedNote(pn.id);
                            }}
                            title="Delete note pin"
                            className="p-0.5 text-[var(--text-muted)] hover:text-rose-600 cursor-pointer shrink-0"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 3D Atlas Auto-Linked Structures */}
              {detectedCatalogLinks.length > 0 && onJumpToAnatomyStructure && (
                <div className="rounded-xl border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-accent)]">
                      <Box className="w-3.5 h-3.5" />
                      Auto-Detected 3D Anatomy Links (tap to open in Atlas)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {detectedCatalogLinks.map((link) => (
                      <button
                        key={link.structureId}
                        type="button"
                        onClick={() => onJumpToAnatomyStructure(link.system, link.structureId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-dim)] hover:border-[var(--color-accent)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                      >
                        <Box className="w-3 h-3 text-[var(--color-accent)]" />
                        {link.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Export Actions */}
              {activeRecording.cleanedTranscript && (
                <div className="flex flex-wrap items-center gap-2">
                  {onOpenInAtlas && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenInAtlas({
                          id: activeRecording.id,
                          title: activeRecording.title,
                          text: activeRecording.cleanedTranscript || "",
                          systemTag: detectedCatalogLinks[0]?.system || "all",
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-medium cursor-pointer"
                    >
                      <Box className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      Send to Dissection Lab
                    </button>
                  )}
                  {onSaveCardsToRecall && (
                    <button
                      type="button"
                      disabled={buildingCards}
                      onClick={() => void handleCreateFlashcardsFromTranscript()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      <Layers className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      {buildingCards ? "Creating..." : "Create Flashcards"}
                    </button>
                  )}
                  {onAddSourceToNotebook && (
                    <button
                      type="button"
                      onClick={() => {
                        onAddSourceToNotebook({
                          title: `Lecture: ${activeRecording.title}`.slice(0, 80),
                          kind: "lecture_notes",
                          systemTag: "all",
                          selected: true,
                          content: activeRecording.cleanedTranscript!.slice(0, 24000),
                        });
                        setStatusMsg("Added cleaned lecture transcript to Notebook AI Sources!");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] hover:border-[var(--color-accent)] text-xs font-medium cursor-pointer"
                    >
                      <BookPlus className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                      Add to Notebook
                    </button>
                  )}
                </div>
              )}

              {/* Summary & Tap-to-Replay Transcript Segments */}
              {activeRecording.summary && (
                <div className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-3 text-xs leading-relaxed">
                  <span className="font-semibold text-[var(--color-accent)]">Summary: </span>
                  {activeRecording.summary}
                </div>
              )}

              {activeRecording.segments && activeRecording.segments.length > 0 && (
                <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
                  <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                    Tap any transcript line to jump audio to that exact moment
                  </div>
                  {activeRecording.segments.map((seg, i) => {
                    const isCurrent =
                      isPlaying &&
                      currentTimeSec >= seg.startSec &&
                      currentTimeSec <= Math.max(seg.endSec, seg.startSec + 4);
                    const segHits = matchCatalogStructuresFromText(seg.text);
                    return (
                      <div
                        key={i}
                        onClick={() => handleSeekAndPlay(seg.startSec)}
                        className={`rounded-xl border p-3 text-xs transition-colors cursor-pointer space-y-1.5 ${
                          isCurrent
                            ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                            : "border-[var(--border-dim)] bg-[var(--bg-canvas)] hover:border-[var(--color-accent)]/60"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-dim)] font-mono text-[10px] font-semibold tabular-nums text-[var(--color-accent)] shrink-0 mt-0.5">
                            {formatClock(seg.startSec)}
                          </span>
                          <p className="text-[var(--text-primary)] leading-relaxed flex-1">
                            {seg.text}
                          </p>
                        </div>
                        {segHits.length > 0 && onJumpToAnatomyStructure && (
                          <div
                            className="flex flex-wrap gap-1 pl-12"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {segHits.map((hit) => (
                              <button
                                key={hit.structureId}
                                type="button"
                                onClick={() =>
                                  onJumpToAnatomyStructure(hit.system, hit.structureId)
                                }
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-dim)] hover:border-[var(--color-accent)] text-[10px] font-medium text-[var(--color-accent)] cursor-pointer"
                              >
                                <Box className="w-2.5 h-2.5" />
                                Jump to {hit.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
