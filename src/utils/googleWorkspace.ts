import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type Auth,
  type User,
} from "firebase/auth";
import type { StudyTask } from "../types";

import firebaseConfig from "../../firebase-applet-config.json";

export const WORKSPACE_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/tasks",
  "https://www.googleapis.com/auth/drive.readonly",
  "https://www.googleapis.com/auth/drive.file",
];

export const isWorkspaceConfigured = Boolean(
  firebaseConfig && firebaseConfig.apiKey
);

let cachedAccessToken: string | null = null;
let isSigningIn = false;

function getFirebaseAuth(): Auth | null {
  if (!firebaseConfig || !firebaseConfig.apiKey) return null;
  const app: FirebaseApp =
    getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  return getAuth(app);
}

export function initWorkspaceAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onSignedOut?: () => void
) {
  const auth = getFirebaseAuth();
  if (!auth) {
    onSignedOut?.();
    return () => {};
  }

  return onAuthStateChanged(auth, (user) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onSignedOut?.();
    }
  });
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string;
} | null> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error(
      "Google Workspace connection is pending project confirmation."
    );
  }

  const provider = new GoogleAuthProvider();
  WORKSPACE_SCOPES.forEach((s) => provider.addScope(s));

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Could not retrieve Google access token.");
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutWorkspace(): Promise<void> {
  const auth = getFirebaseAuth();
  cachedAccessToken = null;
  if (auth) {
    await auth.signOut();
  }
}

export function getCachedToken(): string | null {
  return cachedAccessToken;
}

export function getCurrentWorkspaceUser(): User | null {
  const auth = getFirebaseAuth();
  return auth?.currentUser || null;
}

export interface GoogleCalendarEventItem {
  id: string;
  summary: string;
  start: string;
  end: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  status: string;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
  modifiedTime?: string;
  webViewLink?: string;
  isGoogleNative: boolean;
  isFolder?: boolean;
  parents?: string[];
}

export async function fetchTodayCalendarEvents(
  token: string
): Promise<GoogleCalendarEventItem[]> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const url = new URL(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events"
  );
  url.searchParams.set("timeMin", startOfDay.toISOString());
  url.searchParams.set("timeMax", endOfDay.toISOString());
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to load Google Calendar events.");
  const data = await res.json();
  return (data.items || []).map(
    (ev: {
      id: string;
      summary?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }) => ({
      id: ev.id,
      summary: ev.summary || "Untitled event",
      start: ev.start?.dateTime || ev.start?.date || "",
      end: ev.end?.dateTime || ev.end?.date || "",
    })
  );
}

export async function createCalendarStudyEvent(
  token: string,
  task: StudyTask
): Promise<void> {
  const [hh, mm] = task.suggestedTime.split(":").map(Number);
  const start = new Date();
  start.setHours(hh || 17, mm || 0, 0, 0);
  const end = new Date(start.getTime() + task.durationMinutes * 60000);

  const res = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: `Meridian Med: ${task.title}`,
        description: task.gentleTip || "Suggested medical study block",
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() },
      }),
    }
  );
  if (!res.ok) throw new Error("Failed to add event to Google Calendar.");
}

export async function fetchGoogleTasks(token: string): Promise<GoogleTaskItem[]> {
  const res = await fetch(
    "https://tasks.googleapis.com/tasks/v1/lists/@default/tasks?showCompleted=true&maxResults=20",
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) throw new Error("Failed to load Google Tasks.");
  const data = await res.json();
  return (data.items || []).map(
    (t: { id: string; title?: string; status?: string }) => ({
      id: t.id,
      title: t.title || "Untitled task",
      status: t.status || "needsAction",
    })
  );
}

export async function createGoogleTask(
  token: string,
  task: StudyTask
): Promise<void> {
  const res = await fetch(
    "https://tasks.googleapis.com/tasks/v1/lists/@default/tasks",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: `${task.title} (${task.durationMinutes}m)`,
        notes: task.gentleTip || "Added from Meridian Med Study Buddy",
      }),
    }
  );
  if (!res.ok) throw new Error("Failed to create Google Task.");
}

// ============================================================================
// GOOGLE DRIVE API (LIVE FILE LISTING, DOWNLOAD/EXPORT, & FOLDER BACKUP)
// ============================================================================

export async function listGoogleDriveEntries(
  token: string,
  options?: {
    folderId?: string;
    sharedWithMe?: boolean;
    searchQuery?: string;
  }
): Promise<DriveFileItem[]> {
  const url = new URL("https://www.googleapis.com/drive/v3/files");
  url.searchParams.set(
    "fields",
    "files(id,name,mimeType,size,modifiedTime,webViewLink,parents)"
  );
  url.searchParams.set("orderBy", "folder,modifiedTime desc");
  url.searchParams.set("pageSize", "60");
  url.searchParams.set("supportsAllDrives", "true");
  url.searchParams.set("includeItemsFromAllDrives", "true");

  const clauses = ["trashed = false"];
  const cleanedSearch = (options?.searchQuery || "").trim().replace(/'/g, "\\'");

  if (options?.sharedWithMe) {
    clauses.push("sharedWithMe = true");
  } else if (cleanedSearch) {
    clauses.push(`name contains '${cleanedSearch}'`);
  } else if (options?.folderId) {
    const safeFolder = options.folderId.replace(/'/g, "\\'");
    clauses.push(`'${safeFolder}' in parents`);
  } else {
    clauses.push("'root' in parents");
  }

  if (cleanedSearch && options?.sharedWithMe) {
    clauses.push(`name contains '${cleanedSearch}'`);
  }

  url.searchParams.set("q", clauses.join(" and "));

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    if (res.status === 401) {
      cachedAccessToken = null;
      throw new Error("Google Drive session expired. Please sign in again.");
    }
    throw new Error("Could not load files from Google Drive.");
  }
  const data = await res.json();
  return (data.files || []).map(
    (f: {
      id: string;
      name?: string;
      mimeType?: string;
      size?: string;
      modifiedTime?: string;
      webViewLink?: string;
      parents?: string[];
    }) => {
      const mimeType = f.mimeType || "application/octet-stream";
      const isFolder = mimeType === "application/vnd.google-apps.folder";
      return {
        id: f.id,
        name: f.name || "Untitled file",
        mimeType,
        sizeBytes: f.size ? Number(f.size) : undefined,
        modifiedTime: f.modifiedTime,
        webViewLink: f.webViewLink,
        isFolder,
        parents: f.parents,
        isGoogleNative:
          !isFolder && mimeType.startsWith("application/vnd.google-apps."),
      };
    }
  );
}

export async function listGoogleDriveFiles(
  token: string,
  searchQuery?: string
): Promise<DriveFileItem[]> {
  const entries = await listGoogleDriveEntries(token, { searchQuery });
  return entries.filter((entry) => !entry.isFolder);
}

export async function downloadGoogleDriveFile(
  token: string,
  item: DriveFileItem
): Promise<File> {
  let fetchUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
    item.id
  )}?alt=media`;
  let targetFileName = item.name;
  let targetMime = item.mimeType || "application/octet-stream";

  if (item.mimeType === "application/vnd.google-apps.document") {
    fetchUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      item.id
    )}/export?mimeType=text/plain`;
    targetFileName = item.name.endsWith(".txt") ? item.name : `${item.name}.txt`;
    targetMime = "text/plain";
  } else if (item.mimeType === "application/vnd.google-apps.presentation") {
    fetchUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      item.id
    )}/export?mimeType=text/plain`;
    targetFileName = item.name.endsWith(".txt") ? item.name : `${item.name}.txt`;
    targetMime = "text/plain";
  } else if (item.mimeType === "application/vnd.google-apps.spreadsheet") {
    fetchUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      item.id
    )}/export?mimeType=text/csv`;
    targetFileName = item.name.endsWith(".csv") ? item.name : `${item.name}.csv`;
    targetMime = "text/csv";
  } else if (item.isGoogleNative) {
    fetchUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      item.id
    )}/export?mimeType=application/pdf`;
    targetFileName = item.name.endsWith(".pdf") ? item.name : `${item.name}.pdf`;
    targetMime = "application/pdf";
  }

  const res = await fetch(fetchUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    if (res.status === 401) {
      cachedAccessToken = null;
      throw new Error("Google Drive authorization expired. Please sign in again.");
    }
    throw new Error(`Failed to download "${item.name}" from Google Drive.`);
  }

  const blob = await res.blob();
  return new File([blob], targetFileName, {
    type: targetMime || blob.type || "application/octet-stream",
  });
}

export async function findOrCreateDriveFolder(
  token: string,
  folderName = "Meridian Med Vault",
  parentId?: string
): Promise<string> {
  const safeName = folderName.replace(/'/g, "\\'");
  let q = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  if (parentId) {
    q += ` and '${parentId}' in parents`;
  }
  const queryUrl = new URL("https://www.googleapis.com/drive/v3/files");
  queryUrl.searchParams.set("fields", "files(id,name)");
  queryUrl.searchParams.set("q", q);

  const searchRes = await fetch(queryUrl.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!searchRes.ok) {
    throw new Error("Failed to check folder in Google Drive.");
  }
  const searchData = await searchRes.json();
  if (Array.isArray(searchData.files) && searchData.files.length > 0) {
    return searchData.files[0].id as string;
  }

  const bodyData: any = {
    name: folderName,
    mimeType: "application/vnd.google-apps.folder",
  };
  if (parentId) {
    bodyData.parents = [parentId];
  }

  const createRes = await fetch("https://www.googleapis.com/drive/v3/files", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(bodyData),
  });
  if (!createRes.ok) {
    throw new Error("Failed to create folder in Google Drive.");
  }
  const created = await createRes.json();
  return created.id as string;
}

export async function uploadFileToGoogleDrive(
  token: string,
  blob: Blob,
  fileName: string,
  mimeType: string,
  folderId: string
): Promise<DriveFileItem> {
  const metadata = {
    name: fileName,
    parents: [folderId],
  };

  const form = new FormData();
  form.append(
    "metadata",
    new Blob([JSON.stringify(metadata)], { type: "application/json" })
  );
  form.append("file", blob, fileName);

  const res = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: form,
    }
  );
  if (!res.ok) {
    if (res.status === 401) {
      cachedAccessToken = null;
      throw new Error("Google Drive session expired. Please sign in again.");
    }
    throw new Error("Failed to back up file to Google Drive.");
  }
  const f = await res.json();
  return {
    id: f.id,
    name: f.name || fileName,
    mimeType: f.mimeType || mimeType,
    sizeBytes: f.size ? Number(f.size) : blob.size,
    modifiedTime: f.modifiedTime,
    webViewLink: f.webViewLink,
    isGoogleNative: false,
  };
}

export function downloadStudyIcs(tasks: StudyTask[]) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const formatUtc = (d: Date) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(
      d.getUTCDate()
    )}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Meridian Med//Study Buddy//EN",
  ];

  tasks.forEach((t, idx) => {
    const [hh, mm] = t.suggestedTime.split(":").map(Number);
    const start = new Date();
    start.setHours(hh || 17, mm || 0, 0, 0);
    const end = new Date(start.getTime() + t.durationMinutes * 60000);
    lines.push(
      "BEGIN:VEVENT",
      `UID:meridian-med-${t.id}-${idx}@studybuddy`,
      `DTSTAMP:${formatUtc(new Date())}`,
      `DTSTART:${formatUtc(start)}`,
      `DTEND:${formatUtc(end)}`,
      `SUMMARY:${t.title.replace(/,/g, "\\,")}`,
      `DESCRIPTION:${(t.gentleTip || "Meridian Med study suggestion").replace(/,/g, "\\,")}`,
      "END:VEVENT"
    );
  });

  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "meridian-med-study-plan.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
