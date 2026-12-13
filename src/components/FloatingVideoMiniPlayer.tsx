import React, { useEffect, useRef, useState } from "react";
import {
  Box,
  Camera,
  Film,
  GripHorizontal,
  Loader2,
  MessageSquarePlus,
  Minimize2,
  Maximize2,
  PictureInPicture2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import type { BodySystemId, UserProfile } from "../types";
import { STRUCTURE_CATALOG, type DissectionPrepResult } from "../data/anatomyCatalog";

interface FloatingVideoMiniPlayerProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onExplainFrameInStudyBuddy: (payload: {
    base64Data: string;
    previewDataUrl: string;
    videoTitle: string;
  }) => void;
  onJumpToAnatomyStructure: (
    system: Exclude<BodySystemId, "all">,
    structureId: string
  ) => void;
}

export const FloatingVideoMiniPlayer: React.FC<FloatingVideoMiniPlayerProps> = ({
  isOpen,
  onClose,
  profile,
  onExplainFrameInStudyBuddy,
  onJumpToAnatomyStructure,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [videoSrc, setVideoSrc] = useState<string>("");
  const [urlInput, setUrlInput] = useState<string>("");
  const [videoTitle, setVideoTitle] = useState<string>("Lecture / Dissection Video");
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [minimized, setMinimized] = useState(false);

  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === "undefined") return { x: 24, y: 120 };
    return {
      x: Math.max(16, window.innerWidth - 420),
      y: 128,
    };
  });
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 390, h: 250 });

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const resizeRef = useRef<{
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const [capturedFrame, setCapturedFrame] = useState<{
    base64Data: string;
    previewDataUrl: string;
  } | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [mappingFrame, setMappingFrame] = useState(false);
  const [dissectionResult, setDissectionResult] = useState<DissectionPrepResult | null>(
    null
  );

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, videoSrc]);

  useEffect(() => {
    return () => {
      if (videoSrc.startsWith("blob:")) {
        URL.revokeObjectURL(videoSrc);
      }
    };
  }, [videoSrc]);

  if (!isOpen) return null;

  const handleLoadLocalVideo = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (videoSrc.startsWith("blob:")) {
      URL.revokeObjectURL(videoSrc);
    }
    const objUrl = URL.createObjectURL(file);
    setVideoSrc(objUrl);
    setVideoTitle(file.name.replace(/\.[^/.]+$/, "") || "Lecture Video");
    setCapturedFrame(null);
    setDissectionResult(null);
    setCaptureError(null);
  };

  const handleLoadUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned) return;
    if (videoSrc.startsWith("blob:")) {
      URL.revokeObjectURL(videoSrc);
    }
    setVideoSrc(cleaned);
    setVideoTitle(cleaned.split("/").pop()?.split("?")[0] || "Streamed Lecture Video");
    setCapturedFrame(null);
    setDissectionResult(null);
    setCaptureError(null);
  };

  const handleCaptureFrame = () => {
    setCaptureError(null);
    setDissectionResult(null);
    const vid = videoRef.current;
    if (!vid || vid.readyState < 2 || !vid.videoWidth) {
      setCaptureError("Load and play a video first so a frame can be captured.");
      return;
    }
    try {
      const ratio = Math.min(1, 1024 / Math.max(1, vid.videoWidth));
      const w = Math.max(1, Math.round(vid.videoWidth * ratio));
      const h = Math.max(1, Math.round(vid.videoHeight * ratio));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");
      ctx.drawImage(vid, 0, 0, w, h);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
      canvas.width = 0;
      canvas.height = 0;
      const base64Data = dataUrl.split(",")[1] || "";
      if (!base64Data) throw new Error("Empty image capture.");
      setCapturedFrame({ base64Data, previewDataUrl: dataUrl });
    } catch {
      setCaptureError(
        "This external video server blocks browser canvas frame capture (CORS). Upload or drop a local MP4/WebM file for 1-tap frame capture!"
      );
    }
  };

  const handleMapToDissectionAtlas = async () => {
    if (!capturedFrame || mappingFrame) return;
    setMappingFrame(true);
    setCaptureError(null);
    try {
      const resp = await fetch("/api/ai/dissection-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          structureName: videoTitle,
          slidesOrLos: `Captured video frame from lecture/dissection video "${videoTitle}". Identify anatomical structures, dissection layers, and clinical danger zones shown in this frame.`,
          scannedPageBase64: capturedFrame.base64Data,
          profile,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Could not map frame to 3D Atlas.");
      setDissectionResult(data as DissectionPrepResult);
    } catch (err) {
      setCaptureError(
        err instanceof Error ? err.message : "Failed to analyze captured frame."
      );
    } finally {
      setMappingFrame(false);
    }
  };

  const handleNativePip = async () => {
    const vid = videoRef.current as (HTMLVideoElement & {
      requestPictureInPicture?: () => Promise<unknown>;
    }) | null;
    if (!vid || typeof vid.requestPictureInPicture !== "function") return;
    try {
      await vid.requestPictureInPicture();
    } catch {
      // Ignore unsupported native PiP errors
    }
  };

  return (
    <div
      style={{
        left: pos.x,
        top: pos.y,
        width: minimized ? 260 : size.w,
      }}
      className="fixed z-50 rounded-2xl border border-[var(--border-bright)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl overflow-hidden flex flex-col max-w-[95vw]"
    >
      {/* Draggable Title Bar */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: pos.x,
            origY: pos.y,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          const maxW = typeof window !== "undefined" ? window.innerWidth - 220 : 800;
          const maxH = typeof window !== "undefined" ? window.innerHeight - 64 : 600;
          setPos({
            x: Math.min(maxW, Math.max(8, dragRef.current.origX + e.clientX - dragRef.current.startX)),
            y: Math.min(maxH, Math.max(8, dragRef.current.origY + e.clientY - dragRef.current.startY)),
          });
        }}
        onPointerUp={(e) => {
          if (!dragRef.current) return;
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          dragRef.current = null;
        }}
        style={{ touchAction: "none" }}
        className="px-3 py-2 border-b border-[var(--border-dim)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <Film className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
          <span className="text-[11px] font-semibold truncate">{videoTitle}</span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {videoSrc && (
            <button
              type="button"
              onClick={() => void handleNativePip()}
              title="Browser Picture-in-Picture"
              className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer"
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            title={minimized ? "Expand player" : "Minimize player"}
            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {minimized ? (
              <Maximize2 className="w-3.5 h-3.5" />
            ) : (
              <Minimize2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close mini-player"
            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="p-3 space-y-2.5 max-h-[75vh] overflow-y-auto">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,.mp4,.webm,.mov,.m4v"
            className="hidden"
            onChange={(e) => {
              handleLoadLocalVideo(e.target.files);
              e.target.value = "";
            }}
          />

          {!videoSrc ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-xl border-2 border-dashed border-[var(--border-dim)] hover:border-[var(--color-accent)] p-5 text-center space-y-1.5 transition-colors cursor-pointer"
              >
                <Upload className="w-5 h-5 mx-auto text-[var(--color-accent)]" />
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Load Lecture or Dissection Video
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  MP4, WebM, or MOV · stays local with 1-tap Frame-to-AI Capture
                </p>
              </button>

              <form onSubmit={handleLoadUrl} className="flex items-center gap-1.5">
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Or paste direct .mp4 / .webm URL..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--border-dim)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--color-accent)]"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-dim)] text-[11px] font-semibold cursor-pointer hover:border-[var(--color-accent)]"
                >
                  Load
                </button>
              </form>
            </div>
          ) : (
            <>
              <div className="relative rounded-xl overflow-hidden bg-black">
                <video
                  ref={videoRef}
                  src={videoSrc}
                  controls
                  crossOrigin="anonymous"
                  style={{ height: size.h }}
                  className="w-full object-contain"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center rounded-lg border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-0.5 text-[10.5px]">
                  {[1, 1.25, 1.5, 2].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setPlaybackSpeed(spd)}
                      className={`px-2 py-0.5 rounded font-mono tabular-nums cursor-pointer ${
                        playbackSpeed === spd
                          ? "bg-[var(--color-accent)] text-white font-semibold"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2 py-1 rounded-lg border border-[var(--border-dim)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    Switch Video
                  </button>
                  <button
                    type="button"
                    onClick={handleCaptureFrame}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-accent)] text-white text-[11px] font-semibold hover:brightness-110 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Capture Frame
                  </button>
                </div>
              </div>
            </>
          )}

          {captureError && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 leading-relaxed">
              {captureError}
            </p>
          )}

          {capturedFrame && (
            <div className="rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--color-accent)]">
                  Captured Frame Ready for AI
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCapturedFrame(null);
                    setDissectionResult(null);
                  }}
                  className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Clear
                </button>
              </div>
              <img
                src={capturedFrame.previewDataUrl}
                alt="Captured video frame"
                className="w-full max-h-36 object-contain rounded-lg bg-black"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onExplainFrameInStudyBuddy({
                      base64Data: capturedFrame.base64Data,
                      previewDataUrl: capturedFrame.previewDataUrl,
                      videoTitle,
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--color-accent)] text-white text-[11px] font-semibold hover:brightness-110 cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  Explain in Study Buddy
                </button>
                <button
                  type="button"
                  disabled={mappingFrame}
                  onClick={() => void handleMapToDissectionAtlas()}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--color-accent)] text-[var(--color-accent)] text-[11px] font-semibold hover:bg-[var(--color-accent-soft)] disabled:opacity-50 cursor-pointer"
                >
                  {mappingFrame ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {mappingFrame ? "Mapping..." : "Map to 3D Atlas"}
                </button>
              </div>
            </div>
          )}

          {dissectionResult && (
            <div className="rounded-xl border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)] p-3 space-y-2 text-[11px]">
              <p className="font-semibold text-[var(--text-primary)]">
                {dissectionResult.title}
              </p>
              {dissectionResult.surfaceLandmarks?.length > 0 && (
                <p className="text-[var(--text-muted)]">
                  <strong className="text-[var(--text-primary)]">Landmarks: </strong>
                  {dissectionResult.surfaceLandmarks.slice(0, 3).join(" · ")}
                </p>
              )}
              {dissectionResult.neurovascularDangers?.length > 0 && (
                <p className="text-amber-800 dark:text-amber-300">
                  <strong>Danger Zones: </strong>
                  {dissectionResult.neurovascularDangers.slice(0, 2).join(" · ")}
                </p>
              )}
              {dissectionResult.matchedAtlasIds?.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {dissectionResult.matchedAtlasIds.map((id) => {
                    const meta = STRUCTURE_CATALOG[id];
                    if (!meta) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onJumpToAnatomyStructure(meta.system, meta.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--bg-surface)] border border-[var(--border-dim)] hover:border-[var(--color-accent)] font-medium text-[var(--color-accent)] cursor-pointer"
                      >
                        <Box className="w-3 h-3" />
                        {meta.pinLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Resize corner handle when expanded */}
      {!minimized && (
        <div
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            resizeRef.current = {
              startX: e.clientX,
              startY: e.clientY,
              origW: size.w,
              origH: size.h,
            };
          }}
          onPointerMove={(e) => {
            if (!resizeRef.current) return;
            setSize({
              w: Math.min(680, Math.max(290, resizeRef.current.origW + e.clientX - resizeRef.current.startX)),
              h: Math.min(440, Math.max(160, resizeRef.current.origH + e.clientY - resizeRef.current.startY)),
            });
          }}
          onPointerUp={(e) => {
            if (!resizeRef.current) return;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            resizeRef.current = null;
          }}
          style={{ touchAction: "none" }}
          title="Drag to resize mini-player"
          className="h-3.5 w-full flex justify-end items-center px-1.5 bg-[var(--bg-elevated)] border-t border-[var(--border-dim)] cursor-nwse-resize text-[var(--text-muted)]"
        >
          <span className="w-2 h-2 border-r-2 border-b-2 border-current rounded-br-xs" />
        </div>
      )}
    </div>
  );
};
