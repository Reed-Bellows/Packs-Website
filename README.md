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
- `src/data/sets.ts` and `src/sets/`: card sets, and each set's Epic and Legendary animations.
- `src/game/openPack.ts`: how a pack is rolled.
- `src/components/`: the pack, cards, reveal sequence and collection.

In dev, the "Test pull" menu guarantees a rarity so you can preview its animation. Test packs aren't saved, and the menu is left out of the production build.

All teams and players are fictional. Collections are saved in the browser.
