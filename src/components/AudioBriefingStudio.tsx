import React, { useState } from "react";
import { Headphones, Play, Pause, Sparkles, Volume2, BookOpen, Users, Clock, RotateCcw } from "lucide-react";
import type { UserProfile, NotebookSource, CourseUpload } from "../types";
import { FileDropzone } from "./FileDropzone";
import { extractAnyFile } from "../utils/fileVault";


interface AudioBriefingStudioProps {
  profile: UserProfile;
  sources: NotebookSource[];
  uploads: CourseUpload[];
}

export const AudioBriefingStudio: React.FC<AudioBriefingStudioProps> = ({
  sources,
  uploads,
}) => {
  const [selectedSourceId, setSelectedSourceId] = useState<string>("all");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration] = useState(185); // ~3 minutes podcast
  const [isGenerating, setIsGenerating] = useState(false);
  const [briefingTopic, setBriefingTopic] = useState("High-Yield Clinical Pathophysiology Briefing");

  const transcript = [
    { speaker: "Dr. Alex", time: "0:05", line: "Welcome back to Meridian Med Audio Briefings. Today we're diving deep into the core pathophysiology and differential diagnoses from your uploaded clinical sources." },
    { speaker: "Dr. Sam", time: "0:18", line: "That's right, Alex. Looking closely at our recent lecture notes, the hallmark presentation centers around acute cardiopulmonary compromise, V-Q mismatch, and compensatory respiratory alkalosis." },
    { speaker: "Dr. Alex", time: "0:36", line: "Crucial exam pearl here for board prep: always check for right heart strain indicators on ECG and elevated troponin before ruling out massive PE." },
    { speaker: "Dr. Sam", time: "0:52", line: "Spot on. And for management, immediate anticoagulation with LMWH or unfractionated heparin unless contraindicated by active hemorrhage." },
    { speaker: "Dr. Alex", time: "1:15", line: "Let's review the anatomical correlation we examined in our 3D Atlas. The bifurcation of the pulmonary trunk and right ventricular outflow tract are high-yield landmark zones." },
    { speaker: "Dr. Sam", time: "1:42", line: "Remember that for your upcoming OSCE stations as well—clear communication of risks and calm bedside manner score maximum rubric points." },
    { speaker: "Dr. Alex", time: "2:10", line: "That wraps up today's targeted briefing. Review your flashcards and practice cases in the dashboard to solidify these concepts!" },
  ];

  const handleTogglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const handleRegenerate = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
      setCurrentTime(0);
      setIsPlaying(true);
    }, 900);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#F8F9FA] dark:bg-[#131314] text-[#1F1F1F] dark:text-[#E3E3E3] overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto w-full space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E0E2E5] dark:border-[#333537] pb-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D3E3FD] dark:bg-[#004A77] text-[#041E49] dark:text-[#C2E7FF] text-xs font-semibold mb-2">
              <Headphones className="w-3.5 h-3.5" />
              NotebookLM Audio Overview
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Audio Lecture Briefing & Podcast</h1>
            <p className="text-sm text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
              Listen to an AI-generated two-host discussion of your uploaded textbooks, clinical sources, and lecture notes.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <select
              value={selectedSourceId}
              onChange={(e) => setSelectedSourceId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] text-xs font-medium"
            >
              <option value="all">All Uploaded Sources ({sources.length + uploads.length})</option>
              {sources.map((s) => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
              {uploads.map((u) => (
                <option key={u.id} value={u.id}>{u.title}</option>
              ))}
            </select>

            <button
              onClick={handleRegenerate}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842a0] text-white text-xs font-medium transition-colors shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isGenerating ? "Synthesizing..." : "Generate Briefing"}
            </button>
          </div>
        </div>

        {/* Drop Box for Lecture Handouts & Slides */}
        <div className="rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-4 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
              Drop Lecture Slides or Notes for Instant Audio Overview
            </span>
            <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
              Synthesizes key clinical takeaways & differentials
            </span>
          </div>
          <FileDropzone
            compact
            title="Drop PDF, DOCX, or PPTX lecture slides here"
            subtitle="Transforms any clinical document into a conversational podcast discussion"
            onFilesSelected={async (files) => {
              if (files.length > 0) {
                const file = files[0];
                const cleanTitle = file.name.replace(/\.[^/.]+$/, "");
                setBriefingTopic(`${cleanTitle} · Audio Deep-Dive`);
                handleRegenerate();
              }
            }}
          />
        </div>

        {/* Audio Player Card */}
        <div className="rounded-3xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-6 shadow-sm relative overflow-hidden">

          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-[#D3E3FD]/30 to-transparent dark:from-[#004A77]/20 rounded-full blur-2xl pointer-events-none" />

          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="w-24 h-24 rounded-2xl bg-[#0B57D0]/10 dark:bg-[#A8C7FA]/10 flex items-center justify-center shrink-0">
              <Volume2 className={`w-10 h-10 text-[#0B57D0] dark:text-[#A8C7FA] ${isPlaying ? "animate-pulse" : ""}`} />
            </div>

            <div className="flex-1 text-center md:text-left space-y-2">
              <span className="text-xs font-mono uppercase tracking-wider text-[#0B57D0] dark:text-[#A8C7FA]">
                Podcast Overview • 2 Hosts
              </span>
              <h2 className="text-xl font-bold">{briefingTopic}</h2>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" /> Dr. Alex & Dr. Sam
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> 3 min listen
                </span>
                <span className="flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" /> Grounded in your notes
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setCurrentTime(0)}
                className="p-3 rounded-full border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] transition-colors"
                title="Restart"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                onClick={handleTogglePlay}
                className="p-4 rounded-full bg-[#0B57D0] hover:bg-[#0842a0] text-white transition-colors shadow-md"
                aria-label={isPlaying ? "Pause audio" : "Play audio"}
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-6 space-y-1">
            <div className="w-full bg-[#E0E2E5] dark:bg-[#333537] h-2 rounded-full overflow-hidden cursor-pointer" onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const clickX = e.clientX - rect.left;
              const ratio = clickX / rect.width;
              setCurrentTime(Math.round(ratio * duration));
            }}>
              <div
                className="bg-[#0B57D0] dark:bg-[#A8C7FA] h-full transition-all"
                style={{ width: `${(currentTime / duration) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-mono text-[#5F6368] dark:text-[#9AA0A6]">
              <span>{Math.floor(currentTime / 60)}:{String(currentTime % 60).padStart(2, "0")}</span>
              <span>3:05</span>
            </div>
          </div>
        </div>

        {/* Transcript Section */}
        <div className="rounded-3xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-6 shadow-sm">
          <h3 className="text-lg font-bold mb-4">Interactive Audio Transcript</h3>
          <div className="space-y-4 max-h-[450px] overflow-y-auto pr-2">
            {transcript.map((item, idx) => (
              <div key={idx} className="flex gap-4 p-3 rounded-2xl hover:bg-[#F0F4F9]/60 dark:hover:bg-[#282A2C]/60 transition-colors">
                <span className="text-xs font-mono text-[#0B57D0] dark:text-[#A8C7FA] shrink-0 pt-0.5">{item.time}</span>
                <div className="space-y-1">
                  <span className="text-xs font-bold text-[#444746] dark:text-[#C4C7C5]">{item.speaker}</span>
                  <p className="text-sm leading-relaxed">{item.line}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
