// 진입점 (ADR-4: esbuild 한 파일 번들, React 포함)
import { createRoot } from "react-dom/client";
import { App } from "./app.jsx";

createRoot(document.getElementById("root")).render(<App />);
