import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";
import { registerSW } from "virtual:pwa-register";

// Register service worker for PWA
// Preview iframes must never be served from an old cached build.
const inPreview = window.self !== window.top || location.hostname.includes("id-preview--");
if (inPreview) {
  navigator.serviceWorker?.getRegistrations().then(regs => regs.forEach(r => r.unregister()));
} else registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    // Check for a newly published version every 30 minutes and when the app regains focus.
    if (!reg) return;
    setInterval(() => reg.update(), 30 * 60 * 1000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update(); });
  },
  onOfflineReady() {
    console.log("App pronto para uso offline.");
  },
});

createRoot(document.getElementById("root")!).render(
  <HelmetProvider>
    <App />
  </HelmetProvider>
);
