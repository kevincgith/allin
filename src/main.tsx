import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { preloadCourts } from "./cards/courts";
import "./app.css";

preloadCourts();
// iPhones show a button as pressed only on pages that listen for touches, and
// zoom a page on a pinch whatever it says.
document.addEventListener("touchstart", () => {}, { passive: true });
document.addEventListener("gesturestart", (e) => e.preventDefault());
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// The launch screen goes once there's something to see.
requestAnimationFrame(() => requestAnimationFrame(() => {
  const splash = document.getElementById("launch");
  if (!splash) return;
  splash.classList.add("gone");
  setTimeout(() => splash.remove(), 320);
}));

if (import.meta.env.PROD && "serviceWorker" in navigator) void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
