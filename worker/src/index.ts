// The front door. Everything else is the table's own (table.ts).
//
//   POST /tables            make a table: {"code": "ACDE"}
//   GET  /tables/:code      is there one: 200 or 404
//   GET  /tables/:code/ws   its WebSocket
//   GET  /health            "ok"
import { CODE_LENGTH, CODE_LETTERS, readCode } from "@allin/shared/online/protocol";
import { Table } from "./table";

export { Table };

export interface Env {
  TABLES: DurableObjectNamespace<Table>;
  ALLOWED_ORIGINS: string;
  CREATE_LIMIT?: RateLimit;
  JOIN_LIMIT?: RateLimit;
}

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function allowed(origin: string | null, list: string): boolean {
  if (!origin || !URL.canParse(origin)) return false;
  const url = new URL(origin);
  if (url.origin !== origin) return false;
  return LOCAL.has(url.hostname) || list.split(",").some((s) => s.trim() === origin);
}

async function within(limit: RateLimit | undefined, request: Request): Promise<boolean> {
  const key = request.headers.get("CF-Connecting-IP");
  return !limit || !key || (await limit.limit({ key })).success;
}

function newCode(): string {
  // (Bytes past the last whole multiple are thrown back, so no letter is likelier.)
  const fair = 256 - (256 % CODE_LETTERS.length);
  let code = "";
  while (code.length < CODE_LENGTH) for (const b of crypto.getRandomValues(new Uint8Array(8))) if (b < fair && code.length < CODE_LENGTH) code += CODE_LETTERS.charAt(b % CODE_LETTERS.length);
  return code;
}

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/health") return new Response("ok");
    const origin = request.headers.get("Origin");
    if (!allowed(origin, env.ALLOWED_ORIGINS)) return new Response("origin not allowed", { status: 403 });
    const headers = { "Access-Control-Allow-Origin": origin!, Vary: "Origin" };
    const answer = (status: number, body: object) => Response.json(body, { status, headers });

    if (pathname === "/tables") {
      if (request.method !== "POST") return answer(405, { error: "method" });
      if (!(await within(env.CREATE_LIMIT, request))) return answer(429, { error: "tooFast" });
      for (let i = 0; i < 5; i++) {
        const code = newCode();
        if (await env.TABLES.getByName(code).create(code)) return answer(201, { code });
      }
      return answer(503, { error: "server" });
    }

    const [, name, ws] = pathname.match(/^\/tables\/([^/]+)(\/ws)?$/) ?? [];
    if (!name || request.method !== "GET") return answer(404, { error: "gone" });
    if (!(await within(env.JOIN_LIMIT, request))) return answer(429, { error: "tooFast" });
    const code = readCode(name);
    if (!code) return answer(404, { error: "gone" });
    const table = env.TABLES.getByName(code);
    if (!ws) return (await table.exists()) ? answer(200, { code }) : answer(404, { error: "gone" });
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return answer(426, { error: "websocket" });
    return table.fetch(request);
  },
} satisfies ExportedHandler<Env>;
