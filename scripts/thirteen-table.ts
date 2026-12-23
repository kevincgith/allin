// Makes shared/games/thirteen/table.ts: what each row usually holds, once
// everyone arranges their hand as well as the bots do. Starts from any
// arrangement and repeats till it settles. Run:
//   npx vite build --ssr scripts/thirteen-table.ts --outDir dist-table && node dist-table/thirteen-table.js > shared/games/thirteen/table.ts
import { fullDeck, seededRandom, shuffle } from "../shared/cards/deck";
import { pokerValue } from "../shared/cards/poker";
import { arrange } from "../shared/games/thirteen/hands";
import { rowScore } from "../shared/games/thirteen/score";

const random = seededRandom(13);
let table: number[][] | null = null;
for (let pass = 0; pass < 6; pass++) {
  const n = pass === 5 ? 6000 : 1500;
  const seen: number[][] = [[], [], []];
  const score = table ? rowScore(table) : (row: number, v: number) => v * [1, 3, 5][row]!;
  for (let i = 0; i < n; i++) arrange(shuffle(fullDeck(), random).slice(0, 13), score, 1)[0]!.rows.forEach((r, j) => seen[j]!.push(pokerValue(r)));
  table = seen.map((s) => {
    s.sort((a, b) => a - b);
    return Array.from({ length: 200 }, (_, i) => s[Math.floor(((i + 0.5) * n) / 200)]!);
  });
}
console.log(`// Made by scripts/thirteen-table.ts: 200 evenly spaced samples of what the\n// front, middle and back rows hold in well-laid hands (see pokerValue).\nexport const TABLE: readonly (readonly number[])[] = [\n${table!.map((t) => `  [${t.join(", ")}],`).join("\n")}\n];`);
