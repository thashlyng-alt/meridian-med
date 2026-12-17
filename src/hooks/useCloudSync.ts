import { useCallback, useEffect, useRef, useState } from "react";
import { onSnapshot } from "firebase/firestore";
import type { User } from "firebase/auth";
import {
  CLOUD_SYNC_AVAILABLE,
  handleFirestoreError,
  MAX_SYNC_PAYLOAD_CHARS,
  metaRef,
  OperationType,
  pullValueFromServer,
  pushValue,
  readChunked,
  signInForSync,
  signOutOfSync,
  watchSyncUser,
} from "../utils/cloudSync";

export interface SyncItem {
  key: string; // the localStorage key, also used as the Firestore document id
  value: unknown;
  apply: (remote: any) => void;
}

export type SyncStatus =
  | "unavailable"
  | "signed-out"
  | "syncing"
  | "synced"
  | "offline"
  | "error";

const META_KEY = "meridian_sync_meta_v1";
const PUSH_DELAY_MS = 1500;
const RETRY_DELAYS_MS = [10_000, 30_000, 60_000];
const CLOCK_SKEW_TOLERANCE_MS = 2000;

// Runs when the file is first loaded, before React renders and before the app
// writes its defaults to localStorage, so we can tell real saved data from defaults.
const hadDataAtBoot: Record<string, boolean> = {};

function readMeta(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(META_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeMeta(m: Record<string, number>) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(m));
  } catch {
    /* ignore */
  }
}

function formatSyncError(raw: unknown): string {
  const msg = raw instanceof Error ? raw.message : String(raw || "Sync failed");
  if (msg.startsWith("{")) {
    try {
      const parsed = JSON.parse(msg);
      if (parsed && typeof parsed.error === "string") {
        if (parsed.error.toLowerCase().includes("insufficient permissions")) {
          return "Permission issue syncing cloud data. Please sign out and sign back in.";
        }
        return parsed.error;
      }
    } catch {
      /* fallback to raw message */
    }
  }
  return msg;
}

export function registerSyncKeys(keys: string[]) {
  const meta = readMeta();
  let changed = false;
  for (const k of keys) {
    try {
      hadDataAtBoot[k] = localStorage.getItem(k) !== null;
    } catch {
      hadDataAtBoot[k] = false;
    }
    if (meta[k] === undefined) {
      meta[k] = hadDataAtBoot[k] ? 1 : 0;
      changed = true;
    }
  }
  if (changed) writeMeta(meta);
}

export function useCloudSync(items: SyncItem[]) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<SyncStatus>(
    CLOUD_SYNC_AVAILABLE ? "signed-out" : "unavailable"
  );
  const [error, setError] = useState<string>("");
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const userRef = useRef<User | null>(null);
  userRef.current = user;

  const prevJson = useRef<Record<string, string>>({});
  const prevValueRef = useRef<Record<string, unknown>>({});
  const cachedJsonRef = useRef<Record<string, { ref: unknown; json: string }>>({});
  const lastSyncedJson = useRef<Record<string, string>>({});
  const remoteChunks = useRef<Record<string, number>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const seq = useRef<Record<string, number>>({});

  const inFlightKeys = useRef<Set<string>>(new Set());
  const errorByKey = useRef<Record<string, string>>({});
  const retryCounts = useRef<Record<string, number>>({});
  const applyingRemoteKeys = useRef<Set<string>>(new Set());
  const applyingRemoteTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const getJson = useCallback((key: string, value: unknown): string => {
    const cached = cachedJsonRef.current[key];
    if (cached && cached.ref === value) return cached.json;
    const json = JSON.stringify(value);
    cachedJsonRef.current[key] = { ref: value, json };
    return json;
  }, []);

  useEffect(() => watchSyncUser(setUser), []);

  const recomputeStatus = useCallback(() => {
    if (!userRef.current) {
      setStatus(CLOUD_SYNC_AVAILABLE ? "signed-out" : "unavailable");
      return;
    }
    if (!navigator.onLine) {
      setStatus("offline");
      return;
    }
    if (inFlightKeys.current.size > 0) {
      setStatus("syncing");
      return;
    }
    const errMsgs = Object.values(errorByKey.current);
    if (errMsgs.length > 0) {
      setError(errMsgs[0]);
      setStatus("error");
      return;
    }
    setError("");
    setStatus("synced");
  }, []);

  const scheduleApplyClear = useCallback((key: string) => {
    clearTimeout(applyingRemoteTimers.current[key]);
    requestAnimationFrame(() => {
      applyingRemoteKeys.current.delete(key);
    });
    // Fallback timeout ensures flag never lingers if mobile tab is backgrounded (rAF paused)
    applyingRemoteTimers.current[key] = setTimeout(() => {
      applyingRemoteKeys.current.delete(key);
    }, 120);
  }, []);

  const applyRemoteEntry = useCallback(
    (key: string, current: SyncItem, localJson: string, localAt: number, remote: { updatedAt: number; data: string }) => {
      if (localAt <= 1 && hadDataAtBoot[key]) {
        try {
          localStorage.setItem(`meridian_backup_${key}`, localJson);
        } catch {
          /* ignore quota errors for backup */
        }
      }
      const parsed = JSON.parse(remote.data);
      lastSyncedJson.current[key] = remote.data;
      prevJson.current[key] = remote.data;
      applyingRemoteKeys.current.add(key);
      const meta = readMeta();
      meta[key] = remote.updatedAt;
      writeMeta(meta);
      current.apply(parsed);
      scheduleApplyClear(key);
    },
    [scheduleApplyClear]
  );

  const doPush = useCallback(
    async (uid: string, key: string) => {
      const item = itemsRef.current.find((i) => i.key === key);
      if (!item) return;

      let json = getJson(key, item.value);
      if (json.length > MAX_SYNC_PAYLOAD_CHARS && Array.isArray(item.value)) {
        const compacted = item.value.map((entry: any) => {
          if (!entry || typeof entry !== "object") return entry;
          const copy = { ...entry };
          if (typeof copy.content === "string" && copy.content.length > 3000) {
            copy.content = copy.content.slice(0, copy.vaultId ? 2000 : 8000);
          }
          if (typeof copy.previewText === "string" && copy.previewText.length > 1500) {
            copy.previewText = copy.previewText.slice(0, 1500);
          }
          if (Array.isArray(copy.bookmarks) && copy.bookmarks.length > 60) {
            copy.bookmarks = copy.bookmarks.slice(0, 60);
          }
          return copy;
        });
        const candidateJson = JSON.stringify(compacted);
        if (candidateJson.length <= MAX_SYNC_PAYLOAD_CHARS) {
          json = candidateJson;
        }
      }
      const updatedAt = readMeta()[key] || Date.now();
      lastSyncedJson.current[key] = json;

      inFlightKeys.current.add(key);
      recomputeStatus();

      try {
        remoteChunks.current[key] = await pushValue(
          uid,
          key,
          json,
          updatedAt,
          remoteChunks.current[key] || 0
        );
        delete errorByKey.current[key];
        delete retryCounts.current[key];
        inFlightKeys.current.delete(key);
        setLastSyncedAt(Date.now());
        recomputeStatus();
      } catch (e: any) {
        const msg = formatSyncError(e);
        delete lastSyncedJson.current[key];
        inFlightKeys.current.delete(key);
        errorByKey.current[key] = msg;
        recomputeStatus();

        const isOversized = msg.includes("exceeds cloud sync size limit");
        const attempt = retryCounts.current[key] || 0;
        if (!isOversized && navigator.onLine && attempt < RETRY_DELAYS_MS.length) {
          retryCounts.current[key] = attempt + 1;
          clearTimeout(timers.current[key]);
          timers.current[key] = setTimeout(() => {
            if (userRef.current?.uid === uid) {
              doPush(uid, key);
            }
          }, RETRY_DELAYS_MS[attempt]);
        }
      }
    },
    [getJson, recomputeStatus]
  );

  // Listen for changes from other devices
  useEffect(() => {
    if (!user) {
      inFlightKeys.current.clear();
      errorByKey.current = {};
      retryCounts.current = {};
      applyingRemoteKeys.current.clear();
      Object.values(applyingRemoteTimers.current).forEach(clearTimeout);
      applyingRemoteTimers.current = {};
      prevJson.current = {};
      prevValueRef.current = {};
      cachedJsonRef.current = {};
      lastSyncedJson.current = {};
      remoteChunks.current = {};
      seq.current = {};
      setError("");
      setStatus(CLOUD_SYNC_AVAILABLE ? "signed-out" : "unavailable");
      return;
    }

    const uid = user.uid;
    inFlightKeys.current.clear();
    errorByKey.current = {};
    retryCounts.current = {};
    applyingRemoteKeys.current.clear();
    setStatus(navigator.onLine ? "syncing" : "offline");

    prevJson.current = {};
    prevValueRef.current = {};
    for (const it of itemsRef.current) {
      prevJson.current[it.key] = getJson(it.key, it.value);
      prevValueRef.current[it.key] = it.value;
    }

    const unsubs = itemsRef.current.map((it) => {
      const key = it.key;
      return onSnapshot(
        metaRef(uid, key),
        async (snap) => {
          if (snap.metadata.hasPendingWrites) return;
          const mySeq = (seq.current[key] = (seq.current[key] || 0) + 1);
          if (!itemsRef.current.find((i) => i.key === key)) return;

          if (!snap.exists()) {
            const localAt = readMeta()[key] || 0;
            // Nothing in the cloud yet: upload what this device has (only if it holds real data)
            if (hadDataAtBoot[key] || localAt > 1) {
              const meta = readMeta();
              if (!meta[key] || meta[key] <= 1) {
                meta[key] = Date.now();
                writeMeta(meta);
              }
              doPush(uid, key);
            } else {
              delete errorByKey.current[key];
              setLastSyncedAt((prev) => prev ?? Date.now());
              recomputeStatus();
            }
            return;
          }

          const d = snap.data() as any;
          remoteChunks.current[key] = d.chunks || 0;
          let remote: { updatedAt: number; data: string } | null = null;
          let readErr: string | null = null;
          if (d.chunks) {
            remote = await readChunked(uid, key, d).catch((err: any) => {
              readErr = formatSyncError(err);
              return null;
            });
          } else if (typeof d.data === "string") {
            remote = { updatedAt: d.updatedAt, data: d.data };
          }
          if (readErr) {
            errorByKey.current[key] = readErr;
            recomputeStatus();
            return;
          }
          if (!remote || mySeq !== seq.current[key]) {
            recomputeStatus();
            return;
          }

          // Re-read local state AFTER async chunk fetch so fresh local edits aren't clobbered
          const current = itemsRef.current.find((i) => i.key === key);
          if (!current) return;
          if (timers.current[key]) {
            recomputeStatus();
            return;
          }
          const localJson = getJson(key, current.value);
          const localAt = readMeta()[key] || 0;

          if (remote.data === lastSyncedJson.current[key] || remote.data === localJson) {
            lastSyncedJson.current[key] = remote.data;
            const meta = readMeta();
            if (meta[key] !== remote.updatedAt && remote.data === localJson) {
              meta[key] = Math.max(meta[key] || 0, remote.updatedAt);
              writeMeta(meta);
            }
            delete errorByKey.current[key];
            setLastSyncedAt(Date.now());
            recomputeStatus();
            return;
          }

          if (remote.updatedAt > localAt) {
            try {
              applyRemoteEntry(key, current, localJson, localAt, remote);
              delete errorByKey.current[key];
              setLastSyncedAt(Date.now());
              recomputeStatus();
            } catch {
              applyingRemoteKeys.current.delete(key);
              recomputeStatus();
            }
          } else if (localAt - remote.updatedAt > CLOCK_SKEW_TOLERANCE_MS) {
            // This device is meaningfully newer: push
            doPush(uid, key);
          } else {
            lastSyncedJson.current[key] = remote.data;
            delete errorByKey.current[key];
            setLastSyncedAt(Date.now());
            recomputeStatus();
          }
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.GET, `users/${uid}/sync/${key}`);
          } catch (wrapped) {
            errorByKey.current[key] = formatSyncError(wrapped);
            recomputeStatus();
          }
        }
      );
    });

    const onOnline = () => {
      recomputeStatus();
      for (const key of Object.keys(errorByKey.current)) {
        retryCounts.current[key] = 0;
        clearTimeout(timers.current[key]);
        timers.current[key] = setTimeout(() => {
          if (userRef.current?.uid === uid) doPush(uid, key);
        }, 500);
      }
    };
    const onOffline = () => recomputeStatus();
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      unsubs.forEach((u) => u());
      Object.values(timers.current).forEach(clearTimeout);
      timers.current = {};
      Object.values(applyingRemoteTimers.current).forEach(clearTimeout);
      applyingRemoteTimers.current = {};
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [user, applyRemoteEntry, doPush, getJson, recomputeStatus]);

  // Push local edits (debounced)
  const signature = user ? items.map((i) => i.key).join("|") : "";
  useEffect(() => {
    if (!user) return;
    for (const it of itemsRef.current) {
      const isApplyingRemote = applyingRemoteKeys.current.has(it.key);
      if (!isApplyingRemote && prevValueRef.current[it.key] === it.value) {
        continue;
      }
      prevValueRef.current[it.key] = it.value;

      const json = getJson(it.key, it.value);
      if (isApplyingRemote) {
        applyingRemoteKeys.current.delete(it.key);
        clearTimeout(applyingRemoteTimers.current[it.key]);
        prevJson.current[it.key] = json;
        lastSyncedJson.current[it.key] = json;
        continue;
      }
      if (prevJson.current[it.key] === undefined) {
        prevJson.current[it.key] = json;
        continue;
      }
      if (json === prevJson.current[it.key]) continue;
      prevJson.current[it.key] = json;
      if (json === lastSyncedJson.current[it.key]) continue; // came from the cloud
      const meta = readMeta();
      meta[it.key] = Date.now();
      writeMeta(meta);
      retryCounts.current[it.key] = 0;
      clearTimeout(timers.current[it.key]);
      timers.current[it.key] = setTimeout(() => doPush(user.uid, it.key), PUSH_DELAY_MS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, signature, ...items.map((i) => i.value)]);

  const syncNow = useCallback(() => {
    if (!user) return;
    errorByKey.current = {};
    retryCounts.current = {};
    Object.values(timers.current).forEach(clearTimeout);
    timers.current = {};
    let pushedAny = false;
    for (const it of itemsRef.current) {
      const json = getJson(it.key, it.value);
      if (json !== lastSyncedJson.current[it.key]) {
        const meta = readMeta();
        meta[it.key] = Date.now();
        writeMeta(meta);
        pushedAny = true;
        doPush(user.uid, it.key);
      }
    }
    if (!pushedAny) {
      setLastSyncedAt(Date.now());
      recomputeStatus();
    }
  }, [user, doPush, getJson, recomputeStatus]);

  const forcePushAll = useCallback(() => {
    if (!user) return;
    errorByKey.current = {};
    retryCounts.current = {};
    Object.values(timers.current).forEach(clearTimeout);
    timers.current = {};
    const now = Date.now();
    const meta = readMeta();
    for (const it of itemsRef.current) {
      meta[it.key] = now;
    }
    writeMeta(meta);
    for (const it of itemsRef.current) {
      void doPush(user.uid, it.key);
    }
  }, [user, doPush]);

  const pullLatestFromCloud = useCallback(async () => {
    const uid = userRef.current?.uid;
    if (!uid || !navigator.onLine) return;
    errorByKey.current = {};
    setStatus("syncing");
    try {
      for (const it of itemsRef.current) {
        const key = it.key;
        inFlightKeys.current.add(key);
        try {
          const remote = await pullValueFromServer(uid, key);
          if (remote) {
            remoteChunks.current[key] = remote.chunks;
            const localJson = getJson(key, it.value);
            const localAt = readMeta()[key] || 0;
            if (remote.data !== localJson) {
              applyRemoteEntry(key, it, localJson, localAt, remote);
            }
          }
          delete errorByKey.current[key];
        } catch (err) {
          errorByKey.current[key] = formatSyncError(err);
        } finally {
          inFlightKeys.current.delete(key);
        }
      }
      setLastSyncedAt(Date.now());
    } finally {
      recomputeStatus();
    }
  }, [applyRemoteEntry, getJson, recomputeStatus]);

  const signIn = useCallback(async () => {
    try {
      setError("");
      await signInForSync();
    } catch (e: any) {
      const code = e?.code || "";
      if (code.includes("popup-closed") || code.includes("cancelled")) return;
      if (code.includes("popup-blocked")) {
        setError(
          "Sign-in popup was blocked by this browser. Please allow popups for this site and tap Sync again."
        );
      } else if (code.includes("unauthorized-domain")) {
        setError(
          "This website address is not authorised in Firebase yet (Authentication → Settings → Authorized domains)."
        );
      } else {
        setError(e?.message || "Sign-in failed");
      }
      setStatus("error");
    }
  }, []);

  const signOutNow = useCallback(async () => {
    await signOutOfSync();
  }, []);

  return {
    user,
    status,
    error,
    lastSyncedAt,
    signIn,
    signOut: signOutNow,
    syncNow,
    pullLatestFromCloud,
    forcePushAll,
  };
}
