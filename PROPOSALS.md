# Proposals for Hex Terra

Ideas to improve balance, variety and consistency. Evidence and numbers: [RESEARCH.md](RESEARCH.md). N1, T1, B1, B2, B3 and V2 are implemented so far.
All numbers are starting values to test, not final.

Effort: **S** = constants or text, **M** = one new rule, **L** = new system plus AI and UI.

Contents: [Do first](#do-first) · [Battle](#battle) · [Tribes](#tribes) · [Economy and snowball](#economy-and-snowball) ·
[Ways to win](#ways-to-win) · [World and weather](#world-and-weather) · [Names and texts](#names-and-texts) ·
[Remove or simplify](#remove-or-simplify) · [Not recommended](#not-recommended) · [How to test](#how-to-test)

## Do first

| # | Proposal | Effort | Main gain |
|---|---|---|---|
| 1 | **N1** Fix wrong prices and texts (done) | S | Players can trust the game |
| 2 | **T1** Keep a tribe and seat benchmark (done) | S | Every later change can be measured |
| 3 | **B2** Make walls matter (done) | S | Defense becomes a real choice |
| 4 | **B3** Shields stop cavalry (done) | M | The knight gets a counter |
| 5 | **V2** Rebalance 30 Turns score (done) | S | Temples and strong units count |
| 6 | **B1** Terrain defense (done) | M | Position decides fights |
| 7 | **T2** Tribe fixes (done) | S-M | Closes the gap between Villagers and Cats/Forest |

Change one at a time. B1, B2 and B3 all strengthen defense; together they could stall games.

## Battle

### B1. Terrain defense (M, done)
- **Result:** as proposed; terrain counts toward the ×2.5 cap. Same game length in 120 duels, 32 of 40 four-player games finished
  (31 before). About a quarter of attacks hit a unit on forest or mountain, with or without the rule: the AI hardly plays for terrain.
- **What:** a unit defending in a forest gets +2 (×1.2); on a mountain +4 (×1.4), with *Climbing*. Riders and knights get none.
- **Similar:** [Polytopia](https://frothfrenzy.github.io/polytopiacalculator) ×1.5 on forest and mountain with the right tech; [Wesnoth](https://wiki.wesnoth.org/WesnothPhilosophy) hit chance by terrain.
- **Why:** before the change terrain only cost movement, so the best cell was simply the nearest. This adds choices with no new units or buttons,
  and gives cavalry a natural weak spot. Polytopia tied its mountain bonus to Climbing [to strengthen that branch](https://devtrackers.gg/polytopia/p/33c86c0c-ui-improvements-balance-pass-2).
- **Risk:** slower games. At ×1.2 few fights need an extra hit, so start there.

### B2. Make walls matter (S, done)
- **Result:** wall +11; village, wall and tower together are capped at +15 (×2.5). The AI now builds walls too. Free walls in every
  village left 46 of 60 Capture games finished by turn 100 (50 without walls), so games do not stall.
- **What:** raise the wall bonus from +3 to about +11, so a walled village is ×2.5 instead of ×1.7. Keep the plain village at ×1.4.
- **Similar:** [Polytopia](https://frothfrenzy.github.io/polytopiacalculator): city ×1.5, wall ×4.
- **Why:** before the change, a wall cost more than a swordsman and saved 2 damage per hit. At ×2.5 a swordsman needs 3 hits instead of 2
  against another. Villages without walls still fall easily, which was the aim of 0.1.2, and catapults get a clear job.
- **Risk:** wall + tower would reach ×3.5. Solved by the cap.

### B3. Shields stop cavalry (M, done)
- **Result:** +10 defense against riders and knights, added to walls instead of multiplied (walled shield ×3.5, not ×5). It works for
  a shield that holds its ground; a shield that attacks a knight itself still loses. AI games: same length, no stalls.
- **What:** a shield's defense counts ×2 when a rider or knight attacks it.
- **Similar:** [Civ V spearmen](https://raw.githubusercontent.com/yairm210/Unciv/master/android/assets/jsons/Civ%20V%20-%20Gods%20%26%20Kings/Units.json): +50% against mounted units.
- **Why:** before the change nothing beat the knight reliably. By the live formula, a knight attacking a shield won in 3 turns with 32 HP left.
  With ×2 it dies on the 3rd attack (×1.5 is not enough). Swordsmen still beat shields, giving a cycle:
  **shield > knight > catapult > swordsman > shield**.
- **Risk:** the AI must learn not to charge shields. Solved: alone it attacks one only to kill it, in a group when the group kills it.

### B4. Give weak special units a clear moment (S-M)
- **What:** trap costs 3 money without ore; berserker rage starts at 60% HP instead of 50%; stormcaller's lightning lets the
  player choose the cell for a lower 25-35 damage.
- **Similar:** [Wargroove crits](https://wargroovewiki.com/Damage_Matrix): each unit has its own condition for a strong hit.
- **Why:** a berserker army wins 6% of equal-budget fights and a trapper 17% (traps not simulated). Lightning is the reverse problem:
  40-60 damage on a random cell feels unfair to the victim and unreliable to the caster.

### B5. Gang-up bonus (M)
- **What:** +2 attack for each other own unit next to the target, up to +4. Melee only.
- **Similar:** [UniWar](https://www.uniwar.com/howtoplay.page) gang-up, [Civ V flanking](https://carlsguides.com/strategy/civilization5/war/combatbonuses.php) +10% per unit.
- **Why:** rewards moving as a group and helps cheap melee against archers, which now match warriors in mass fights.
- **Risk:** it also helps warrior masses, already the best use of money. Try only after B1-B3.

### B6. Limit stone road raids (S)
- **What:** riders and knights get at most the regular road discount (half) on stone roads. Or roads give no discount within 1 hex of an enemy village.
- **Similar:** Polytopia raised road costs and [would not revert it](https://devtrackers.gg/polytopia/p/1db16015-highs-and-lows-of-the-new-update) because roads were "too strong".
- **Why:** on stone road over land a rider moves 13 hexes and a knight 10, against 4 and 3 on open ground. A rider can also move again after
  attacking. Measure in human games first: the AI does not build stone roads.

## Tribes

### T1. Tribe and seat benchmark (S, done)
- **What:** `tools/ai-tribes.ts` (`npx vite-node tools/ai-tribes.ts`, options in its header): random tribes and seats, win share per tribe, per seat, and score by source.
- **Why:** existing tools compare AI settings, not tribes. This research needed one and found the biggest imbalance with it.
- **Target:** every tribe between 20% and 30% in 4-player games.

### T2. Tribe fixes (S-M, done)

- **Result:** on new seeds every tribe wins 20-29% in 30 Turns (400 games) and 21-29% in Capture (200 games). Before, on the same Capture
  seeds: Warriors 37%, Forest 14%, Cats 11%. As many Capture games finish (144 of 200, 150 before).

| Tribe | Problem | Outcome |
|---|---|---|
| Villagers | Strongest in AI games | Done: +8 → +4 money. The builder discount stays |
| Cats | Weakest; the AI played a slow defensive style | Done: start with *Archer*, AI leans ranged. Stalker keeping stealth after a kill: not needed |
| Forest | The AI paid for trappers and traps too early | Done in the AI. Cheaper traps made no difference (12% against 15% of 130 games); double forest defense not needed |
| Aqua | Start skill did nothing alone | Done: start with *Water*. *Navigation* keeps its price |
| Warriors | Same start as Barbarians | Open: wins are fair, only the variety is missing |

- **AI:** a stalker or trapper is raised only behind 6 other units, a trap only within 3 hexes of an enemy.
- **Builder:** the AI never raised one, because it always knew Smithery by turn 3. Now 10 money with upkeep 1/1 (was 15 and 2/3), and
  the AI opens with it instead of learning Forestry and Smithery: a builder in 25 of 25 Villagers games, about 3 buildings each, 29% wins
  against 27% without that opening (200 games each). At the old price the opening cost wins (18% against 26%).
  All tribes with it, same seeds as the result above: 22-31% in 30 Turns (Villagers highest), 19-31% in Capture (Villagers 21%, Forest lowest).
- **Open:** the free start skill makes every later skill 2 money dearer, so an unwanted one is a loss.
- **Similar:** every [Polytopia](https://en.wikipedia.org/wiki/The_Battle_of_Polytopia) tribe starts with a distinct ability; its developers protect that so a tribe's tech stays ["unique for longer"](https://devtrackers.gg/polytopia/p/33c86c0c-ui-improvements-balance-pass-2).
- **Caution:** these are AI games. Have a person play 5-10 games with Cats, Forest and Villagers. Warriors had *Swordsman* until 0.1.2, so do
  not bring it back without a price.

## Economy and snowball

### E1. Skills cost more for large tribes (S)
- **What:** price = `3 × level + 2 × opened + (villages − 1) × level`. Optional: −20% for a skill already known by two tribes you have met.
- **Similar:** [Polytopia](https://polytopiaplanner.com/tech-tree/) `tier × cities + 4`; [Unciv](https://github.com/yairm210/Unciv/blob/master/core/src/com/unciv/logic/civilization/managers/TechManager.kt) makes known techs cheaper.
- **Why:** more villages now bring more money, slots and units with no cost in return. This lets a small tribe with better skills compete
  with a large one, without punishing anyone for winning a fight.

### E2. Compensate late seats (S, tested, not added)
- **Result:** not needed after T2 and the cheaper builder. Seat 4 wins 23.3% of 1000 games of 30 Turns without a bonus and 24.9% with it,
  a difference within chance (1.6 points, ±1.9); its share of the points hardly moves (24.1% and 24.3%), and seat 3 did not gain (26.4% and 24.3%).
  +4/+8 was no better in 400 games.
- **What:** seats 3 and 4 (and later) start with +2 and +4 money.
- **Similar:** [AWBW](https://thegamerasd.github.io/AWBW-Mapmaking-Guide/beginner/introduction_to_fta.html) gives player 2 an infantry; [Wargroove](https://wargroovewiki.com/First_Turn_Advantage) advises about half a turn's value.
- **Why:** in 30 Turns seat 4 won 19% against 29% for seat 1.
- **Alternative:** random seat order. Fair over many games, but not within one.

### E3. Bonuses of similar value (S)
- **What:** let the player pick 1 of 2 random rewards. Limit the free skill to level 1 before turn 15.
- **Similar:** Polytopia [replaced giants in ruins](https://devtrackers.gg/polytopia/p/33c86c0c-ui-improvements-balance-pass-2) because an early lucky one ended games.
- **Why:** 15 money and a free level-3 skill whose parents you skipped are far apart in value. A choice keeps the surprise and removes the bad roll.

## Ways to win

### V1. One peaceful victory in Capture: Harmony (L)
- **What:** own 4 temples at level 4, with at least 1 water and 1 forest temple, for 5 round ends in a row. Everyone sees the countdown and the
  temples; destroying one resets it.
- **Similar:** [Northgard](https://after-strategy.com/en/northgard-complete-guide-viking-rts-2026.md) Wisdom victory: a monument that attacks can stop. The countdown already exists for domination.
- **Why:** both current victories are about having more villages. This gives builders and defenders a goal, uses temples nobody builds, and must
  be defended on the map, so it creates battles instead of avoiding them.
- **Risk:** each extra path [makes balancing harder](https://www.pcgamesn.com/civilization-vi/strategy-game-endgame-design). Add only this one, as a setup option first.

### V2. Rebalance 30 Turns score (S, done)
- **Result:** explored tiles fell from 27% to 10% of the winner's points (200 games). 2★ is now `1250 + 100 × players` and 3★
  `1550 + 100 × players`: about 20% and 4% of AI winners reach them. The AI builds almost no temples, so their value is untested.

| Item | Now | Proposed | Reason |
|---|---:|---:|---|
| Explored tile | 3 | 1 | Largest source of the winner's points, with little risk |
| Temple by level | 10/15/20/25 | 30/60/90/120 | Now worth no more than a sawmill until level 3 |
| Swordsman / shield / catapult / knight | 0 | 10 / 8 / 15 / 14 | Better armies should not score 0 |
| Trade | 10 each, no limit over the game | 10, only the first 5 trades | Two friends can farm up to 600 points each |
| 2★ / 3★ (4 players) | 3200 / 4200 | Reset from real results | No AI winner reached 3200 (achievements not counted) |

- **Similar:** [Polytopia](https://polytopiaplanner.com/score-guide/): explored tile 5, temple up to 500, monument 400, units 5 per star of cost.
- **Why:** gives 30 Turns three working styles: expand, fight, or build temples.

### V3. More style goals (S)
- **What:** achievements for peaceful and defensive play, e.g. hold a village through 5 attacks, 3 temples at level 4, no starvation in a winter.
- **Similar:** Polytopia's [tasks and monuments](https://www.appgamer.com/the-battle-of-polytopia/strategy-guide/tasks-and-monuments).
- **Why:** current ones reward mostly fighting and luck. "Lose 3 ships to pirates" even pays 150 points for losing.

## World and weather

### W1. Forecast (M)
- **What:** announce each weather event one round ahead with its area marked (dark clouds, trembling mountain, heat haze).
- **Similar:** [Into the Breach](https://www.gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-) shows every threat first. Soren Johnson: the ["nasty surprise" mechanic is never a good idea](https://www.gamedeveloper.com/game-platforms/analysis-soren-johnson-on-playing-the-odds).
- **Why:** an earthquake can destroy each building in range with 60% chance and no possible reaction. With a warning you can move units,
  delay a build or time an attack.

### W2. Disasters leave something behind (M)
- **What:** burnt forest gives a farm there +1 food for 6 turns; an earthquake can leave rubble worth 5 stone; a storm can wash up a bottle.
- **Similar:** [Civ VI](https://www.gameinformer.com/preview/2019/01/31/fighting-the-storm-in-civs-next-expansion): volcanic and flood soil gives better harvests.
- **Why:** turns pure loss into a reason to go there, and it fits the world.

### W3. Season warnings (S)
- **What:** a message 2 turns before winter with the expected food shortage, and 1 turn before spring listing units standing on ice.
- **Similar:** [Northgard](https://after-strategy.com/en/northgard-complete-guide-viking-rts-2026.md), where stocking up before winter is the central plan.
- **Why:** starvation and losing a unit to the thaw should be the player's mistake, not a rule they did not know.

### W4. Seasons change battle (M, later)
- **What:** winter: units outside own territory get −10% attack. Summer: +1 sight from mountains.
- **Similar:** Northgard (−30% abroad in winter); Wesnoth [day and night ±25%](https://raw.githubusercontent.com/wesnoth/wesnoth/master/data/core/macros/schedules.cfg).
- **Why:** creates good and bad times to attack. Keep it small, and add it only after B1.

## Names and texts

### N1. Fix wrong texts (S, done)
Nine texts, listed in [RESEARCH.md](RESEARCH.md#wrong-texts-checked-against-the-code), English and Russian. `tests/text-costs.test.ts`
checks the prices against the game rules so they cannot drift again.

### N2. Clearer names (S)

| Now | Proposal | Reason |
|---|---|---|
| Warriors (tribe) | Taiga people | Not the same as the Warrior unit; matches their biome |
| Villagers (tribe) | Meadow people | Not confused with villages; matches grassland |
| Barbarians | Mountain people | Matches their role |
| Cats | Keep | Memorable |
| Archer, Swordsman, Shields, Knights (skills) | Archery, Swordsmanship, Shield wall, Chivalry | A skill is a craft, not a unit |
| Catapult (skill) | Siegecraft | Same |
| Smithery | Mining | It unlocks mines |
| Water | Harbors | It unlocks ports |
| Storm (stormcaller action) | Tidal wave | Not confused with weather |
| Free village | Neutral village | "Free" can read as "no cost" |

- **Why:** in Polytopia, Wesnoth and Civ, names tell you what you get. Keep the internal ids so old saves work.

### N3. One name, one effect (S)
- "Defense" always means the multiplier shown in the battle preview. Show it as ×1.4 rather than +4.
- Water and Forest Protection should say "defense ×2", not "10 less damage".

## Remove or simplify

| # | What | Why |
|---|---|---|
| R1 | Points for losing 3 ships to pirates | Rewards failure; keep it as a funny achievement worth 0 |
| R2 | Building protection from 3 temples | All-or-nothing, and winners in the test games built almost no temples; V1 and V2 give temples a purpose |
| R3 | Merge *Stone bridges* into *Stone roads* | 26 skills are many for a short game, and both need the same stone economy |
| R4 | 10% miss chance on attacks (test as an option) | Polytopia's formula has none; a miss wastes a whole turn. If removed, *Science* needs a new effect |

## Not recommended

- **Many new units.** The roster already has overlaps; counters (B3) add more depth than numbers.
- **Strong rubber-banding**, such as income for the last place. It makes good play pointless.
- **Orders per turn, as in Old World.** A good system, but it would replace the current turn structure.
- **Three or more new victory types.** See V1.
- **Weakening the knight's stats first.** It was cut before; without a counter it stays on top or becomes useless.

## How to test

1. Change one thing and run `npm test`; the balance report updates by itself.
2. **Units:** no unit is flagged super-strong or super-weak, and each core unit loses to at least one other.
3. **Tribes and seats (T1):** `npx vite-node tools/ai-tribes.ts -- 600`, once per variant with the same seeds (about ±5 points per tribe). Smaller runs show only large effects.
4. **Pace:** the share of Capture games that finish, and their length, should not get worse after defensive changes.
5. **Styles:** in 30 Turns no source should give more than about 25% of the winner's points.
6. Confirm with real players: the AI ignores or misplays several mechanics (stone roads, temples, possibly stealth).
