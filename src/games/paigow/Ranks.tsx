import { type Pair } from "@allin/shared/games/paigow/hands";
import { idOf, kindOf, KINDS, type Tile, tiles } from "@allin/shared/games/paigow/tiles";
import { TileFace } from "../../cards/Tile";
import { TILE_NAMES } from "../../cards/tileShape";
import { useWords } from "../../i18n";
import { nameOf } from "./names";

const two = (s: string) => tiles(s) as unknown as Pair;
const PAIRS = ["six three", ...KINDS.filter((k) => k.pips.length === 2).map((k) => `${k.id} ${k.id}`)].map(two);
const NAMED = ["heaven nine", "earth nine", "heaven eight", "earth eight"].map(two);

const Mini = ({ of, name }: { of: readonly Tile[]; name: string }) => (
  <div className="rank"><span>{of.map((c) => <i key={c}><TileFace card={c} w={0} /></i>)}</span><b>{name}</b></div>
);

// Every single tile, highest first: what settles equal points.
export function Order({ mark = [] }: { mark?: readonly string[] }) {
  const t = useWords();
  return (
    <div className="tile-order">
      {KINDS.map((k) => (
        <div key={k.id} className={mark.includes(k.id) ? "on" : ""}><TileFace card={tiles(k.id)[0]!} w={0} /><small>{t(TILE_NAMES[k.id])}</small></div>
      ))}
    </div>
  );
}

// What beats what, top to bottom.
export function Ranks() {
  const t = useWords();
  return (
    <div className="ranks">
      <h3>{t("rankPairs")}</h3>
      <div className="rank-grid">{PAIRS.map((p) => <Mini key={p.join()} of={p} name={kindOf(p[0]) === kindOf(p[1]) ? t(TILE_NAMES[idOf(p[0])]) : t("supreme")} />)}</div>
      <h3>{t("rankNamed")}</h3>
      <div className="rank-grid">{NAMED.map((p) => <Mini key={p.join()} of={p} name={nameOf(p, t)} />)}</div>
      <h3>{t("rankPoints")}</h3>
      <div className="rank-grid">{["heaven seven", "man nine", "axe plum"].map(two).map((p) => <Mini key={p.join()} of={p} name={nameOf(p, t)} />)}</div>
      <h3>{t("rankTiles")}</h3>
      <Order />
    </div>
  );
}
