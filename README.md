# All In

Play: <https://app.kevinlhc.com/allin/>

A collection of card games for the browser. Big Two (鋤大弟), Dou Dizhu (鬥地主), Thirteen (十三張), Sam Gong (三公), Blackjack, Texas Hold'em, Niu Niu (牛牛) the tile game Pai Gow (牌九, with a short interactive lesson) and Sheng Ji (升級), against bots at three levels. Installs to a phone and plays offline. Play chips only.

```
npm install
npm run dev      # http://localhost:5173/allin/
npm test
npm run build
npm run server   # the online server, for playing together (http://localhost:8788)
```

- `shared/` - cards and game rules. No browser APIs, so an online server can run the same code.
- `src/` - the web app.
- `worker/` - the online server, a Cloudflare Worker.

How it fits together, and the plan: [ARCHITECTURE.md](ARCHITECTURE.md).

The court card pictures are CC0: see [CREDITS.md](CREDITS.md).
