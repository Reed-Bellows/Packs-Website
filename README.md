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
- `src/data/`: teams, players and cards. Rarity odds are in `cards.ts`.
- `src/data/sets.ts` and `src/sets/`: card sets, and each set's Epic and Legendary animations. Packs mix every set.
- `src/game/openPack.ts`: how a pack is rolled.
- `src/game/economy.ts`: pack price, sell values and daily rewards.
- `src/game/lineup.ts`: lineup spots, team rating and chemistry.
- `src/components/`: the pack, cards, reveal sequence and collection.

In dev, the "Test pull" menu guarantees a big pull so you can preview its animation (test packs are free and aren't saved), and "+1,000 coins" tops up your balance. Both are left out of the production build.

All teams and players are fictional. Coins are play money: earned in the game, never bought or cashed out. Coins and collections are saved in the browser.
