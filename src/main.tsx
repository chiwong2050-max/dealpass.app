import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./globals.css";
import "./i18n"; // Initialize i18n
import { applyTextSize, getTextSize } from "./lib/textSize";
import { cleanTrackingParams } from "./lib/trackingParams";

// Apply the visitor's saved text size before the first paint so there is no flash.
applyTextSize(getTextSize());

// Remember any ?ref= / utm_* tracking tag from a sister site, then tidy the
// address bar to the clean URL before React mounts (JOB 1).
cleanTrackingParams();

createRoot(document.getElementById("root")!).render(<App />);