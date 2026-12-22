import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { IS_DEMO } from "./demo";

/** Every request goes through here. In the web demo, the browser answers it. */
async function send(url: string, init: RequestInit): Promise<Response> {
  if (IS_DEMO) {
    const { getDemoApi } = await import("@/demo/api");
    return getDemoApi().fetch(url, init);
  }
  return fetch(url, init);
}

/** The server's own message if it sent one, because the user reads this. */
async function errorMessage(res: Response): Promise<string> {
  const text = await res.text();
  try {
    const { message } = JSON.parse(text);
    if (typeof message === "string" && message) return message;
  } catch {
    // Not JSON
  }
  return `${res.status}: ${text || res.statusText}`;
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    throw new Error(await errorMessage(res));
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const res = await send(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    // Get the base URL from the first element
    let url = queryKey[0] as string;
    
    // Check if there's a filters object as the second element
    if (queryKey.length > 1 && typeof queryKey[1] === 'object' && queryKey[1] !== null) {
      const filters = queryKey[1] as Record<string, any>;
      
      // Convert the filters to URL parameters
      const params = new URLSearchParams();
      
      // Add each filter as a query parameter if it has a value
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          params.append(key, String(value));
        }
      });
      
      // Append parameters to URL if any exist
      const paramsString = params.toString();
      if (paramsString) {
        url = `${url}?${paramsString}`;
      }
    }
    
    const res = await send(url, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});

/** Refetches everything that shows this deal: its page, the deal table and the stats. */
export function invalidateDeal(client: QueryClient, dealId?: number) {
  client.invalidateQueries({ queryKey: ["/api/deals"] });
  client.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
  if (dealId) client.invalidateQueries({ queryKey: [`/api/deals/${dealId}`] });
}
