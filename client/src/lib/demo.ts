/**
 * True in the public web demo, which runs in the browser with no server.
 * Only the dev:demo and build:demo scripts set this. The real build drops the code behind it.
 */
export const IS_DEMO = import.meta.env.VITE_DEMO_MODE === "true";

/** The path the app is served under, without the last slash: "/apps/dealcatalyst" in the demo, else "". */
export const ROUTER_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
