import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "./utils/authFetch";
import App from "./App.tsx";
import { ThemeProvider } from "./ThemeContext";
import "./index.css";

if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (refreshing) return;
    const guardKey = "meridian_sw_reloaded_at";
    const last = Number(sessionStorage.getItem(guardKey) || "0");
    if (Date.now() - last < 15_000) return;
    refreshing = true;
    sessionStorage.setItem(guardKey, String(Date.now()));
    window.location.reload();
  });

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      void updateSW(true);
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const checkUpdate = () => {
        if (navigator.onLine) {
          void registration.update().catch(() => {});
        }
      };
      // Check immediately and whenever user returns to the phone/tablet app
      window.setTimeout(checkUpdate, 2000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") checkUpdate();
      });
      window.addEventListener("online", checkUpdate);
      window.setInterval(checkUpdate, 15 * 60 * 1000);
    },
  });
}

createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <App />
  </ThemeProvider>
);
