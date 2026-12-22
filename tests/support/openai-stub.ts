import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

export interface StubReply {
  status: number;
  body: unknown;
}

/** What OpenAI's Responses API sends when it has an answer. */
export function answer(text: string, status = "completed"): StubReply {
  return {
    status: 200,
    body: {
      id: "resp_stub",
      object: "response",
      created_at: 0,
      status,
      error: null,
      incomplete_details: status === "incomplete" ? { reason: "max_output_tokens" } : null,
      model: "stub-model",
      output: [
        { id: "rs_stub", type: "reasoning", summary: [] },
        {
          id: "msg_stub",
          type: "message",
          role: "assistant",
          status,
          content: [{ type: "output_text", text, annotations: [] }],
        },
      ],
      usage: {
        input_tokens: 101,
        input_tokens_details: { cached_tokens: 7 },
        output_tokens: 202,
        output_tokens_details: { reasoning_tokens: 33 },
        total_tokens: 303,
      },
    },
  };
}

/** Stands in for OpenAI over real HTTP, so the real SDK runs. Point OPENAI_BASE_URL at `url`. */
export async function startOpenAiStub() {
  const requests: { method?: string; path?: string; authorization?: string; body: any }[] = [];
  const stub = {
    url: "",
    requests,
    reply: answer("Stub text."),
    close: () => new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    }),
  };

  const server = createServer(async (req, res) => {
    let text = "";
    for await (const chunk of req) text += chunk;
    requests.push({
      method: req.method,
      path: req.url,
      authorization: req.headers.authorization,
      body: text ? JSON.parse(text) : undefined,
    });
    res.writeHead(stub.reply.status, { "content-type": "application/json" });
    res.end(JSON.stringify(stub.reply.body));
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  stub.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  return stub;
}
