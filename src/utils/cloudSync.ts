import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import {
  initializeFirestore,
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  writeBatch,
  type Firestore,
} from "firebase/firestore";

import firebaseConfig from "../../firebase-applet-config.json";

export const CLOUD_SYNC_AVAILABLE = Boolean(firebaseConfig && firebaseConfig.apiKey);

const CHUNK_SIZE = 200_000; // characters per Firestore document (limit is ~1 MiB)
const BATCH_OP_LIMIT = 12; // keep well below Firestore's 10 MiB / 500 op batch limits
export const MAX_SYNC_PAYLOAD_CHARS = 2_500_000;

let fallbackDeviceId: string | null = null;
let connectionTested = false;

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function getApp(): FirebaseApp {
  return getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
}

export function getSyncAuth(): Auth | null {
  if (!CLOUD_SYNC_AVAILABLE) return null;
  return getAuth(getApp());
}

let dbInstance: Firestore | null = null;
export function getDb(): Firestore {
  if (dbInstance) return dbInstance;
  const app = getApp();
  const dbId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
  try {
    dbInstance = dbId
      ? initializeFirestore(app, { experimentalAutoDetectLongPolling: true }, dbId)
      : initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  } catch {
    dbInstance = dbId ? getFirestore(app, dbId) : getFirestore(app);
  }
  return dbInstance;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const auth = getSyncAuth();
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (!CLOUD_SYNC_AVAILABLE || connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(getDb(), "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

if (typeof window !== "undefined" && CLOUD_SYNC_AVAILABLE) {
  void testConnection();
}

export function watchSyncUser(cb: (user: User | null) => void): () => void {
  const auth = getSyncAuth();
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}

export async function signInForSync(): Promise<void> {
  const auth = getSyncAuth();
  if (!auth) throw new Error("Cloud sync is not configured.");
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch {
    // Fallback to default auth persistence if storage is restricted
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await signInWithPopup(auth, provider);
}

export async function signOutOfSync(): Promise<void> {
  const auth = getSyncAuth();
  if (auth) await signOut(auth);
}

export function getDeviceId(): string {
  const k = "meridian_sync_device_v1";
  try {
    let id = localStorage.getItem(k);
    if (!id) {
      id = `dev-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
      localStorage.setItem(k, id);
    }
    return id;
  } catch {
    if (!fallbackDeviceId) {
      fallbackDeviceId = `dev-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    }
    return fallbackDeviceId;
  }
}

export interface RemoteEntry {
  updatedAt: number;
  data: string;
}

// Layout: users/{uid}/sync/{key}  -> { updatedAt, deviceId, data? , chunks, version }
//         users/{uid}/sync/{key}__c{i} -> { version, data }   (only for large values)
export function metaRef(uid: string, key: string) {
  return doc(getDb(), "users", uid, "sync", key);
}

export async function pushValue(
  uid: string,
  key: string,
  data: string,
  updatedAt: number,
  previousChunks: number
): Promise<number> {
  if (data.length > MAX_SYNC_PAYLOAD_CHARS) {
    throw new Error(`"${key}" exceeds cloud sync size limit.`);
  }

  const db = getDb();
  const version = `${updatedAt}-${Math.random().toString(36).slice(2, 8)}`;
  const deviceId = getDeviceId();
  const path = `users/${uid}/sync/${key}`;

  try {
    if (data.length <= CHUNK_SIZE) {
      const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
        (b) => b.set(metaRef(uid, key), { updatedAt, deviceId, version, chunks: 0, data }),
      ];
      for (let i = 0; i < previousChunks; i++) {
        ops.push((b) => b.delete(doc(db, "users", uid, "sync", `${key}__c${i}`)));
      }
      for (let i = 0; i < ops.length; i += BATCH_OP_LIMIT) {
        const batch = writeBatch(db);
        ops.slice(i, i + BATCH_OP_LIMIT).forEach((applyOp) => applyOp(batch));
        await batch.commit();
      }
      return 0;
    }

    const chunks: string[] = [];
    for (let i = 0; i < data.length; i += CHUNK_SIZE) {
      chunks.push(data.slice(i, i + CHUNK_SIZE));
    }

    const chunkOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = chunks.map(
      (piece, i) => (b) =>
        b.set(doc(db, "users", uid, "sync", `${key}__c${i}`), { version, data: piece })
    );
    for (let i = chunks.length; i < previousChunks; i++) {
      chunkOps.push((b) => b.delete(doc(db, "users", uid, "sync", `${key}__c${i}`)));
    }

    // Write/clean up chunk docs in small batches first so meta never points to incomplete chunks
    for (let i = 0; i < chunkOps.length; i += BATCH_OP_LIMIT) {
      const batch = writeBatch(db);
      chunkOps.slice(i, i + BATCH_OP_LIMIT).forEach((applyOp) => applyOp(batch));
      await batch.commit();
    }

    const metaBatch = writeBatch(db);
    metaBatch.set(metaRef(uid, key), { updatedAt, deviceId, version, chunks: chunks.length });
    await metaBatch.commit();
    return chunks.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function readChunked(
  uid: string,
  key: string,
  meta: { updatedAt: number; version: string; chunks: number },
  fromServer = false
): Promise<RemoteEntry | null> {
  const db = getDb();
  const path = `users/${uid}/sync/${key}`;
  try {
    const snaps = await Promise.all(
      Array.from({ length: meta.chunks }, (_, i) => {
        const ref = doc(db, "users", uid, "sync", `${key}__c${i}`);
        return fromServer ? getDocFromServer(ref) : getDoc(ref);
      })
    );
    let out = "";
    for (const s of snaps) {
      const d = s.data();
      if (!s.exists() || !d || d.version !== meta.version) return null; // mid-write; next snapshot fixes it
      out += d.data as string;
    }
    return { updatedAt: meta.updatedAt, data: out };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function pullValueFromServer(
  uid: string,
  key: string
): Promise<(RemoteEntry & { chunks: number }) | null> {
  const path = `users/${uid}/sync/${key}`;
  try {
    const snap = await getDocFromServer(metaRef(uid, key));
    if (!snap.exists()) return null;
    const d = snap.data() as { updatedAt: number; version: string; chunks?: number; data?: string };
    const chunks = d.chunks || 0;
    if (chunks > 0) {
      const assembled = await readChunked(uid, key, {
        updatedAt: d.updatedAt,
        version: d.version,
        chunks,
      }, true);
      return assembled ? { ...assembled, chunks } : null;
    }
    if (typeof d.data === "string") {
      return { updatedAt: d.updatedAt, data: d.data, chunks: 0 };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
