export interface LectureTranscriptSegment {
  startSec: number;
  endSec: number;
  text: string;
}

export interface LectureDetectedStructure {
  term: string;
  clinicalContext: string;
}

export interface LecturePinnedNote {
  id: string;
  timeSec: number;
  text: string;
  tag?: string;
  createdAt: number;
}

export interface StoredLectureRecording {
  id: string;
  title: string;
  createdAt: number;
  durationSec: number;
  mimeType: string;
  blob: Blob;
  summary?: string;
  cleanedTranscript?: string;
  segments?: LectureTranscriptSegment[];
  detectedStructures?: LectureDetectedStructure[];
  pinnedNotes?: LecturePinnedNote[];
}

const DB_NAME = "meridian_lecture_audio_v1";
const STORE_NAME = "recordings";

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error || new Error("Failed to open audio store"));
  });
}

async function withAudioDb<T>(fn: (db: IDBDatabase) => Promise<T>): Promise<T> {
  const db = await openAudioDb();
  try {
    return await fn(db);
  } finally {
    db.close();
  }
}

export async function listLectureRecordings(): Promise<StoredLectureRecording[]> {
  try {
    return await withAudioDb(
      (db) =>
        new Promise<StoredLectureRecording[]>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readonly");
          const req = tx.objectStore(STORE_NAME).getAll();
          req.onsuccess = () => {
            const list = (req.result as StoredLectureRecording[]) || [];
            resolve(list.sort((a, b) => b.createdAt - a.createdAt));
          };
          req.onerror = () => reject(req.error);
        })
    );
  } catch {
    return [];
  }
}

export async function saveLectureRecording(rec: StoredLectureRecording): Promise<void> {
  await withAudioDb(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(rec);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      })
  );
}

export async function deleteLectureRecording(id: string): Promise<void> {
  try {
    await withAudioDb(
      (db) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).delete(id);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        })
    );
  } catch {
    // ignore cleanup error
  }
}
