# Packs-Website
Website to open packs on for insane levels of dopamine.

## Run it
```
npm install
npm run dev      # local site
npm test         # pack odds and data checks
npm run build    # production files in dist/
```

## Where things are
- `src/data/`: teams, players and cards. Players at 98 or 99 overall are Bosses.
- `src/data/packs.ts`: the Basic and High Stakes packs, with each one's price, size and odds. Bosses only come out of High Stakes.
- `src/data/sets.ts` and `src/sets/`: card sets (Series One, Frozen Field and Molten), and each set's Epic, Legendary and Boss animations. Packs mix every set. Molten's stars fill the spots the first two sets left short: tight end, offensive line, linebacker, safety and kicker.
- `src/game/openPack.ts`: how a pack is rolled.
- `src/data/milestones.ts`: collection milestones and their rewards (coins, or free High Stakes packs for big ones). Claimed in the Collection tab.
- `src/game/match.ts` and `src/data/opponents.ts`: matches on the Play tab. Your lineup plays a computer team down by down, using your players' stats; you make a halftime game plan and a couple of key calls. `src/components/PlayView.tsx` holds the tab, `MatchView.tsx` the exhibition game and `LiveMatch.tsx` the game as it plays.
- `src/game/playoffs.ts` and `src/data/playoffs.ts`: playoffs, an 8-team single-elimination bracket for each difficulty, with an entry fee, opponents that get harder each round, and a prize for the title. Leaving during a playoff game counts as a loss. `src/components/PlayoffView.tsx` shows it.
- `src/game/economy.ts`: sell values, daily rewards, the free basic pack everyone gets every 5 minutes, and match rewards with a first-win-of-the-day bonus.
- `src/game/lineup.ts`: the 10 lineup spots (including a kicker and an offensive lineman), team rating and chemistry.
- `src/components/`: the pack, cards, reveal sequence and collection. Clicking a card in the collection, or a face-up card in a pack, opens it full screen in `CardViewer.tsx`; tapping it turns it over to the player's height, weight and stats (heights and weights come from `bodyOf` in `src/data/players.ts`).

In dev, the "Test pull" menu guarantees a big pull so you can preview its animation (test packs are free and aren't saved), and "+1,000 coins", "Empty wallet" and "Free pack now" change your balance and free-pack timer. All of these are left out of the production build.

All teams and players are fictional. Coins are play money: earned in the game, never bought or cashed out. Coins and collections are saved in the browser.
