import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Headphones,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Radio,
  Sparkles,
  Loader2,
  Plus,
  Trash2,
  BookOpen,
  Users,
  Mic,
} from "lucide-react";
import type {
  BodySystemId,
  ExamTrack,
  FlashcardDraftInput,
  NotebookSource,
  ResourceVaultItem,
} from "../types";
import { LectureRecorderView } from "./LectureRecorderView";

interface PodcastSegment {
  speaker: "Attending" | "Intern" | string;
  line: string;
}

interface Episode {
  id: string;
  title: string;
  duration: string;
  specialty: string;
  description: string;
  transcript: string[];
  dialogueMode?: "single" | "dual";
  segments?: PodcastSegment[];
  isCustom?: boolean;
}

interface AudioPodcastViewProps {
  sources?: NotebookSource[];
  resourceVault?: ResourceVaultItem[];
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

type VoiceOption = {
  id: "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";
  label: string;
  style: string;
};

const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: "Kore",
    label: "Kore · Warm Registrar",
    style: "Warm, articulate senior medical registrar delivering high-yield ward rounds",
  },
  {
    id: "Charon",
    label: "Charon · Consultant",
    style: "Measured, authoritative attending physician summarizing clinical guidelines",
  },
  {
    id: "Puck",
    label: "Puck · Brisk Rounds",
    style: "Crisp, energetic clinician delivering rapid board-review pearls",
  },
  {
    id: "Fenrir",
    label: "Fenrir · Acute Care",
    style: "Calm, focused emergency medicine clinician briefing acute protocols",
  },
  {
    id: "Zephyr",
    label: "Zephyr · Study Coach",
    style: "Clear, supportive academic coach explaining complex mechanisms",
  },
];

const SPECIALTIES = [
  "Cardiology",
  "Pulmonology",
  "Internal Medicine",
  "Nephrology",
  "Neurology",
  "Infectious Disease",
  "Obstetrics & Gynaecology",
  "Paediatrics",
];

const EPISODES_STORAGE_KEY = "meridian_podcast_episodes_v1";

const SAMPLE_EPISODES: Episode[] = [
  {
    id: "ep_1",
    title: "High-Yield Cardiology Rounding: Acute Coronary Syndromes & Management",
    duration: "02:15",
    specialty: "Cardiology",
    description:
      "Attending-led ward briefing covering STEMI vs NSTEMI guidelines, antiplatelet protocols, and secondary prevention.",
    transcript: [
      "Welcome to Meridian Ward Rounds. Today we are breaking down Acute Coronary Syndromes at the bedside.",
      "Remember that STEMI requires immediate primary PCI within 90 minutes of first medical contact, or fibrinolysis if PCI is unavailable within 120 minutes.",
      "For NSTEMI and unstable angina, risk stratification using TIMI or GRACE scores dictates whether you pursue an early invasive or conservative strategy.",
      "Core pharmacological therapy includes dual antiplatelet therapy with aspirin plus a P2Y12 inhibitor such as ticagrelor or clopidogrel, alongside high-intensity statins, beta-blockers, and ACE inhibitors if ejection fraction is reduced.",
    ],
  },
  {
    id: "ep_2",
    title: "Pulmonary Embolism & Wells Score Mastery",
    duration: "01:55",
    specialty: "Pulmonology",
    description:
      "Rapid clinical review of PE diagnostic algorithms, D-dimer interpretation, and massive PE thrombolysis.",
    transcript: [
      "Welcome to today's Pulmonary brief. When evaluating suspected pulmonary embolism, always begin with pre-test probability using the Wells or Geneva score.",
      "If probability is low or intermediate, a negative high-sensitivity D-dimer safely rules out PE without exposing the patient to radiation.",
      "If probability is high or D-dimer is positive, proceed directly to CT pulmonary angiography. In pregnancy or significant renal impairment, consider ventilation-perfusion scanning.",
      "For massive PE presenting with haemodynamic instability such as hypotension or syncope, emergent systemic thrombolysis or catheter-directed therapy is indicated immediately.",
    ],
  },
];

export const AudioPodcastView: React.FC<AudioPodcastViewProps> = ({
  sources = [],
  resourceVault = [],
  track = "uct_clinical",
  onJumpToAnatomyStructure,
  onOpenInAtlas,
  onSaveCardsToRecall,
  onAddSourceToNotebook,
}) => {
  const [audioStudioTab, setAudioStudioTab] = useState<"podcasts" | "lecture_recorder">("podcasts");
  const [episodes, setEpisodes] = useState<Episode[]>(() => {
    try {
      const saved = localStorage.getItem(EPISODES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fallback to defaults
    }
    return SAMPLE_EPISODES;
  });

  const [activeEpisodeId, setActiveEpisodeId] = useState<string>(
    () => episodes[0]?.id || SAMPLE_EPISODES[0].id
  );
  const [voiceName, setVoiceName] = useState<VoiceOption["id"]>("Charon");
  const [internVoiceName, setInternVoiceName] = useState<VoiceOption["id"]>("Kore");
  const [speechRate, setSpeechRate] = useState(1.0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [activeSentenceIndex, setActiveSentenceIndex] = useState(0);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  // Episode Synthesizer state
  const [showSynthForm, setShowSynthForm] = useState(false);
  const [synthTopic, setSynthTopic] = useState("");
  const [synthSpecialty, setSynthSpecialty] = useState("Cardiology");
  const [synthNotes, setSynthNotes] = useState("");
  const [synthDialogueMode, setSynthDialogueMode] = useState<"single" | "dual">("dual");
  const [selectedGroundingIds, setSelectedGroundingIds] = useState<string[]>([]);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthError, setSynthError] = useState<string | null>(null);

  const activeEpisode =
    episodes.find((ep) => ep.id === activeEpisodeId) || episodes[0];

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightRef = useRef<Map<string, Promise<string>>>(new Map());
  const playTokenRef = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(EPISODES_STORAGE_KEY, JSON.stringify(episodes));
    } catch {
      // Ignore quota errors
    }
  }, [episodes]);

  const stopPlaybackEngine = useCallback(() => {
    playTokenRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    return () => {
      stopPlaybackEngine();
    };
  }, [stopPlaybackEngine]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speechRate;
    }
  }, [speechRate]);

  const fetchTtsAudioUrl = useCallback(
    async (episodeId: string, lineIndex: number, text: string, voice: VoiceOption["id"]) => {
      const cacheKey = `${episodeId}:${voice}:${lineIndex}:${text.slice(0, 32)}`;
      const cached = audioCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const existingPromise = inFlightRef.current.get(cacheKey);
      if (existingPromise) return existingPromise;

      const voiceMeta = VOICE_OPTIONS.find((v) => v.id === voice) || VOICE_OPTIONS[0];
      const promise = (async () => {
        const resp = await fetch("/api/ai/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            voiceName: voice,
            style: voiceMeta.style,
          }),
        });
        const data = await resp.json();
        if (!resp.ok || !data.audioBase64) {
          throw new Error(data.error || "Unable to synthesize speech audio.");
        }
        const dataUrl = `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`;
        audioCacheRef.current.set(cacheKey, dataUrl);
        return dataUrl;
      })();

      inFlightRef.current.set(cacheKey, promise);
      try {
        return await promise;
      } finally {
        inFlightRef.current.delete(cacheKey);
      }
    },
    []
  );

  const resolveVoiceForSegment = useCallback(
    (episode: Episode, idx: number, attendingVoice: VoiceOption["id"], internVoice: VoiceOption["id"]) => {
      if (episode.dialogueMode === "dual" && episode.segments?.[idx]?.speaker === "Intern") {
        return internVoice;
      }
      return attendingVoice;
    },
    []
  );

  const playSegment = useCallback(
    async (
      episode: Episode,
      index: number,
      attendingVoice: VoiceOption["id"],
      internVoice: VoiceOption["id"],
      rate: number
    ) => {
      if (!episode || index < 0 || index >= episode.transcript.length) {
        setIsPlaying(false);
        setActiveSentenceIndex(0);
        return;
      }

      stopPlaybackEngine();
      const myToken = ++playTokenRef.current;
      setActiveSentenceIndex(index);
      setIsPlaying(true);
      setIsLoadingAudio(true);
      setAudioNotice(null);

      const currentLine = episode.transcript[index];
      const nextLine = episode.transcript[index + 1];
      const segVoice = resolveVoiceForSegment(episode, index, attendingVoice, internVoice);
      const nextSegVoice = resolveVoiceForSegment(episode, index + 1, attendingVoice, internVoice);

      try {
        const audioUrl = await fetchTtsAudioUrl(episode.id, index, currentLine, segVoice);
        if (playTokenRef.current !== myToken) return;

        // Prefetch next line seamlessly in background with its matching speaker voice
        if (nextLine) {
          void fetchTtsAudioUrl(episode.id, index + 1, nextLine, nextSegVoice).catch(() => {});
        }

        const audio = new Audio(audioUrl);
        audio.playbackRate = rate;
        audioRef.current = audio;

        audio.onended = () => {
          if (playTokenRef.current !== myToken) return;
          if (index + 1 < episode.transcript.length) {
            void playSegment(episode, index + 1, attendingVoice, internVoice, speechRate);
          } else {
            setIsPlaying(false);
            setActiveSentenceIndex(0);
          }
        };

        audio.onerror = () => {
          if (playTokenRef.current !== myToken) return;
          setIsLoadingAudio(false);
          setIsPlaying(false);
          setAudioNotice("Audio playback failed for this segment.");
        };

        setIsLoadingAudio(false);
        await audio.play();
      } catch (err) {
        if (playTokenRef.current !== myToken) return;
        setIsLoadingAudio(false);

        const message = err instanceof Error ? err.message : "Voice synthesis unavailable";
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          setAudioNotice(`Using device speech fallback (${message})`);
          const utter = new SpeechSynthesisUtterance(currentLine);
          utter.rate = rate;
          utter.onend = () => {
            if (playTokenRef.current !== myToken) return;
            if (index + 1 < episode.transcript.length) {
              void playSegment(episode, index + 1, attendingVoice, internVoice, rate);
            } else {
              setIsPlaying(false);
              setActiveSentenceIndex(0);
            }
          };
          utter.onerror = () => {
            if (playTokenRef.current !== myToken) return;
            setIsPlaying(false);
          };
          window.speechSynthesis.speak(utter);
        } else {
          setIsPlaying(false);
          setAudioNotice(message);
        }
      }
    },
    [fetchTtsAudioUrl, resolveVoiceForSegment, speechRate, stopPlaybackEngine]
  );

  const togglePlay = () => {
    if (isPlaying) {
      stopPlaybackEngine();
      setIsPlaying(false);
      setIsLoadingAudio(false);
    } else if (activeEpisode) {
      void playSegment(activeEpisode, activeSentenceIndex, voiceName, internVoiceName, speechRate);
    }
  };

  const handleSelectEpisode = (ep: Episode, autoPlay = false) => {
    stopPlaybackEngine();
    setActiveEpisodeId(ep.id);
    setActiveSentenceIndex(0);
    setAudioNotice(null);
    if (autoPlay) {
      void playSegment(ep, 0, voiceName, internVoiceName, speechRate);
    } else {
      setIsPlaying(false);
    }
  };

  const handleDeleteCustomEpisode = (id: string) => {
    if (activeEpisode?.id === id) {
      stopPlaybackEngine();
      setIsPlaying(false);
    }
    setEpisodes((prev) => {
      const next = prev.filter((ep) => ep.id !== id);
      if (activeEpisodeId === id && next[0]) {
        setActiveEpisodeId(next[0].id);
        setActiveSentenceIndex(0);
      }
      return next.length > 0 ? next : SAMPLE_EPISODES;
    });
  };

  const groundingCatalog = React.useMemo(() => {
    const srcItems = sources.map((s) => ({
      key: `src:${s.id}`,
      label: s.title,
      badge: "Notebook Source",
      content: s.content,
    }));
    const vaultItems = resourceVault.map((v) => ({
      key: `vault:${v.id}`,
      label: v.title,
      badge: `Vault · ${v.subjectTag}`,
      content: v.aiSummary || v.previewText,
    }));
    return [...srcItems, ...vaultItems];
  }, [sources, resourceVault]);

  const handleSynthesizeEpisode = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedDocs = groundingCatalog.filter((g) => selectedGroundingIds.includes(g.key));
    const sourceNotes = selectedDocs
      .map((d) => `[${d.label}]\n${d.content.slice(0, 2200)}`)
      .join("\n\n");
    if (!synthTopic.trim() && !synthNotes.trim() && !sourceNotes) return;
    setIsSynthesizing(true);
    setSynthError(null);
    try {
      const resp = await fetch("/api/ai/podcast-episode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: synthTopic.trim() || selectedDocs.map((d) => d.label).slice(0, 2).join(" & "),
          specialty: synthSpecialty,
          notes: synthNotes.trim(),
          sourceNotes,
          dialogueMode: synthDialogueMode,
          track,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Could not synthesize episode.");
      }

      const rawSegments: PodcastSegment[] = Array.isArray(data.segments)
        ? data.segments
            .filter((s: any) => s && typeof s.line === "string" && s.line.trim())
            .map((s: any) => ({
              speaker: s.speaker === "Intern" ? "Intern" : "Attending",
              line: s.line.trim(),
            }))
        : [];
      const transcriptLines =
        rawSegments.length > 0
          ? rawSegments.map((s) => s.line)
          : Array.isArray(data.transcript) && data.transcript.length > 0
          ? data.transcript
          : [data.description || "Briefing ready."];

      const newEpisode: Episode = {
        id: `ep_custom_${Date.now()}`,
        title: data.title || `${synthSpecialty}: ${synthTopic.trim() || "Clinical Briefing"}`,
        duration: data.duration || "02:30",
        specialty: data.specialty || synthSpecialty,
        description: data.description || "Custom AI ward-round audio briefing.",
        transcript: transcriptLines,
        dialogueMode: data.dialogueMode === "dual" || synthDialogueMode === "dual" ? "dual" : "single",
        ...(rawSegments.length > 0 ? { segments: rawSegments } : {}),
        isCustom: true,
      };

      setEpisodes((prev) => [newEpisode, ...prev]);
      setSynthTopic("");
      setSynthNotes("");
      setSelectedGroundingIds([]);
      setShowSynthForm(false);
      handleSelectEpisode(newEpisode, true);
    } catch (err) {
      setSynthError(err instanceof Error ? err.message : "Failed to synthesize episode.");
    } finally {
      setIsSynthesizing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-dim)] pb-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-accent)]">
            <Headphones className="w-3.5 h-3.5" />
            <span>Ward-Walk Audio Briefings</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
            Clinical Podcast &amp; Ward Round Synthesizer
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Natural neural voice briefings with synced interactive transcripts and custom topic synthesis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs">
            <button
              type="button"
              onClick={() => setAudioStudioTab("podcasts")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                audioStudioTab === "podcasts"
                  ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Headphones className="w-3.5 h-3.5" />
              Ward Podcasts
            </button>
            <button
              type="button"
              onClick={() => setAudioStudioTab("lecture_recorder")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                audioStudioTab === "lecture_recorder"
                  ? "bg-[var(--bg-surface)] text-[var(--color-accent)] shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              Lecture Recorder &amp; 3D Notes
            </button>
          </div>

          {audioStudioTab === "podcasts" && (
            <button
              type="button"
              onClick={() => setShowSynthForm((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-sm font-medium hover:brightness-110 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {showSynthForm ? "Close Generator" : "Synthesize Episode"}
            </button>
          )}
        </div>
      </div>

      {audioStudioTab === "lecture_recorder" ? (
        <LectureRecorderView
          track={track}
          onJumpToAnatomyStructure={onJumpToAnatomyStructure}
          onOpenInAtlas={onOpenInAtlas}
          onSaveCardsToRecall={onSaveCardsToRecall}
          onAddSourceToNotebook={onAddSourceToNotebook}
        />
      ) : (
        <>

      {/* Custom Episode Generator */}
      {showSynthForm && (
        <form
          onSubmit={handleSynthesizeEpisode}
          className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Create Custom Ward Briefing
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Ground in your uploaded Vault / Notebook sources and pick single narrator or two-voice Attending &amp; Intern Q&amp;A.
              </p>
            </div>

            <div className="inline-flex items-center p-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs">
              <button
                type="button"
                onClick={() => setSynthDialogueMode("dual")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold transition cursor-pointer whitespace-nowrap ${
                  synthDialogueMode === "dual"
                    ? "bg-[var(--color-accent)] text-white"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Two-Voice Q&amp;A
              </button>
              <button
                type="button"
                onClick={() => setSynthDialogueMode("single")}
                className={`px-3 py-1 rounded-lg font-semibold transition cursor-pointer whitespace-nowrap ${
                  synthDialogueMode === "single"
                    ? "bg-[var(--color-accent)] text-white"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Single Narrator
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Specialty
              </label>
              <select
                value={synthSpecialty}
                onChange={(e) => setSynthSpecialty(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] cursor-pointer"
              >
                {SPECIALTIES.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Clinical Topic
              </label>
              <input
                type="text"
                value={synthTopic}
                onChange={(e) => setSynthTopic(e.target.value)}
                placeholder="e.g., Acute Decompensated Heart Failure, DKA fluid protocol..."
                className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
              />
            </div>
          </div>

          {groundingCatalog.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--text-muted)] flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  Ground in Notebook Sources &amp; Resources Vault ({selectedGroundingIds.length} selected)
                </span>
                {selectedGroundingIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedGroundingIds([])}
                    className="text-[11px] text-[var(--color-accent)] hover:underline cursor-pointer"
                  >
                    Clear selection
                  </button>
                )}
              </div>
              <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)]">
                {groundingCatalog.map((item) => {
                  const checked = selectedGroundingIds.includes(item.key);
                  return (
                    <label
                      key={item.key}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition ${
                        checked
                          ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--text-primary)]"
                          : "border-transparent hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedGroundingIds((prev) =>
                            prev.includes(item.key)
                              ? prev.filter((k) => k !== item.key)
                              : [...prev, item.key]
                          )
                        }
                        className="accent-[var(--color-accent)] shrink-0"
                      />
                      <span className="truncate font-medium flex-1">{item.label}</span>
                      <span className="text-[10px] opacity-75 shrink-0">{item.badge}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Optional Notes or Focus Angles
            </label>
            <textarea
              rows={3}
              value={synthNotes}
              onChange={(e) => setSynthNotes(e.target.value)}
              placeholder="Paste guideline criteria, drug targets, or differential traps to emphasize..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
            />
          </div>

          {synthError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{synthError}</p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSynthForm(false)}
              className="px-4 py-2 rounded-xl border border-[var(--border-dim)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSynthesizing || (!synthTopic.trim() && !synthNotes.trim() && selectedGroundingIds.length === 0)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isSynthesizing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Synthesizing Script...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate &amp; Play Briefing
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Now Playing Player Card */}
      {activeEpisode && (
        <div className="rounded-2xl border border-[var(--color-accent)]/35 bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--color-accent)]">
                  {activeEpisode.specialty}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{activeEpisode.duration}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Segment {activeSentenceIndex + 1}/{activeEpisode.transcript.length}
                </span>
              </div>
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                {activeEpisode.title}
              </h2>
              <p className="text-sm text-[var(--text-muted)]">{activeEpisode.description}</p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                aria-label="Previous segment"
                onClick={() => {
                  const prevIdx = Math.max(0, activeSentenceIndex - 1);
                  void playSegment(activeEpisode, prevIdx, voiceName, internVoiceName, speechRate);
                }}
                className="w-10 h-10 rounded-full border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] flex items-center justify-center hover:border-[var(--color-accent)] transition cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-label={isPlaying ? "Pause briefing" : "Play briefing"}
                onClick={togglePlay}
                className="w-14 h-14 rounded-full bg-[var(--color-accent)] text-white flex items-center justify-center hover:brightness-110 transition cursor-pointer"
              >
                {isLoadingAudio ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-6 h-6" />
                ) : (
                  <Play className="w-6 h-6 ml-0.5" />
                )}
              </button>

              <button
                type="button"
                aria-label="Next segment"
                onClick={() => {
                  const nextIdx = Math.min(
                    activeEpisode.transcript.length - 1,
                    activeSentenceIndex + 1
                  );
                  void playSegment(activeEpisode, nextIdx, voiceName, internVoiceName, speechRate);
                }}
                className="w-10 h-10 rounded-full border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-primary)] flex items-center justify-center hover:border-[var(--color-accent)] transition cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Voice & Speed Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-dim)] text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <label htmlFor="podcast-voice" className="text-[var(--text-muted)]">
                  {activeEpisode.dialogueMode === "dual" ? "Attending Voice" : "Voice"}
                </label>
                <select
                  id="podcast-voice"
                  value={voiceName}
                  onChange={(e) => {
                    const nextVoice = e.target.value as VoiceOption["id"];
                    setVoiceName(nextVoice);
                    if (isPlaying) {
                      void playSegment(activeEpisode, activeSentenceIndex, nextVoice, internVoiceName, speechRate);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              {activeEpisode.dialogueMode === "dual" && (
                <div className="flex items-center gap-2">
                  <label htmlFor="podcast-intern-voice" className="text-[var(--text-muted)]">
                    Intern Voice
                  </label>
                  <select
                    id="podcast-intern-voice"
                    value={internVoiceName}
                    onChange={(e) => {
                      const nextInternVoice = e.target.value as VoiceOption["id"];
                      setInternVoiceName(nextInternVoice);
                      if (isPlaying) {
                        void playSegment(activeEpisode, activeSentenceIndex, voiceName, nextInternVoice, speechRate);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                  >
                    {VOICE_OPTIONS.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <span className="text-[var(--text-muted)] mr-1">Speed</span>
                {[0.9, 1.0, 1.15, 1.3].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setSpeechRate(rate)}
                    className={`px-2.5 py-1 rounded-lg border font-mono tabular-nums transition cursor-pointer whitespace-nowrap shrink-0 ${
                      speechRate === rate
                        ? "bg-[var(--color-accent)] border-[var(--color-accent)] text-white font-semibold"
                        : "border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>

            <span className="font-mono tabular-nums text-[var(--text-muted)]">
              {isLoadingAudio
                ? "Synthesizing audio..."
                : isPlaying
                ? `Speaking (${resolveVoiceForSegment(activeEpisode, activeSentenceIndex, voiceName, internVoiceName)})`
                : activeEpisode.dialogueMode === "dual"
                ? "Two-Voice Q&A Ready"
                : "Paused"}
            </span>
          </div>

          {audioNotice && (
            <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3.5 py-2">
              {audioNotice}
            </p>
          )}

          {/* Transcript Live Box */}
          <div className="pt-2 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5 text-[var(--text-primary)]">
                <Radio
                  className={`w-4 h-4 text-[var(--color-accent)] ${
                    isPlaying ? "animate-pulse" : ""
                  }`}
                />
                <span>Interactive Ward Transcript</span>
              </span>
              <span>Click any paragraph to jump</span>
            </div>

            <div className="space-y-2.5 text-[15px] text-[var(--text-primary)] leading-relaxed">
              {activeEpisode.transcript.map((line, idx) => {
                const isActive = idx === activeSentenceIndex;
                const speaker = activeEpisode.dialogueMode === "dual"
                  ? activeEpisode.segments?.[idx]?.speaker || (idx % 2 === 0 ? "Attending" : "Intern")
                  : null;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      void playSegment(activeEpisode, idx, voiceName, internVoiceName, speechRate)
                    }
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 font-medium text-[var(--text-primary)]"
                        : "bg-[var(--bg-elevated)] border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-dim)]"
                    }`}
                  >
                    <span className="font-mono tabular-nums text-[11px] text-[var(--color-accent)] mr-2.5">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    {speaker && (
                      <span
                        className={`text-[11px] font-bold mr-2 ${
                          speaker === "Intern"
                            ? "text-sky-600 dark:text-sky-400"
                            : "text-[var(--color-accent)]"
                        }`}
                      >
                        [{speaker}]
                      </span>
                    )}
                    {line}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Episode List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Available Clinical Briefings
          </h3>
          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
            {episodes.length} episodes
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {episodes.map((ep) => {
            const isSelected = activeEpisode?.id === ep.id;
            return (
              <div
                key={ep.id}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectEpisode(ep, true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleSelectEpisode(ep, true);
                  }
                }}
                className={`rounded-2xl border p-5 cursor-pointer transition space-y-2.5 ${
                  isSelected
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30"
                    : "border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)]/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-[var(--color-accent)] truncate">
                      {ep.specialty}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums shrink-0">{ep.duration}</span>
                  </div>
                  {ep.isCustom && (
                    <button
                      type="button"
                      aria-label="Delete custom episode"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteCustomEpisode(ep.id);
                      }}
                      className="p-1 rounded-lg text-[var(--text-muted)] hover:text-rose-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <h4 className="font-display font-semibold text-[var(--text-primary)] text-sm">
                  {ep.title}
                </h4>
                <p className="text-xs text-[var(--text-muted)] line-clamp-2">
                  {ep.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
        </>
      )}
    </div>
  );
};
