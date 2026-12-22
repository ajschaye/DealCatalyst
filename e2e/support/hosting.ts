import { getTransformedRoutes } from "@vercel/routing-utils";
import { readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { DEMO_PORT, SITE_PORT } from "./ports";

// Stands in for the demo's two public addresses. `vite preview` would hide a routing mistake.
//   DEMO_PORT: the Vercel project, serving dist/demo by the rules in vercel.json
//   SITE_PORT: the personal website, which passes /apps/dealcatalyst on to that project

const BASE = "/apps/dealcatalyst";
const root = path.resolve(import.meta.dirname, "../..");
const vercelConfig = JSON.parse(readFileSync(path.join(root, "vercel.json"), "utf8"));
const publicDir = path.join(root, vercelConfig.outputDirectory);

const { routes, error } = getTransformedRoutes({ rewrites: vercelConfig.rewrites });
if (error) throw new Error(`vercel.json is not valid: ${error.message}`);
const rewrites = (routes ?? []).flatMap((route) =>
  "src" in route && route.src && route.dest ? [{ src: new RegExp(route.src), dest: route.dest }] : [],
);

const contentTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
};

function findFile(pathname: string): string | undefined {
  const file = path.join(publicDir, pathname === "/" ? "index.html" : pathname);
  const isServed = file.startsWith(publicDir + path.sep) && statSync(file, { throwIfNoEntry: false })?.isFile();
  return isServed ? file : undefined;
}

/** Vercel serves a matching file first, then applies the first rewrite that matches. */
function resolveFile(pathname: string): string | undefined {
  const file = findFile(pathname);
  if (file) return file;
  for (const { src, dest } of rewrites) {
    const match = src.exec(pathname);
    if (match) {
      const target = dest.split("?")[0].replace(/\$(\d+)/g, (_, group) => match[Number(group)] ?? "");
      return findFile(target);
    }
  }
  return undefined;
}

createServer((req, res) => {
  const { pathname } = new URL(req.url ?? "/", "http://demo.invalid");
  const file = resolveFile(decodeURIComponent(pathname));
  if (!file) {
    res.writeHead(404).end("Not found");
    return;
  }
  res.writeHead(200, { "content-type": contentTypes[path.extname(file)] ?? "application/octet-stream" });
  res.end(readFileSync(file));
}).listen(DEMO_PORT, "127.0.0.1");

createServer(async (req, res) => {
  const { pathname, search } = new URL(req.url ?? "/", "http://site.invalid");
  if (pathname !== "/" && pathname.endsWith("/")) {
    // Next.js removes a trailing slash before it looks at rewrites
    res.writeHead(308, { location: pathname.replace(/\/+$/, "") + search }).end();
    return;
  }
  if (pathname !== BASE && !pathname.startsWith(`${BASE}/`)) {
    res.writeHead(404).end("Not found");
    return;
  }
  const upstream = await fetch(
    `http://127.0.0.1:${DEMO_PORT}${pathname.slice(BASE.length) || "/"}${search}`,
  );
  res.writeHead(upstream.status, { "content-type": upstream.headers.get("content-type") ?? "text/plain" });
  res.end(Buffer.from(await upstream.arrayBuffer()));
}).listen(SITE_PORT, "127.0.0.1");
