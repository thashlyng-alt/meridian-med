export interface OneDriveUser {
  displayName: string;
  email: string;
}

export interface OneDriveStatus {
  configured: boolean;
  connected: boolean;
  user: OneDriveUser | null;
  tenant: string;
  defaultRedirectUri: string;
}

export interface OneDriveEntryItem {
  id: string;
  name: string;
  mimeType: string;
  isFolder: boolean;
  sizeBytes?: number;
  modifiedTime?: string;
  webViewLink?: string;
  remoteDriveId?: string;
  remoteItemId?: string;
}

let cachedOneDriveConnected = false;
let cachedOneDriveUser: OneDriveUser | null = null;

export function isOneDriveConnected(): boolean {
  return cachedOneDriveConnected;
}

export function getOneDriveUser(): OneDriveUser | null {
  return cachedOneDriveUser;
}

export async function signOutOneDrive(): Promise<void> {
  cachedOneDriveConnected = false;
  cachedOneDriveUser = null;
  try {
    await fetch("/api/auth/onedrive/logout", {
      method: "POST",
      credentials: "include",
    });
  } catch {
    // ignore network errors during sign-out cleanup
  }
}

export async function getOneDriveStatus(): Promise<OneDriveStatus> {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const res = await fetch(
    `/api/auth/onedrive/status${origin ? `?origin=${encodeURIComponent(origin)}` : ""}`,
    { credentials: "include" }
  );
  if (!res.ok) {
    throw new Error("Could not check OneDrive integration status.");
  }
  const status = (await res.json()) as OneDriveStatus;
  cachedOneDriveConnected = Boolean(status.connected);
  cachedOneDriveUser = status.connected ? status.user || null : null;
  return status;
}

export async function signInWithOneDrive(): Promise<{
  user: OneDriveUser;
}> {
  const resp = await fetch(
    `/api/auth/onedrive/url?origin=${encodeURIComponent(window.location.origin)}`,
    { credentials: "include" }
  );
  const authData = (await resp.json()) as { url?: string; error?: string };
  if (!resp.ok || !authData.url) {
    throw new Error(authData.error || "OneDrive OAuth is not configured yet.");
  }

  const popup = window.open(
    authData.url,
    "meridian_onedrive_oauth",
    "width=560,height=680,menubar=no,toolbar=no,status=no"
  );

  if (!popup) {
    throw new Error(
      "Popup blocked by browser. Please allow popups for this site to connect OneDrive."
    );
  }

  return new Promise((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(closedTimer);
      window.clearTimeout(timeoutTimer);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== popup) return;
      const msgType = event.data?.type;
      if (msgType !== "OAUTH_AUTH_SUCCESS" && msgType !== "OAUTH_AUTH_ERROR") return;
      if (event.data?.provider && event.data.provider !== "onedrive") return;

      settled = true;
      cleanup();

      if (msgType === "OAUTH_AUTH_ERROR" || event.data?.error) {
        reject(new Error(String(event.data?.error || "OneDrive sign-in failed.")));
        return;
      }

      const rawUser = event.data?.user || {};
      const user: OneDriveUser = {
        displayName: String(rawUser.displayName || "OneDrive User"),
        email: String(rawUser.email || ""),
      };

      cachedOneDriveConnected = true;
      cachedOneDriveUser = user;

      resolve({ user });
    };

    const closedTimer = window.setInterval(() => {
      if (popup.closed && !settled) {
        settled = true;
        cleanup();
        reject(new Error("OneDrive sign-in window was closed before completing."));
      }
    }, 500);

    const timeoutTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        try {
          if (!popup.closed) popup.close();
        } catch {
          // ignore
        }
        reject(new Error("OneDrive sign-in timed out. Please try again."));
      }
    }, 180_000);

    window.addEventListener("message", onMessage);
  });
}

export async function listOneDriveEntries(options?: {
  folderId?: string;
  sharedWithMe?: boolean;
  searchQuery?: string;
}): Promise<OneDriveEntryItem[]> {
  const params = new URLSearchParams();
  if (options?.folderId && options.folderId !== "root") {
    params.set("folderId", options.folderId);
  }
  if (options?.sharedWithMe) {
    params.set("sharedWithMe", "1");
  }
  const trimmedQuery = (options?.searchQuery || "").trim();
  if (trimmedQuery) {
    params.set("q", trimmedQuery);
  }

  const res = await fetch(`/api/onedrive/entries?${params.toString()}`, {
    credentials: "include",
  });

  if (!res.ok) {
    if (res.status === 401) {
      cachedOneDriveConnected = false;
      cachedOneDriveUser = null;
      throw new Error("OneDrive session expired. Please sign in again.");
    }
    const errJson = await res.json().catch(() => ({}));
    throw new Error(
      errJson?.error || "Could not load files from Microsoft OneDrive."
    );
  }

  const data = (await res.json()) as { entries?: OneDriveEntryItem[] };
  return Array.isArray(data.entries) ? data.entries : [];
}

export async function downloadOneDriveFile(
  item: OneDriveEntryItem
): Promise<File> {
  const params = new URLSearchParams({
    itemId: item.id,
    name: item.name,
  });
  if (item.remoteDriveId) params.set("remoteDriveId", item.remoteDriveId);
  if (item.remoteItemId) params.set("remoteItemId", item.remoteItemId);

  const res = await fetch(`/api/onedrive/download?${params.toString()}`, {
    credentials: "include",
  });
  if (!res.ok) {
    if (res.status === 401) {
      cachedOneDriveConnected = false;
      cachedOneDriveUser = null;
      throw new Error("OneDrive authorization expired. Please sign in again.");
    }
    const errJson = await res.json().catch(() => ({}));
    throw new Error(
      errJson?.error || `Failed to download "${item.name}" from OneDrive.`
    );
  }

  const blob = await res.blob();
  return new File([blob], item.name, {
    type: item.mimeType || blob.type || "application/octet-stream",
  });
}

export async function uploadTextToOneDrive(
  content: string,
  fileName: string,
  mimeType = "text/markdown;charset=utf-8",
  folderName = "Meridian Med Vault"
): Promise<OneDriveEntryItem> {
  const res = await fetch("/api/onedrive/upload", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileName, content, mimeType, folderName }),
  });
  if (!res.ok) {
    if (res.status === 401) {
      cachedOneDriveConnected = false;
      cachedOneDriveUser = null;
      throw new Error("OneDrive session expired. Please sign in again.");
    }
    const errJson = await res.json().catch(() => ({}));
    throw new Error(
      errJson?.error || `Failed to upload "${fileName}" to OneDrive.`
    );
  }
  const json = (await res.json()) as { item: OneDriveEntryItem };
  return json.item;
}
