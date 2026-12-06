import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CircleDashed,
  CloudOff,
  Database,
  Download,
  HardDriveDownload,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { useOnlineStatus, usePWAInstall } from "../hooks/usePWAInstall";
import { flushQueue, loadBanks, loadQueue } from "../utils/studyStore";

interface OfflineHubProps {
  deckCount: number;
  cardCount: number;
  onExportBackup: () => void;
}

const card =
  "rounded-2xl border border-[#DDE3EA] dark:border-[#333537] bg-white dark:bg-[#1E1F20] p-5";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] disabled:opacity-50 text-white text-sm font-medium px-4 py-2 transition-colors";
const ghostBtn =
  "inline-flex items-center justify-center gap-2 rounded-full border border-[#DDE3EA] dark:border-[#333537] hover:bg-[#F0F4F9] dark:hover:bg-[#282A2C] disabled:opacity-50 text-sm font-medium px-4 py-2 text-[#444746] dark:text-[#C4C7C5] transition-colors";
const muted = "text-xs text-[#5F6368] dark:text-[#9AA0A6]";

const fmtMB = (b: number) => `${(b / 1024 / 1024).toFixed(b > 1e8 ? 0 : 1)} MB`;

export const OfflineHub: React.FC<OfflineHubProps> = ({ deckCount, cardCount, onExportBackup }) => {
  const online = useOnlineStatus();
  const { isInstalled } = usePWAInstall();
  const [swReady, setSwReady] = useState(false);
  const [modelsCached, setModelsCached] = useState(0);
  const [modelsTotal, setModelsTotal] = useState(0);
  const [usage, setUsage] = useState<{ used: number; quota: number } | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [progress, setProgress] = useState("");
  const [busy, setBusy] = useState(false);
  const [queued, setQueued] = useState(() => loadQueue().length);
  const [banks, setBanks] = useState(() => loadBanks().length);
  const [msg, setMsg] = useState("");

  const refresh = useCallback(async () => {
    setQueued(loadQueue().length);
    setBanks(loadBanks().length);
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        setSwReady(!!reg?.active);
      }
    } catch {
      /* ignore */
    }
    try {
      if (navigator.storage?.estimate) {
        const e = await navigator.storage.estimate();
        setUsage({ used: e.usage || 0, quota: e.quota || 0 });
      }
      if (navigator.storage?.persisted) setPersisted(await navigator.storage.persisted());
    } catch {
      /* ignore */
    }
    try {
      if ("caches" in window) {
        const cache = await caches.open("anatomy-models-cache");
        const keys = await cache.keys();
        setModelsCached(keys.filter((k) => k.url.endsWith(".glb")).length);
      }
      const res = await fetch("/models/manifest.json", { cache: "no-store" }).catch(() => null);
      if (res?.ok) {
        const m = await res.json();
        setModelsTotal(Array.isArray(m.packs) ? m.packs.length : 0);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const downloadAnatomy = async () => {
    if (!online) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/models/manifest.json", { cache: "no-store" });
      const manifest = await res.json();
      const packs: { url: string; label?: string }[] = manifest.packs || [];
      for (let i = 0; i < packs.length; i++) {
        setProgress(`Downloading ${packs[i].label || packs[i].url} (${i + 1} of ${packs.length})...`);
        const r = await fetch(packs[i].url);
        if (!r.ok) throw new Error(`Could not download ${packs[i].url}`);
        await r.arrayBuffer(); // read fully so the service worker stores it
      }
      for (const f of ["draco_decoder.wasm", "draco_decoder.js", "draco_wasm_wrapper.js"]) {
        await fetch(`/draco/${f}`);
      }
      setMsg("Anatomy atlas is ready to use offline.");
    } catch (e: any) {
      setMsg(e?.message || "Download failed. Check your connection and try again.");
    } finally {
      setBusy(false);
      setProgress("");
      void refresh();
    }
  };

  const keepStorage = async () => {
    try {
      const ok = await navigator.storage?.persist?.();
      setPersisted(!!ok);
      setMsg(ok ? "Your study data is now protected from automatic cleanup." : "Your browser declined. Installing the app usually helps.");
    } catch {
      setMsg("This browser does not support protected storage.");
    }
  };

  const syncNow = async () => {
    setBusy(true);
    const n = await flushQueue();
    setMsg(n > 0 ? `${n} queued quiz(zes) created and saved.` : "Nothing to send right now.");
    setBusy(false);
    void refresh();
  };

  const Row: React.FC<{ ok: boolean; title: string; detail: string }> = ({ ok, title, detail }) => (
    <div className="flex items-start gap-3">
      {ok ? <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" /> : <CircleDashed className="w-5 h-5 text-[#9AA0A6] shrink-0" />}
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className={muted}>{detail}</p>
      </div>
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 text-[#1F1F1F] dark:text-[#E3E3E3]">
      <div className="max-w-3xl mx-auto space-y-5">
        <div>
          <h2 className="font-display text-2xl font-semibold">Offline & Backup</h2>
          <p className={muted}>Get ready for study sessions with no data or Wi-Fi, and keep your work safe.</p>
        </div>

        <div className={`${card} flex items-center gap-3`}>
          {online ? <Wifi className="w-6 h-6 text-green-600" /> : <CloudOff className="w-6 h-6 text-orange-500" />}
          <div>
            <p className="text-sm font-semibold">{online ? "You are online" : "You are offline"}</p>
            <p className={muted}>
              {online ? "Use this time to download what you need." : "Flashcards, saved quizzes, notes, planner, anatomy (if downloaded) and the focus timer still work. AI tools need a connection."}
            </p>
          </div>
        </div>

        <div className={`${card} space-y-4`}>
          <h3 className="font-display text-lg font-semibold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0B57D0] dark:text-[#A8C7FA]" /> Offline readiness
          </h3>
          <Row ok={isInstalled} title="App installed on this device" detail={isInstalled ? "Installed." : "Use Get App at the top to install. Installed apps are more reliable offline."} />
          <Row ok={swReady} title="Offline engine active" detail={swReady ? "The app shell is saved and opens without internet." : "Open the app once while online and reload to activate it."} />
          <Row ok={modelsTotal > 0 && modelsCached >= modelsTotal} title="3D anatomy downloaded" detail={`${modelsCached} of ${modelsTotal || "?"} anatomy packs saved.`} />
          <Row ok={deckCount > 0} title="Flashcards on this device" detail={`${deckCount} deck(s), ${cardCount} cards. Spaced review works offline.`} />
          <Row ok={banks > 0} title="Saved practice quizzes" detail={`${banks} quiz(zes). Create them in Study Lab while online, then practise anywhere.`} />
          <div className="flex flex-wrap gap-2 pt-1">
            <button className={primaryBtn} onClick={downloadAnatomy} disabled={busy || !online}>
              {busy && progress ? <Loader2 className="w-4 h-4 animate-spin" /> : <HardDriveDownload className="w-4 h-4" />}
              Download anatomy for offline
            </button>
            <button className={ghostBtn} onClick={keepStorage} disabled={persisted === true}>
              <Database className="w-4 h-4" /> {persisted ? "Storage protected" : "Protect my data from cleanup"}
            </button>
          </div>
          {progress && <p className={muted}>{progress}</p>}
          {usage && usage.quota > 0 && (
            <p className={muted}>
              Using {fmtMB(usage.used)} of about {fmtMB(usage.quota)} available on this device.
            </p>
          )}
        </div>

        <div className={`${card} space-y-3`}>
          <h3 className="font-display text-lg font-semibold">Ask-later queue</h3>
          <p className={muted}>
            When you are offline, quizzes you request in Study Lab wait here and are created automatically when you reconnect.
          </p>
          <p className="text-sm">{queued} waiting</p>
          <button className={ghostBtn} onClick={syncNow} disabled={busy || !online || queued === 0}>
            <RefreshCw className="w-4 h-4" /> Send now
          </button>
        </div>

        <div className={`${card} space-y-3`}>
          <h3 className="font-display text-lg font-semibold">Backup</h3>
          <p className={muted}>
            Your notes, decks, planner and quizzes are stored in this browser. Download a backup file regularly, and especially before clearing browser data or changing phones.
          </p>
          <button className={primaryBtn} onClick={onExportBackup}>
            <Download className="w-4 h-4" /> Download backup
          </button>
          <p className={muted}>To restore, use Import in your profile settings.</p>
        </div>

        {msg && <p className="text-sm">{msg}</p>}
      </div>
    </div>
  );
};
