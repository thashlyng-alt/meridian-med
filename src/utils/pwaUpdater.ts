export async function forceCheckAndApplyAppUpdate(): Promise<"updated" | "up_to_date" | "unsupported"> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return "unsupported";
  }

  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    let foundUpdate = false;

    for (const reg of registrations) {
      await reg.update().catch(() => {});
      if (reg.waiting) {
        foundUpdate = true;
        reg.waiting.postMessage({ type: "SKIP_WAITING" });
      }
      if (reg.installing) {
        foundUpdate = true;
      }
    }

    // Clear stale HTML/asset caches (preserving user data in IndexedDB / localStorage & offline 3D model packs)
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (k) =>
              !k.includes("anatomy-models-cache") &&
              !k.includes("anatomy-draco-cache") &&
              !k.includes("fonts-cache")
          )
          .map((k) => caches.delete(k))
      );
    }

    if (foundUpdate) {
      window.location.reload();
      return "updated";
    }

    // Hard reload bypassing cached index.html if user manually clicked refresh
    window.location.reload();
    return "up_to_date";
  } catch {
    return "up_to_date";
  }
}
