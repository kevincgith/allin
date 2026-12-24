import { GAME_IDS, type GameId, ONLINE } from "@allin/shared/online/games";
import { CODE_LENGTH, NAME_LENGTH, readCode, readName, type Setup, type TableView, TIMERS } from "@allin/shared/online/protocol";
import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { GAMES } from "../games/registry";
import { HouseRules } from "../games/rules";
import { SCREENS } from "../games/screens";
import { useWords } from "../i18n";
import { kept } from "../settings";
import { load } from "../store";
import { Avatar } from "../ui/Avatar";
import { PLAYERS } from "../ui/players";
import { useCloth } from "../ui/cloth";
import { Page } from "../ui/Page";
import { Choice } from "../ui/ui";
import { OnlineContext } from "./context";
import { Invite } from "./Invite";
import { OnlineTable } from "./OnlineTable";
import { NOT_YET, type Asked, findTable, makeTable } from "./server";

const me = kept("online.me", () => ({ name: "" }));
const isLast = (x: unknown): x is { code: string; at: number } => typeof x === "object" && x !== null && "code" in x && "at" in x;

export default function Online({ code: wanted }: { code?: string }) {
  const { name } = me.use();
  const code = wanted ? readCode(wanted) : null;
  return code && name ? <AtTable key={code} code={code} name={name} /> : <Door code={code} />;
}

// Your name, then a table of your own or a friend's.
function Door({ code: invited }: { code: string | null }) {
  const t = useWords();
  const saved = me.use().name;
  const [name, setName] = useState(saved);
  const [code, setCode] = useState(invited ?? "");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  // (A table's cleared away after half a day with nobody there.)
  const [last] = useState(() => {
    const l = load("online.last", isLast);
    return l && Date.now() - l.at < 12 * 3_600_000 ? l.code : null;
  });
  const go = async (ask: () => Promise<Asked>) => {
    const clean = readName(name);
    if (!clean) return setProblem(t("nameNeeded"));
    setBusy(true);
    setProblem("");
    const found = await ask();
    setBusy(false);
    if ("error" in found) return setProblem(found.error === "gone" ? t("noTable", code.toUpperCase()) : t(found.error === "tooFast" ? "slowDown" : "noSignal"));
    me.set({ name: clean });
    location.hash = `#/t/${found.code}`;
  };
  const read = readCode(code);
  return (
    <Page title={t("withFriends")} back="#/">
      {!invited && (
        <div className="door">
          <span className="faces" aria-hidden="true">{PLAYERS.map((p) => <Avatar key={p.face} face={p.face} />)}</span>
          <ol>{(["door1", "door2", "door3"] as const).map((w, i) => <li key={w}><b>{i + 1}</b>{t(w)}</li>)}</ol>
        </div>
      )}
      <label className="field">
        {t("yourName")}
        <input value={name} maxLength={NAME_LENGTH * 2} autoComplete="nickname" enterKeyHint="done" onChange={(e) => setName(e.target.value)} />
      </label>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {!invited && last && <button disabled={busy} onClick={() => void go(() => findTable(last))}>{t("rejoin", last)}</button>}
      {!invited && <button className="gold" disabled={busy} onClick={() => void go(makeTable)}>{t("openTable")}</button>}
      <form className="join" onSubmit={(e) => { e.preventDefault(); if (read) void go(() => findTable(read)); }}>
        <label className="field">
          {t("joinTable")}
          <input className="code" value={code} placeholder={t("tableCode")} maxLength={CODE_LENGTH} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="go" onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </label>
        <button className={invited ? "gold" : ""} disabled={busy || !read}>{t("join")}</button>
      </form>
    </Page>
  );
}

function AtTable({ code, name }: { code: string; name: string }) {
  const t = useWords();
  const link = useMemo(() => new OnlineTable(code, name), [code, name]);
  const line = useSyncExternalStore(link.subscribe, link.get);
  useEffect(() => link.open(), [link]);
  const { table, session, lost, said, trouble } = line;
  useCloth(table?.game ?? "", !!session);
  const online = useMemo(() => (table && session ? { table, link, session, lost, said } : null), [table, link, session, lost, said]);
  if (trouble)
    return (
      <Page title={code} back="#/online">
        <p className="problem">{t(({ gone: "tableGone", full: "tableFull", version: "oldVersion", elsewhere: "openElsewhere", left: "tableLeft" } as const)[trouble])}</p>
        {trouble === "elsewhere" && <button className="gold" onClick={() => location.reload()}>{t("playHere")}</button>}
      </Page>
    );
  if (!table) return <Page title={code} back="#/online"><p className="waiting">{t(lost ? "reconnecting" : "connecting")}</p></Page>;
  if (online)
    return (
      <OnlineContext value={online}>
        <Suspense fallback={null} key={table.round}>{SCREENS.get(table.game)}</Suspense>
      </OnlineContext>
    );
  if (table.phase === "playing")
    return (
      <Page title={lost ? t("reconnecting") : t(GAMES.find((g) => g.id === table.game)!.name)} back="#/online">
        <Invite code={table.code} />
        <Sitting table={table} />
        <p className="waiting">{t("nextDeal")}</p>
      </Page>
    );
  return <Room table={table} link={link} lost={lost} />;
}

function Sitting({ table: { seats, you, game } }: { table: TableView }) {
  const t = useWords();
  const wide = ONLINE[game].rules.seats;
  return (
    <ol className="sitting">
      {seats.map((s, i) => (
        <li key={i} className={s.name ? (s.here ? "" : "dropped") : "empty"}>
          <Avatar face={PLAYERS[i]!.face} />
          <b>{s.name ?? t("bot")}</b>
          <small>{s.name ? (!s.here ? t("away") : s.host ? t("hostTag") : i === you ? t("you") : "") : t(i < wide ? "botFills" : "sitsOut")}</small>
        </li>
      ))}
    </ol>
  );
}

// Before a game: who's here, and what to play.
function Room({ table, link, lost }: { table: TableView; link: OnlineTable; lost: boolean }) {
  const t = useWords();
  const { seats, you, game, settings, level, timer } = table;
  const host = seats[you]!.host;
  const wide = ONLINE[game].rules.seats;
  const here = seats.filter((s) => s.name).length;
  const title = (id: GameId) => t(GAMES.find((g) => g.id === id)!.name);
  const set = (change: Partial<Setup>) => link.send({ t: "setup", ...change });
  return (
    <Page
      title={lost ? t("reconnecting") : t("withFriends")}
      back="#/online"
      foot={
        host ? (
          <button className="gold" disabled={here > wide || lost} onClick={() => link.send({ t: "start" })}>{here > wide ? t("tooManyFor", title(game), wide) : t("startGame")}</button>
        ) : (
          <p className="waiting">{t("hostChooses", seats.find((s) => s.host)?.name ?? "")}</p>
        )
      }
    >
      <Invite code={table.code} />
      <Sitting table={table} />
      <fieldset disabled={!host || lost}>
        <div className="choice">
          <div className="choice-label">{t("chooseGame")}</div>
          <div className="segments grid">
            {GAME_IDS.filter((id) => !NOT_YET.includes(id)).map((id) => <button key={id} className={id === game ? "on" : ""} onClick={() => set({ game: id })}>{title(id)}</button>)}
          </div>
        </div>
        <Choice label={t("turnTimer")} value={String(timer)} options={TIMERS.map((n) => [String(n), n ? t("seconds", n * (ONLINE[game].slow ?? 1)) : t("noLimit")] as const)} onChange={(n) => set({ timer: Number(n) })} />
        <Choice label={t("botLevel")} value={level} options={(["easy", "normal", "strong"] as const).map((l) => [l, t(l)] as const)} onChange={(l) => set({ level: l })} />
        <h3>{t("houseRules")}</h3>
        <HouseRules game={game} value={settings} onChange={(s) => set({ settings: s })} />
      </fieldset>
      <button className="plain" disabled={lost} onClick={() => { link.leave(); location.hash = "#/online"; }}>{t("leaveTable")}</button>
    </Page>
  );
}
