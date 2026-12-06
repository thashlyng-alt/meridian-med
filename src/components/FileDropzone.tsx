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
            ? "border-[#0B57D0] dark:border-[#A8C7FA] bg-[#E8F0FE] dark:bg-[#004A77]/40 scale-[0.99]"
            : "border-[#CBD5E1] dark:border-[#3C4043] bg-[#F8FAFD] dark:bg-[#18191B] hover:border-[#0B57D0] dark:hover:border-[#A8C7FA] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C]"
        } ${isBusy ? "opacity-75 cursor-wait" : ""}`}
      >
        <div className="flex flex-col items-center gap-1.5">
          <div
            className={`${
              compact ? "w-7 h-7" : "w-9 h-9"
            } rounded-xl bg-[#E8F0FE] dark:bg-[#004A77]/60 text-[#0B57D0] dark:text-[#A8C7FA] flex items-center justify-center`}
          >
            {isBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
          </div>
          <p className="text-xs font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
            {isBusy ? busyLabel : isDragging ? "Release to upload files" : title}
          </p>
          {!compact && (
            <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] max-w-md">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
