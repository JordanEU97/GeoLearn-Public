// Sidebar entry point - mounts Sidebar component into sidebar.html

import { createRoot } from "react-dom/client";
import { Sidebar } from "./Sidebar";

const root = document.getElementById("root")!;
createRoot(root).render(<Sidebar />);
