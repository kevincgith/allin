// A friend to test an online table with: joins it and plays, as a phone would.
//   node <bundled> CODE [name] [ms a move] [game]
// Given a game, and made host, it starts that once someone else is there.
import { type GameId, ONLINE } from "@allin/shared/online/games";
import { type TableView, type ToPhone, VERSION } from "@allin/shared/online/protocol";

declare const process: { argv: string[] };
const [code, name = "Bob", wait = "900", game] = process.argv.slice(2);
const server = "ws://localhost:8788";
const WS = WebSocket as unknown as new (url: string, o: { headers: Record<string, string> }) => WebSocket;
const ws = new WS(`${server}/tables/${code}/ws`, { headers: { Origin: "http://localhost:5180" } });
let last = "";
ws.onopen = () => ws.send(JSON.stringify({ t: "hello", v: VERSION, name }));
ws.onclose = () => console.log("closed");
setInterval(() => ws.send("ping"), 20_000);
ws.onmessage = (e) => {
  if (e.data === "pong") return;
  const m = JSON.parse(String(e.data)) as ToPhone;
  if (m.t === "error") console.log("error", m.why);
  if (m.t !== "table") return;
  const t: TableView = m.table;
  if (!t.view) {
    if (game && t.seats[t.you]!.host && t.seats.filter((x) => x.name).length > 1) {
      ws.send(JSON.stringify({ t: "setup", game, settings: {}, level: "normal", timer: 30 }));
      ws.send(JSON.stringify({ t: "start" }));
    }
    return;
  }
  const key = `${t.round}-${t.n}-${t.waiting.length ? "" : t.seats[t.you]!.ready}`;
  if (key === last) return;
  last = key;
  if (!t.waiting.length) {
    console.log(t.game, "hand over, change", t.n);
    setTimeout(() => ws.send(JSON.stringify({ t: "ready" })), 2500);
  } else if (t.waiting.includes(t.you)) {
    const move = ONLINE[t.game as GameId].bots.normal(t.view, Math.random) as Record<string, unknown>;
    setTimeout(() => ws.send(JSON.stringify({ t: "move", n: t.n, move })), Number(wait));
  }
};
