// Where online tables are. While developing, the one run by `npm run server`.
export const SERVER: string = (import.meta.env.VITE_SERVER as string | undefined) ?? (import.meta.env.DEV ? `http://${location.hostname}:8788` : "https://allin-api.kevinlhc.com");

// Turned on once the server is up: until then the lobby doesn't offer it.
const LIVE = true;
export const ONLINE_OPEN = LIVE || import.meta.env.DEV;

// Games the server hasn't been updated with yet: a room doesn't offer them.
export const NOT_YET: readonly string[] = import.meta.env.DEV ? [] : ["shengji"];

export type Asked = { code: string } | { error: "tooFast" | "gone" | "offline" };

async function ask(path: string, method: string): Promise<Asked> {
  try {
    const res = await fetch(SERVER + path, { method });
    if (res.ok) return (await res.json()) as { code: string };
    return { error: res.status === 429 ? "tooFast" : res.status === 404 ? "gone" : "offline" };
  } catch {
    return { error: "offline" };
  }
}
export const makeTable = () => ask("/tables", "POST");
export const findTable = (code: string) => ask(`/tables/${code}`, "GET");
