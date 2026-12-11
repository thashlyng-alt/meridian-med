import React, { useEffect, useState } from "react";
import { Headphones, Play, Pause, SkipForward, Volume2, Sparkles, Radio, Bookmark, Loader2 } from "lucide-react";

interface Episode {
  id: string;
  title: string;
  duration: string;
  specialty: string;
  description: string;
  transcript: string[];
}

const SAMPLE_EPISODES: Episode[] = [
  {
    id: "ep_1",
    title: "High-Yield Cardiology Rounding: Acute Coronary Syndromes & Management",
    duration: "12:45",
    specialty: "Cardiology",
    description: "Daily attending-led ward briefing covering STEMI vs NSTEMI guidelines, antiplatelet protocols, and secondary prevention.",
    transcript: [
      "Welcome to Meridian Ward Rounds. Today we are breaking down Acute Coronary Syndromes.",
      "Remember: STEMI requires immediate primary PCI within 90 minutes of first medical contact, or fibrinolysis if PCI is unavailable within 120 minutes.",
      "For NSTEMI and unstable angina, risk stratification using TIMI or GRACE scores dictates early invasive vs conservative strategy.",
      "Key pharmacological therapy includes dual antiplatelet therapy (aspirin plus a P2Y12 inhibitor such as ticagrelor or clopidogrel), high-intensity statins, beta-blockers, and ACE inhibitors or ARBs if ejection fraction is reduced."
    ]
  },
  {
    id: "ep_2",
    title: "Pulmonary Embolism & Wells Score Mastery",
    duration: "09:30",
    specialty: "Pulmonology",
    description: "Rapid clinical review of PE diagnostic algorithms, D-dimer interpretation, and massive PE thrombolysis.",
    transcript: [
      "Welcome to today's Pulmonary brief. When evaluating suspected pulmonary embolism, start with clinical probability using the Wells or Geneva score.",
      "If low or intermediate probability, a negative high-sensitivity D-dimer safely rules out PE without imaging.",
      "If high probability or positive D-dimer, proceed directly to CT pulmonary angiography (CTPA). In pregnancy or renal failure, V/Q scanning is preferred.",
      "For massive PE presenting with hemodynamic instability (hypotension, syncope), emergent systemic thrombolysis or catheter-directed therapy is indicated."
    ]
  }
];

export const AudioPodcastView: React.FC = () => {
  const [activeEpisode, setActiveEpisode] = useState<Episode>(SAMPLE_EPISODES[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeSentenceIndex, setActiveSentenceIndex] = useState(0);
  const [speechRate, setSpeechRate] = useState(1.05);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();

    if (!isPlaying) return;

    const fullText = activeEpisode.transcript.join(". ");
    const utter = new SpeechSynthesisUtterance(fullText);
    utter.rate = speechRate;
    utter.onboundary = (event) => {
      // Approximate sentence index based on character length or just step through
    };
    utter.onend = () => {
      setIsPlaying(false);
      setActiveSentenceIndex(0);
    };
    utter.onerror = () => {
      setIsPlaying(false);
    };

    window.speechSynthesis.speak(utter);

    return () => {
      window.speechSynthesis.cancel();
    };
  }, [isPlaying, activeEpisode, speechRate]);

  const togglePlay = () => {
    if (isPlaying) {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="border-b border-[var(--border-dim)] pb-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-soft)] text-[var(--color-accent)] mb-2">
          <Headphones className="w-3.5 h-3.5" />
          <span>Ward-Walk Audio Briefings</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">Clinical Podcast &amp; Ward Round Synthesizer</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">Listen to high-yield clinical lecture summaries and case briefings with browser voice read-aloud.</p>
      </div>

      {/* Now Playing Player Card */}
      <div className="rounded-3xl border border-[var(--color-accent)]/30 bg-gradient-to-br from-[var(--bg-surface)] to-[var(--color-accent-soft)]/20 p-6 md:p-8 shadow-md space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent)] text-white">
                {activeEpisode.specialty}
              </span>
              <span className="text-xs font-mono text-[var(--text-muted)]">Duration: {activeEpisode.duration}</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">{activeEpisode.title}</h2>
            <p className="text-sm text-[var(--text-muted)]">{activeEpisode.description}</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              className="w-14 h-14 rounded-full bg-[var(--color-accent)] text-white flex items-center justify-center shadow-lg hover:opacity-95 transition cursor-pointer"
            >
              {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
            </button>
          </div>
        </div>

        {/* Audio Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[var(--text-muted)]">Playback Speed:</span>
            {[0.9, 1.05, 1.25, 1.5].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setSpeechRate(rate)}
                className={`px-2.5 py-1 rounded-lg border font-mono transition cursor-pointer ${
                  speechRate === rate
                    ? "bg-[var(--color-accent)] border-[var(--color-accent)] text-white font-bold"
                    : "border-[var(--border-dim)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
          <span className="font-mono text-[var(--text-muted)]">
            {isPlaying ? "Voice Active · Speaking Briefing" : "Paused"}
          </span>
        </div>

        {/* Transcript Live Box */}
        <div className="rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
            <span className="flex items-center gap-1.5">
              <Radio className={`w-4 h-4 text-[var(--color-accent)] ${isPlaying ? "animate-pulse" : ""}`} />
              <span>Interactive Ward Transcript</span>
            </span>
            <span className="text-[var(--text-muted)]">Synced Audio Feed</span>
          </div>
          <div className="space-y-3 text-sm font-serif text-[var(--text-primary)] leading-relaxed">
            {activeEpisode.transcript.map((line, idx) => (
              <p
                key={idx}
                className={`p-3 rounded-xl transition-colors cursor-pointer ${
                  idx === activeSentenceIndex
                    ? "bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/40 font-medium text-[var(--color-accent)]"
                    : "opacity-80 hover:opacity-100 bg-[var(--bg-elev)]"
                }`}
                onClick={() => {
                  setActiveSentenceIndex(idx);
                  if (typeof window !== "undefined" && "speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                    const utter = new SpeechSynthesisUtterance(line);
                    utter.rate = speechRate;
                    window.speechSynthesis.speak(utter);
                  }
                }}
              >
                {line}
              </p>
            ))}
          </div>
        </div>
      </div>

      {/* Episode List */}
      <div className="space-y-4">
        <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">Available Clinical Briefings</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SAMPLE_EPISODES.map(ep => (
            <div
              key={ep.id}
              onClick={() => {
                setActiveEpisode(ep);
                setIsPlaying(true);
                setActiveSentenceIndex(0);
              }}
              className={`rounded-2xl border p-5 cursor-pointer transition shadow-sm space-y-3 ${
                activeEpisode.id === ep.id
                  ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/30"
                  : "border-[var(--border-dim)] bg-[var(--bg-surface)] hover:border-[var(--color-accent)]/50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[var(--bg-elevated)] text-[var(--text-primary)]">
                  {ep.specialty}
                </span>
                <span className="text-xs font-mono text-[var(--text-muted)]">{ep.duration}</span>
              </div>
              <h4 className="font-display font-bold text-[var(--text-primary)] text-sm">{ep.title}</h4>
              <p className="text-xs text-[var(--text-muted)] line-clamp-2">{ep.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
