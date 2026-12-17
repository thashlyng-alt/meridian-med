import { getSyncAuth } from "./cloudSync";

// Adds the signed-in Google account's token to every call to the app's AI endpoints,
// so the server can check who is asking. Does nothing if nobody is signed in.
const originalFetch = globalThis.fetch.bind(globalThis);

function isSameOriginAiCall(input: RequestInfo | URL): boolean {
  try {
    const raw =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const parsed = new URL(raw, window.location.origin);
    return (
      parsed.origin === window.location.origin &&
      parsed.pathname.startsWith("/api/ai/")
    );
  } catch {
    return false;
  }
}

const wrappedFetch: typeof globalThis.fetch = async (
  input: RequestInfo | URL,
  init?: RequestInit
) => {
  if (isSameOriginAiCall(input)) {
    try {
      const auth = getSyncAuth();
      if (auth) {
        const token = await Promise.race<string | null>([
          (async () => {
            await auth.authStateReady();
            const user = auth.currentUser;
            return user ? await user.getIdToken() : null;
          })(),
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2500)),
        ]);
        if (token) {
          const headers = new Headers(
            init?.headers ?? (input instanceof Request ? input.headers : undefined)
          );
          headers.set("Authorization", `Bearer ${token}`);
          return originalFetch(input, { ...init, headers });
        }
      }
    } catch {
      /* fall through to a normal request */
    }
  }
  return originalFetch(input, init);
};

try {
  Object.defineProperty(window, "fetch", {
    value: wrappedFetch,
    writable: true,
    configurable: true,
  });
} catch {
  try {
    Object.defineProperty(globalThis, "fetch", {
      value: wrappedFetch,
      writable: true,
      configurable: true,
    });
  } catch {
    /* Sandbox locks fetch; leave originalFetch intact */
  }
}
