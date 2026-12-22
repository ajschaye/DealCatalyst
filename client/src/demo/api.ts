import type { Ai } from "@shared/ai";
import type { ApiHandler, ApiResponse, ApiRouter } from "@shared/http";
import { registerRoutes } from "@shared/routes";
import { demoAi } from "./ai";
import { DemoStorage } from "./storage";

export interface DemoApi {
  /** Answers like the browser's own fetch, for addresses under /api. */
  fetch(url: string, init?: RequestInit): Promise<Response>;
  /** Returns the visitor to the sample data. */
  reset(): void;
}

interface Route {
  method: string;
  pattern: RegExp;
  handler: ApiHandler;
}

const jsonResponse = (data: unknown, status: number) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

/** Runs the real API routes in the browser. `store` is undefined when the browser blocks storage. */
export function createDemoApi(store: Storage | undefined, ai: Ai = demoAi): DemoApi {
  const storage = new DemoStorage(store);

  const routes: Route[] = [];
  const add = (method: string) => (path: string, handler: ApiHandler) => {
    const pattern = new RegExp(`^${path.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`);
    routes.push({ method, pattern, handler });
  };
  const router: ApiRouter = { get: add("GET"), post: add("POST"), put: add("PUT"), delete: add("DELETE") };
  registerRoutes(router, { storage, ai });

  return {
    async fetch(url, init) {
      const { pathname, searchParams } = new URL(url, "http://demo.invalid");
      const method = init?.method ?? "GET";
      const route = routes.find((route) => route.method === method && route.pattern.test(pathname));
      if (!route) return jsonResponse({ message: "Not found" }, 404);

      const params = { ...route.pattern.exec(pathname)!.groups };
      const query = Object.fromEntries(
        Array.from(searchParams.keys(), (key) => {
          const values = searchParams.getAll(key);
          return [key, values.length > 1 ? values : values[0]];
        }),
      );
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : {};

      return new Promise<Response>((resolve, reject) => {
        let status = 200;
        const res: ApiResponse = {
          status(code) {
            status = code;
            return res;
          },
          json: (data) => resolve(jsonResponse(data, status)),
          end: () => resolve(new Response(null, { status })),
        };
        Promise.resolve(route.handler({ params, query, body }, res)).catch(reject);
      });
    },
    reset: () => storage.reset(),
  };
}

let demoApi: DemoApi | undefined;

/** The one demo API for this page. */
export function getDemoApi(): DemoApi {
  if (!demoApi) {
    let store: Storage | undefined;
    try {
      store = window.localStorage; // Reading this throws when the browser blocks storage
    } catch {
      store = undefined;
    }
    demoApi = createDemoApi(store);
  }
  return demoApi;
}
