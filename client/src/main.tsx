import { createRoot } from "react-dom/client";
import App from "./App";
import { ROUTER_BASE } from "./lib/demo";
import "./index.css";

// The demo's own Vercel address also serves it at "/", where the router would find no page.
// Correct the address here: a server redirect would loop, because the site strips the base.
const { pathname, search, hash } = window.location;
if (pathname !== ROUTER_BASE && !pathname.startsWith(`${ROUTER_BASE}/`)) {
  window.history.replaceState(null, "", ROUTER_BASE + pathname + search + hash);
}

createRoot(document.getElementById("root")!).render(<App />);
