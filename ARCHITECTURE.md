# How All In is built

Aim: adding a game means adding one folder of rules and one folder of screen, and playing it online
needs no second version of either.

## The layers

| Layer | Where | Knows about | Never knows about |
|---|---|---|---|
| Cards | `shared/cards/` | deck, shuffle, deal | which card beats which |
| Rules | `shared/games/<id>/` | one game's state, moves, scoring, bots | screens, clocks, networks |
| Session | `src/session/` | whose turn, bot pauses, saving | how anything looks |
| Table | `src/table/` | card positions, movement, sound | any game's rules |
| Game screen | `src/games/<id>/` | one game's layout and buttons | where the game is running |
| Lobby | `src/lobby/` | the list in `src/games/registry.ts` | the inside of any game |

Each layer uses only those above it, except that a game screen puts a session and a table together.

## Rules: one shape for every game

```ts
interface Rules<Settings, State, Move, Event, View> {   // shared/games/rules.ts
  start(settings, random): { state, events };
  next(state, random): { state, events };       // the next hand, scores carried on
  toAct(state): number | null;                  // the seat to act; null when the hand is over
  play(state, seat, move):                      // checks the move: the only way state changes
    { ok: true, state, events } | { ok: false, why };
  viewFor(state, seat | null): View;            // what that seat may see (null: watching)
}
type Bot<View, Move> = (view, random) => Move;
```

- Events hold only what everyone may see; anything private comes in the view.
- State, moves and events are plain JSON: they can be saved, sent and replayed.
- No seat is special. "You" is whichever seat the screen was given.
- A bot gets a view, not the state, so it cannot see hidden cards.
- Randomness is passed in, so a seed replays a whole game in a test.

## Sessions: local now, online later, same screen

```ts
interface Session<View, Move, Event> {
  view(): View;
  subscribe(listener: (events: Event[], view: View) => void): () => void;
  play(move: Move): void;
  nextHand(): void;
  hurry?(): void;                               // against bots only
}
```

`LocalSession` runs the rules in the page; its bots think in a worker (`src/session/bots.worker.ts`).
`src/online/OnlineTable.ts` talks to a server running the same rules. `useGame` gives a screen whichever
applies, and `useSeats` says which seat is yours and who the others are.

Where several choose at once (十三張, 三公, 牛牛), `toAct` names the last seat still to choose, so bots go
first and you may go whenever you like.

## Play chips

Chip games keep `state.chips`: what each seat has that isn't on the table. Against bots, yours is the
wallet in `src/settings.ts`, the same at every chip game. Online, everyone starts with 10,000 at the table
and the wallet isn't touched. Chips are never money.

Yours are never refilled for you against bots. A game's `least` is the fewest a hand needs; with less,
`table/purse.ts` asks and `ui/TopUp.tsx` offers more. The lobby's purse opens the same panel at any time.
Bots, and players at an online table, still start again with 10,000.

## Online

| Part | Where |
|---|---|
| Which games, reading moves and rules from outside | `shared/online/games.ts` |
| Messages | `shared/online/protocol.ts` |
| Seats, host, timers, bots standing in, time passing | `shared/online/table.ts` |
| Sockets, storage, alarms | `worker/src/table.ts` (a Cloudflare Durable Object per table) |
| Making and finding tables, allowed pages, rate limits | `worker/src/index.ts` |
| The phone's side: lobby, connection, clock, quick words | `src/online/` |

- `shared/online/table.ts` has no network and no clock: `now` is passed in, `due` says when `tick` next has
  something to do. The whole of it is tested without a server.
- Each phone is sent only `viewFor` its own seat. A test marks every hidden card and checks none arrives.
- Every move from outside is rebuilt by `readMove` before the rules see it.
- Empty seats are bots. Someone who drops off has 20 s, then a bot plays till they return. Two turns run
  out in a row, and a bot plays till they say they're back.
- A table with nobody connected stands still, and is cleared away after 12 hours.
- Change the shape of a message and `VERSION` in `protocol.ts` goes up: older pages are told to reload.
- Whoever sits down mid-hand sees no private cards until the next deal; a bot finishes the hand. Each person
  has one screen: opening the table on another closes the first (close codes in `protocol.ts`).
- A view must leave out what follows from hidden cards too, not only the cards (Big Two's `owes`).
- The lobby offers online play once `LIVE` in `src/online/server.ts` is true (always, in development).

Try it: `npm run server` beside `npm run dev`. Deploy: `npm run deploy --workspace worker`.

## Animation: events in, movement out

1. **Layout** is a pure function: view + table size -> where every card sits, its angle, order and which
   side is up. No animation code in it, so it can be tested without a browser.
2. **One card layer** holds every card on the table. Cards are never moved between hand, trick and pile
   in the page's structure; they only get a new position. That is what lets any card fly anywhere.
3. **The director** queues events ("dealt", "played", "passed", "won") and turns each into timed moves.
   A game only says which movement and sound goes with which event.

- Only `transform` and `opacity` are animated, to stay smooth on phones.
- The game never waits for an animation: the state is already final, so a tap can hurry it.
- After a reload, a reconnect or time in the background, cards jump to their places; nothing replays.
- Hidden cards have place ids, not card numbers: a screen is never given a card you may not see.
- Speed is one setting (slow, normal, fast, off); it starts off when the phone asks for reduced motion.

## The table
- Every game is played on one table (`table/Felt.tsx`): a wooden rail round the felt, players sitting on the
  rail, your status line on its near side. `table/shape.ts` works out its size and curve, and each game's
  `layoutTable` returns it as `shape` along with where its own furniture goes.
- On it: printed marks, the pack or a shoe, chips as real stacks (`Stack` in `ui/Chips.tsx`), and in Big Two and
  鬥地主 a compass (`table/Compass.tsx`) with a light toward whoever's turn it is.
- The clock (`table/clock.ts`) shows the real time left online. Against the bots it is only a 30-second
  reminder: nothing is ever played for you.
- Sizes of text, corners and times come from the short list of variables at the top of `app.css`.

## Who played what

In Big Two and 鬥地主 every play lies in front of whoever made it (`table/pile.ts`): the one to beat is large,
ringed in gold and named; beaten ones are small and in shade; a player who has passed shows "Pass" instead.

## Arranging by hand

`CardLayer` takes `arrange` where cards are moved about (十三張): a card follows
the finger with any others picked along with it, and it says whose place it's
over. The screen lays the table out as it would be, so the rest make room and
the rows are named before anything is let go. `src/games/thirteen/rows.ts` works
out which cards leave a row when others are sent to it.

## The banker games

三公 and 牛牛 go as at a real table: the bank passes round, stakes are placed,
then the cards come. Bidding for the bank with cards seen (搶莊) is a house rule;
only there do bot levels differ, since otherwise nobody knows anything.

## 牌九

- `shared/games/paigow`: `tiles.ts` is the set of 32, `hands.ts` what two tiles are worth, `bots.ts` the exact
  chances of each of the three ways to split. It's staked first, and the bank passes round; equal hands go to it.
- 二四 as a single tile ranks between 雜七 and 雜五, as in Hong Kong. Some casinos put it last.
- `CardLayer` moves any kind of piece: `src/cards/sets.ts` says how one looks (`PLAYING` cards or `TILE_SET`).
- `src/games/paigow/Lesson.tsx` is the lesson: shown before the first game, and again from the menu. Its
  odds are worked out by the bots' own code, and a test checks its puzzle still has the answer it teaches.
- Online, `NOT_YET` in `src/online/server.ts` holds back games the running server doesn't know.

## 升級

- Two packs, so a card is 0 to 107 and what's printed on it is that over 54 (`hands.ts`, `print`). `TWO_PACKS`
  in `src/cards/sets.ts` draws them.
- `hands.ts` knows trumps, runs of pairs (拖拉機), what must be followed and who wins; `game.ts` has the calling,
  the kitty, throws and levels. Its head says which rule was taken where sources differ.
- Cards come five at a time, and only someone who could call something new is asked, so calling is a race as at a
  real table without being a race of fingers.
- `bots.ts`: one way of playing for all, `choose` by score. `normal` remembers every card; `strong` also plays its
  best ideas out over deals that fit what's known. Its time goes up with hand size, so deals go down with it.
- A finished trick stays in view a moment, then goes to its winner: that is the screen's doing (`swept`), not the rules'.

## Panels and mishaps

The lobby's Settings, record and Home Screen note are in `src/lobby/Panels.tsx`.
Every screen is inside `Mishap`, so one that fails offers the way back to the
lobby instead of a blank page. A panel that takes another's place needs a `key`
of its own, or it inherits how the last one closed.

## Moments, sounds and scores
- `table/Moment.tsx` calls out big things: a call, a bomb, a sweep, an all-in, a blackjack, a win. A game passes
  `flash` with a key; each key is shown once, a tap ends it, and losing has none.
- `ui/Count.tsx` runs numbers up and down; `Bet` and `Flights` in `ui/Chips.tsx` move the chips.
- `table/sound.ts` makes every sound from the same few parts (card, chip, mallet) at one level.
- `stats.ts` counts finished hands and the win streak on this device; `useRecord` counts each hand once.
- `visited` in `settings.ts` ends the first visit (`lobby/Welcome.tsx`). The launch pictures in `public/launch`
  are what an iPhone shows while an installed app starts, one for each screen size.

## Look and help at the table

- The players' faces are drawn for this game, in `src/ui/Avatar.tsx`; who sits where is in `src/ui/players.ts`. They show how a hand went: `GameTable`'s `won` is what each seat won or lost. They blink, look about on their turn, and gasp at a bomb or an all-in by someone else (a moment's `by`). Nothing they do hints at their cards.
- Your own character is one of `LOOKS` (`src/settings.ts`), drawn in `Avatar.tsx`. Online, seats keep their own faces: nobody else could see your choice.
- Lunar New Year: `src/ui/season.ts` has the dates to 2036, written out because browsers' own lunar calendar is a day off in some years. The lobby hangs lanterns in season, or when the New Year table is chosen.
- Table styles (walnut, rosewood, jade, midnight, newyear) are sets of CSS variables under `data-table` in `src/app.css`: rail, trim, cloth pattern, card backs. Rails stay dark, as white words sit on them. A new one goes there, in `TABLES` and in the words.
- Pictures that come with a big play (bomb, rocket, plane, tractor) are in `src/table/Effects.tsx`; a moment names one as `art`.
- On an iPhone: the Home Screen app needs `height: 100vh` or iOS leaves a bare strip at the bottom; Safari tints its bars from the launch screen, so `index.html` puts that in the table's colour; under 320pt high, a table asks for the phone to be turned upright. Tips stay within two lines.
- Each game has its own cloth colour, in `src/ui/cloth.ts`: its lobby tile, its table and its buttons all use it. Yellow marks the main button. Pages and panels follow the phone's light or dark setting; tables don't.
- The button row holds decisions only, and is put away (`away`) when there are none to make; where you hold a hand and turns come round quickly (`stay`), it stays in its place, plainly off. The way out (pass, fold, stand) is red on the left, going along (call, hit) green, the big move gold on the right under the thumb. A tool (sort, clear, a hint where it isn't a decision) is one round button at the end of the status line (`tool`).
- Tips (`src/ui/tips.ts`) show in the status line at a moment they help, each once. A game passes a list of `[word, now]`; the player can turn them off.
- Quick picks (`src/ui/Quick.tsx`) sit over the status line: kinds of hand, or ready-made layouts. `src/table/room.ts` says what fits there and how far the pile moves up for it; on a small phone they take the place of the status words.
- Big Two's kinds of hand (`src/ui/Kinds.tsx`) are always shown, in the same places, grey when they can't be played.
- Hold'em's hint is in `shared/games/holdem/advice.ts`. Like the bots, it sees only what the player sees.
- Ready-made house rules are in `src/games/rules.tsx`, for games with several rules.

## Lobby

The last game played is the hero; the rest are little tables (`.little-table`) in two parts, by `chips` in the registry.
A table's wood, brass and name plates are `--wood`, `--brass` and `--plate` at the head of `app.css`.

`src/games/registry.ts` lists the games: id, names, status and how to load the screen. The lobby draws
that list; each game's code is downloaded only when opened. Addresses are `#/`, `#/<game id>`,
so the back button, links and (later) invitations such as `#/bigtwo/ABCD` work.

## Offline

`src/sw.js` keeps each build whole on the device and runs the app from that copy, so it opens and plays
with no signal once it has been opened online. A new build is fetched quietly and used from the next opening.

## Checking

`scripts/check.sh` runs types, lint, a build and every test side by side, and prints only what failed.

## Adding a game

Rules, bots and tests in `shared/games/<id>/`; its bots in `src/session/bots.worker.ts`; its words in
`src/i18n/index.ts`; a screen and layout in `src/games/<id>/`, with the layout in `src/games/layout.test.ts`;
a line in `src/games/registry.ts`. To play it online too: an entry in `shared/online/games.ts` and its house
rules in `src/games/rules.tsx`. Blackjack isn't online: its table shows one player.
