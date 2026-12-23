// Takes just the pictures out of Adrian Kennard's CC0 court cards (see
// CREDITS.md): the figure without the card, corners or big suit marks, in
// this app's colours. Run once, by hand:
//   node scripts/extract-courts.mjs <folder with S-K.svg, H-Q.svg ...>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const from = process.argv[2];
const COLOURS = { red: "#c9202e", "#44F": "#27468f", "#FC4": "#f2b83b", black: "#17181c" };
for (const s of "DCHS") {
  for (const r of "JQK") {
    const id = s + r;
    const src = readFileSync(join(from, `${s}-${r}.svg`), "utf8");
    const symbols = [...src.matchAll(/<symbol .*?<\/symbol>/gs)].map((m) => m[0]).filter((x) => !x.startsWith(`<symbol id="V${id}"`));
    const layers = [...src.matchAll(/<use [^>]*width="164\.8"[^>]*>/g)].map((m) => m[0].replace(/\/?>$/, "/>"));
    if (symbols.length < 2 || layers.length < 2) throw new Error(`${id}: not the layout expected`);
    let art = symbols.join("") + layers.join("");
    for (const [a, b] of Object.entries(COLOURS)) art = art.replaceAll(`"${a}"`, `"${b}"`);
    art = art.replaceAll("xlink:href", "href");
    writeFileSync(
      join("src/cards/courts", `${id}.svg`),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-82.4 -130.4 164.8 260.8" width="330" height="522">${art}</svg>\n`,
    );
  }
}
