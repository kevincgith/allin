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
}
```

`LocalSession` runs the rules in the page, with bots. `OnlineSession` will talk to a server running the
same rules. A game screen takes a `Session` and cannot tell which it has.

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

## Lobby

`src/games/registry.ts` lists the games: id, names, status and how to load the screen. The lobby draws
that list; each game's code is downloaded only when opened. Addresses are `#/`, `#/<game id>`, `#/cards`,
so the back button, links and (later) invitations such as `#/bigtwo/ABCD` work.

## Offline

`src/sw.js` keeps each build whole on the device and runs the app from that copy, so it opens and plays
with no signal once it has been opened online. A new build is fetched quietly and used from the next opening.

## Plan

1. Done: cards, lobby, Big Two (rules, bots, table), install and offline play.
2. 鬥地主, 十三張, 三公, Blackjack, Texas Hold'em, 牛牛, in that order. Each: rules researched, tests,
   bots, screen. What two games turn out to share moves to `shared/` or `src/table/` then, not before.
   Play chips (no real money) arrive with 三公, the first betting game.
3. Online: a server running the same rules, rooms, reconnecting, timers, bots in empty seats.
