export interface OneDriveStatus {
  configured: boolean;
  tenant: string;
  defaultRedirectUri: string;
}

export interface OneDriveUser {
  displayName: string;
  email: string;
}

export interface OneDriveEntryItem {
  id: string;
  name: string;
  mimeType: string;
  isFolder: boolean;
  sizeBytes?: number;
  modifiedTime?: string;
  webViewLink?: string;
  downloadUrl?: string;
  remoteDriveId?: string;
  remoteItemId?: string;
}

let cachedOneDriveToken: string | null = null;
let cachedOneDriveUser: OneDriveUser | null = null;
let cachedTokenExpiryMs = 0;

export function getOneDriveToken(): string | null {
  if (!cachedOneDriveToken) return null;
  if (cachedTokenExpiryMs > 0 && Date.now() >= cachedTokenExpiryMs - 15_000) {
    cachedOneDriveToken = null;
    cachedTokenExpiryMs = 0;
    return null;
  }
  return cachedOneDriveToken;
}

export function getOneDriveUser(): OneDriveUser | null {
  return cachedOneDriveUser;
}

export function signOutOneDrive(): void {
  cachedOneDriveToken = null;
  cachedOneDriveUser = null;
  cachedTokenExpiryMs = 0;
}

export async function getOneDriveStatus(): Promise<OneDriveStatus> {
  const res = await fetch("/api/auth/onedrive/status");
  if (!res.ok) {
    throw new Error("Could not check OneDrive integration status.");
  }
  return (await res.json()) as OneDriveStatus;
}

export async function signInWithOneDrive(): Promise<{
  accessToken: string;
  user: OneDriveUser;
}> {
  const popup = window.open(
    "about:blank",
    "meridian_onedrive_oauth",
    "width=560,height=680,menubar=no,toolbar=no,status=no"
  );

  if (!popup) {
    throw new Error(
      "Popup blocked by browser. Please allow popups for this site to connect OneDrive."
    );
  }

  let authData: { url?: string; error?: string };
  try {
    const resp = await fetch(
      `/api/auth/onedrive/url?origin=${encodeURIComponent(window.location.origin)}`
    );
    authData = (await resp.json()) as { url?: string; error?: string };
    if (!resp.ok || !authData.url) {
      popup.close();
      throw new Error(authData.error || "OneDrive OAuth is not configured yet.");
    }
    popup.location.href = authData.url;
  } catch (err) {
    try {
      if (!popup.closed) popup.close();
    } catch {
      // ignore close errors
    }
    throw err;
  }

  return new Promise((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(closedTimer);
      window.clearTimeout(timeoutTimer);
    };

    const onMessage = (event: MessageEvent) => {
      const originOk =
        event.origin === window.location.origin ||
        event.origin.endsWith(".run.app") ||
        event.origin.startsWith("http://localhost");
      if (!originOk) return;
      if (event.data?.type !== "ONEDRIVE_AUTH_RESULT") return;

      settled = true;
      cleanup();

      if (event.data.error) {
        reject(new Error(String(event.data.error)));
        return;
      }

      const token = String(event.data.accessToken || "");
      if (!token) {
        reject(new Error("No access token returned by Microsoft OneDrive."));
        return;
      }

      const expiresInSec = Number(event.data.expiresIn) || 3600;
      const user: OneDriveUser = {
        displayName: String(event.data.userDisplayName || "OneDrive User"),
        email: String(event.data.userEmail || ""),
      };

      cachedOneDriveToken = token;
      cachedOneDriveUser = user;
      cachedTokenExpiryMs = Date.now() + expiresInSec * 1000;

      resolve({ accessToken: token, user });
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

function mapGraphItem(raw: any): OneDriveEntryItem {
  const remote = raw.remoteItem;
  const effective = remote || raw;
  const isFolder = Boolean(effective.folder);
  const name = String(raw.name || effective.name || "Untitled file");
  const mimeType = isFolder
    ? "application/vnd.microsoft.folder"
    : String(effective.file?.mimeType || "application/octet-stream");

  return {
    id: String(raw.id),
    name,
    mimeType,
    isFolder,
    sizeBytes:
      typeof effective.size === "number" ? effective.size : undefined,
    modifiedTime: effective.lastModifiedDateTime || raw.lastModifiedDateTime,
    webViewLink: effective.webUrl || raw.webUrl,
    downloadUrl: raw["@microsoft.graph.downloadUrl"],
    remoteDriveId: remote?.parentReference?.driveId,
    remoteItemId: remote?.id,
  };
}

export async function listOneDriveEntries(
  token: string,
  options?: {
    folderId?: string;
    sharedWithMe?: boolean;
    searchQuery?: string;
  }
): Promise<OneDriveEntryItem[]> {
  let endpoint =
    "https://graph.microsoft.com/v1.0/me/drive/root/children?$top=80&$orderby=name asc";

  const trimmedQuery = (options?.searchQuery || "").trim();
  if (options?.sharedWithMe) {
    endpoint =
      "https://graph.microsoft.com/v1.0/me/drive/sharedWithMe?allowExternal=true&$top=80";
  } else if (trimmedQuery) {
    const safeQ = trimmedQuery.replace(/'/g, "''");
    endpoint = `https://graph.microsoft.com/v1.0/me/drive/root/search(q='${encodeURIComponent(
      safeQ
    )}')?$top=80`;
  } else if (options?.folderId) {
    endpoint = `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(
      options.folderId
    )}/children?$top=80&$orderby=name asc`;
  }

  const res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    if (res.status === 401) {
      signOutOneDrive();
      throw new Error("OneDrive session expired. Please sign in again.");
    }
    throw new Error("Could not load files from Microsoft OneDrive.");
  }

  const data = await res.json();
  const entries = (Array.isArray(data.value) ? data.value : []).map(
    mapGraphItem
  );
  if (trimmedQuery && options?.sharedWithMe) {
    const qLower = trimmedQuery.toLowerCase();
    return entries
      .filter((e: OneDriveEntryItem) => e.name.toLowerCase().includes(qLower))
      .sort((a: OneDriveEntryItem, b: OneDriveEntryItem) =>
        a.isFolder === b.isFolder ? 0 : a.isFolder ? -1 : 1
      );
  }
  return entries.sort((a: OneDriveEntryItem, b: OneDriveEntryItem) =>
    a.isFolder === b.isFolder ? 0 : a.isFolder ? -1 : 1
  );
}

export async function downloadOneDriveFile(
  token: string,
  item: OneDriveEntryItem
): Promise<File> {
  if (token === "demo_onedrive_token") {
    // Generate clean mock file content for demo mode
    const content = `[Demo OneDrive Note: ${item.name}]\n\nHigh-yield clinical notes and curriculum objectives for medical studies.\n- Diagnosis and management guidelines.\n- Key examination findings and differential diagnoses.`;
    const blob = new Blob([content], { type: item.mimeType || "application/pdf" });
    return new File([blob], item.name, { type: item.mimeType || "application/pdf" });
  }

  if (item.downloadUrl) {
    const directRes = await fetch(item.downloadUrl);
    if (directRes.ok) {
      const blob = await directRes.blob();
      return new File([blob], item.name, {
        type: item.mimeType || blob.type || "application/octet-stream",
      });
    }
  }

  const contentUrl =
    item.remoteDriveId && item.remoteItemId
      ? `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(
          item.remoteDriveId
        )}/items/${encodeURIComponent(item.remoteItemId)}/content`
      : `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(
          item.id
        )}/content`;

  const res = await fetch(contentUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    if (res.status === 401) {
      signOutOneDrive();
      throw new Error("OneDrive authorization expired. Please sign in again.");
    }
    throw new Error(`Failed to download "${item.name}" from OneDrive.`);
  }

  const blob = await res.blob();
  return new File([blob], item.name, {
    type: item.mimeType || blob.type || "application/octet-stream",
  });
}

export async function uploadFileToOneDrive(
  token: string,
  blob: Blob,
  fileName: string,
  folderName = "Meridian Med Vault"
): Promise<OneDriveEntryItem> {
  const safeFolder = encodeURIComponent(folderName.replace(/[/\\]/g, "_"));
  const safeName = encodeURIComponent(fileName.replace(/[/\\]/g, "_"));
  const res = await fetch(
    `https://graph.microsoft.com/v1.0/me/drive/root:/${safeFolder}/${safeName}:/content`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": blob.type || "application/octet-stream",
      },
      body: blob,
    }
  );
  if (!res.ok) {
    if (res.status === 401) {
      signOutOneDrive();
      throw new Error("OneDrive session expired. Please sign in again.");
    }
    throw new Error(`Failed to upload "${fileName}" to OneDrive.`);
  }
  const json = await res.json();
  return mapGraphItem(json);
}
