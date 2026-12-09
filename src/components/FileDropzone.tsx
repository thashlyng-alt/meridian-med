import React, { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";

interface FileDropzoneProps {
  onFilesSelected: (files: File[]) => void | Promise<void>;
  multiple?: boolean;
  isBusy?: boolean;
  busyLabel?: string;
  title?: string;
  subtitle?: string;
  compact?: boolean;
  accept?: string;
  className?: string;
}

export const FileDropzone: React.FC<FileDropzoneProps> = ({
  onFilesSelected,
  multiple = true,
  isBusy = false,
  busyLabel = "Reading uploaded files...",
  title = "Drop files here or click to browse",
  subtitle = "Supports all file types · PDF, DOCX, PPTX, TXT, MD, CSV, Images & more",
  compact = false,
  accept,
  className = "",
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList: FileList | null | undefined) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    void onFilesSelected(multiple ? files : [files[0]]);
  };

  return (
    <div className={className}>
      <input
        ref={inputRef}
        type="file"
        multiple={multiple}
        accept={accept}
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />
      <div
        role="button"
        tabIndex={0}
        onClick={() => !isBusy && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!isBusy && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          dragDepthRef.current += 1;
          setIsDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!isDragging) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
          if (dragDepthRef.current === 0) setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          dragDepthRef.current = 0;
          setIsDragging(false);
          if (!isBusy) {
            handleFiles(e.dataTransfer?.files);
          }
        }}
        className={`rounded-2xl border-2 border-dashed text-center cursor-pointer transition-all select-none ${
          compact ? "p-3" : "p-5"
        } ${
          isDragging
            ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] scale-[0.99]"
            : "border-[var(--border-dim)] bg-[var(--bg-elevated)]/70 hover:border-[var(--color-accent)]/50 hover:bg-[var(--bg-elevated)]"
        } ${isBusy ? "opacity-75 cursor-wait" : ""}`}
      >
        <div className="flex flex-col items-center gap-1.5">
          <div
            className={`${
              compact ? "w-7 h-7" : "w-9 h-9"
            } rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)] flex items-center justify-center`}
          >
            {isBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
          </div>
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            {isBusy ? busyLabel : isDragging ? "Release to upload files" : title}
          </p>
          {!compact && (
            <p className="text-[11px] text-[var(--text-muted)] max-w-md">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
