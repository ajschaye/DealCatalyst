// The small part of Express that the route handlers use. Express's app satisfies these
// types, and so does the browser router in client/src/demo/api.ts.
export interface ApiRequest {
  params: Record<string, string>;
  query: Record<string, unknown>;
  body: any;
}

export interface ApiResponse {
  status(code: number): ApiResponse;
  json(body: unknown): unknown;
  end(): unknown;
}

export type ApiHandler = (req: ApiRequest, res: ApiResponse) => unknown;

export interface ApiRouter {
  get(path: string, handler: ApiHandler): unknown;
  post(path: string, handler: ApiHandler): unknown;
  put(path: string, handler: ApiHandler): unknown;
  delete(path: string, handler: ApiHandler): unknown;
}

/** An error whose message is safe to show to the user. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
