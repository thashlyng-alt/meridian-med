import React, { useState } from "react";
import { ShieldAlert } from "lucide-react";
import { STUDY_KEYS } from "../utils/studyStore";

// One-time notice: AI answers are study aids, not medical advice.
export const StudyAidNotice: React.FC = () => {
  const [open, setOpen] = useState(() => {
    try {
      return !localStorage.getItem(STUDY_KEYS.noticeAck);
    } catch {
      return false;
    }
  });
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#1E1F20] border border-[#DDE3EA] dark:border-[#333537] p-6 space-y-4 shadow-xl text-[#1F1F1F] dark:text-[#E3E3E3]">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-6 h-6 text-orange-500" />
          <h3 className="font-display text-lg font-semibold">Before you start</h3>
        </div>
        <p className="text-sm leading-relaxed">
          Meridian Med is a <strong>study aid for students</strong>. AI answers can be wrong or out of date. Always check important facts against your lecture notes, textbooks and guidelines.
        </p>
        <p className="text-sm leading-relaxed">
          Never use this app to diagnose or treat real patients. Do not enter identifiable patient information.
        </p>
        <button
          className="w-full rounded-full bg-[#0B57D0] hover:bg-[#0842A0] text-white text-sm font-medium px-4 py-2.5"
          onClick={() => {
            try {
              localStorage.setItem(STUDY_KEYS.noticeAck, "1");
            } catch {
              /* ignore */
            }
            setOpen(false);
          }}
        >
          I understand
        </button>
      </div>
    </div>
  );
};
