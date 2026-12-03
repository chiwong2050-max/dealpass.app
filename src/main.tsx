import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./globals.css";
import "./i18n"; // Initialize i18n
import { applyTextSize, getTextSize } from "./lib/textSize";

// Apply the visitor's saved text size before the first paint so there is no flash.
applyTextSize(getTextSize());

createRoot(document.getElementById("root")!).render(<App />);