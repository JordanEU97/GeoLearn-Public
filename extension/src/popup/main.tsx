// Popup entry point - mounts PopupApp into popup.html

import { createRoot } from "react-dom/client";
import { PopupApp } from "./PopupApp";

const root = document.getElementById("root")!;
createRoot(root).render(<PopupApp />);
