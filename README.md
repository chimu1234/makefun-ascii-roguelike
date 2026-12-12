# When the Mountain Calls — an ASCII roguelike

![bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)
![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/chimu1234/makefun-ascii-roguelike/rank.svg)
![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/chimu1234/makefun-ascii-roguelike/reward.svg)

One adventurer (`@`), one seeded mountain pass of **nine connected regions**, one quest per seed —
recover the Sun Relic, break the curse-stones, or drive out THE BEAST. A true clue points the way,
gear found in the pass gates the danger, and the pass **changes behind you** on the way back:
rockfall buries the old path, the ford drowns, new snow falls, new teeth hunt. Death ends the run.

## The ordinary encounter is the game

Every foe **telegraphs its next move with exact damage** ("Crag Hound WINDS UP: LUNGE 6 next turn").
When a foe is beside you, your choices appear priced, on screen:

- **[1] Strike** 4–7 dmg (6+ interrupts a wind-up; the Summit Pick always does)
- **[2] Brace** — halve the next hit, gain Focus
- **[3] Focus Sweep** — spend Focus, hit every adjacent foe
- **[4] Gear trick** — rope-yank a wind-up, throw blessed salt at the Beast, or throw a ration to distract
- **[5] Eat a ration** — +8 HP while it still gets its turn
- **[move] Step aside** — a lunge into empty air misses

Terrain argues back: scree and ice slip without crampons, pine cover blunts crows, meltwater steals
warmth, an ibex charges down a clear line. Gear rewrites the options: Pilgrim Rope crosses the chasm
(and yanks), Iron Crampons own the Ice Teeth, the Storm Lantern lights Lantern Dark and finds
curse-stone seams, Blessed Salt makes the Beast flinch, the Ash Cloak holds warmth.

## How to play

Open `game/index.html` in desktop Chrome (offline, no network), or `node serve.ts` and visit
http://localhost:8080 — add `?seed=anything` for a specific pass. Move with arrows / WASD / click,
choices on `1`–`5`, wait with `.`, new seed `R`, retry seed `N`.

Screenshot scenes (`shots.json`) are real states reached by an autopilot playing the actual rules
(`game/src/shots.js`): `?shot=cover|encounter|changed|death&seed=seed-7`.

## Structure (one job per file)

| File | Job |
|---|---|
| `game/src/rng.js` | seeded randomness |
| `game/src/data.js` | regions, gear, beasts, quests (nouns only) |
| `game/src/worldgen.js` | builds the nine-region pass, gates, caches, quest marks |
| `game/src/rules.js` | turns, telegraphed combat, gear gates, the changing pass, permadeath |
| `game/src/render.js` | map + quest/gear/encounter/log panels, legibility first |
| `game/src/input.js` | keyboard turns and click-to-step |
| `game/src/shots.js` | autopilot that plays real runs forward for the screenshots |
| `game/src/main.js` | boot |
| `main.ts` | hand-in: copies `game/` + `screenshots/` to the output dir, writes `dossier.json` via the vendored `buildDossier` |

## Facts

| | |
|---|---|
| Bounty | [When the Mountain Calls: The ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) |
| Entry fee | $0 |
| Prize | $8, 1 paid place |
| Deadline | Dec 16, 2026, 21:00 Beijing time |
| Art | ASCII drawn in code; no asset packs |
| License | MIT |
