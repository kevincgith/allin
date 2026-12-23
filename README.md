# All In

Play: <https://app.kevinlhc.com/allin/>

A collection of card games for the browser. Big Two (鋤大弟) against bots is ready; more games and online play to come. Installs to a phone and plays offline.

```
npm install
npm run dev      # http://localhost:5173/allin/
npm test
npm run build
```

- `shared/` - cards and game rules. No browser APIs, so an online server can run the same code.
- `src/` - the web app.

How it fits together, and the plan: [ARCHITECTURE.md](ARCHITECTURE.md).

The court card pictures are CC0: see [CREDITS.md](CREDITS.md).
