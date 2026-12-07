import React, { useState } from "react";
import { Download, MonitorSmartphone, WifiOff, X } from "lucide-react";
import { useOnlineStatus, usePWAInstall } from "../hooks/usePWAInstall";

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      {isInstallable ? (
        <button
          type="button"
          onClick={install}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F0F4F9] dark:bg-[#1E1F20] hover:bg-[#E4EBF5] dark:hover:bg-[#282A2C] text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          title="Install Meridian Med on your phone, tablet, or laptop"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#DDE3EA] dark:border-[#333537] bg-[#F8FAFD] dark:bg-[#1E1F20] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] text-xs font-medium text-[#444746] dark:text-[#C4C7C5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MonitorSmartphone className="w-3.5 h-3.5 text-[#0B57D0] dark:text-[#A8C7FA]" />
          <span className="hidden sm:inline">Get App</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#1F1F1F] dark:text-[#E3E3E3]">
                Install Meridian Med
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="p-1.5 rounded-lg text-[#5F6368] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2 text-sm text-[#444746] dark:text-[#C4C7C5] leading-relaxed">
                <p>Save Meridian Med to your iPhone or iPad home screen for full-screen offline study:</p>
                <ol className="list-decimal pl-5 space-y-1">
                  <li>Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
                  <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                </ol>
              </div>
            ) : (
              <div className="space-y-2.5 text-sm text-[#444746] dark:text-[#C4C7C5] leading-relaxed">
                <p>Install Meridian Med as a standalone app on your phone, tablet, or laptop:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Desktop (Chrome / Edge):</strong> Click the install icon in the right side of the address bar or open browser menu → <em>Install Meridian Med</em>.
                  </li>
                  <li>
                    <strong>Android:</strong> Open browser menu (⋮) → <em>Add to Home screen</em> / <em>Install app</em>.
                  </li>
                  <li>
                    <strong>iPhone / iPad (Safari):</strong> Tap <em>Share</em> → <em>Add to Home Screen</em>.
                  </li>
                </ul>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#041E49] text-sm font-medium cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-auto z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg max-w-md">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">
        Offline Mode · Local notes, flashcards, quizzes, and 3D anatomy remain ready.
      </span>
    </div>
  );
};
