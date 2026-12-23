# Released saves from 9d2d39a

These are synthetic games written by the engine at
[9d2d39a](https://github.com/vrrdnt/paperclips/tree/9d2d39af4ec6591fcd6aa3685030273496a576c0).
No player data is included. The single line in each file is the original
`upc_v2` value. Preserve its spelling, numbers and key order.

| File | Starting game in `dev-saves` | Seed | Ticks before saving |
| --- | --- | ---: | ---: |
| market.json | 03-phase1-late.json | 1234 | 1201 |
| swarm.json | 05-phase2-swarm.json | 2083 | 1126 |
| fleet.json | 06-phase3-space.json | 123 | 162 |

1. Start the released build with the indicated game in local storage,
   `Date.now()` and `upc_v2_saved_at` fixed at `1797992805000`, `Math.random`
   returning 0.5 and the interval timers stopped. Press Save game.
2. Read the resulting record with the released `parseSave`. Set
   `randomState` to the seed and apply the scenario below.
3. Call `runTourney(state, state.selectedStrategy)`, then `tick` the indicated
   number of times. Write `serializeSave(state, 1797992805000)`.
4. For the continuation expectation, read that record with the same released
   parser, run `updateProjects` once, then call `tick` 6,401 more times.
   Hash the UTF-8 bytes of `serializeSave(state, 1797992869010)` with SHA-256.

The market scenario equips and collects Huygens' Dutch Book and Martingale's
Demon, in that order. It marks Martingale's Demon as used in
`usedRunArtifactTriggers`. The five purchases are made by the game.

The swarm scenario uses `sliderPos = 112`, `prestigeU = 4` and `prestigeS = 5`.
It records the first six entries of the released `ARTIFACTS` list in
`collectedArtifacts` and their world/simulation pairs in `completedMapCells`.
It equips the first four artifacts.

The fleet scenario uses `probeCount = 1e12`, `drifterCount = 1e10`,
`probeHaz = 10` and `battleFlag = 1`. It saves during the first battle.
