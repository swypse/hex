# Balance research: Hex Terra vs similar games

Date: 2026-12-30. Based on version 0.1.2 + Unreleased, before any proposal was implemented (walls and texts have changed since). What to change is in [PROPOSALS.md](PROPOSALS.md) (IDs like **B1** point there).

Contents: [Main findings](#main-findings) · [Compared games](#compared-games) · [Mechanics comparison](#mechanics-comparison) ·
[Hex Terra measured](#hex-terra-measured) · [Lessons from other games](#lessons-from-other-games) ·
[World and naming consistency](#world-and-naming-consistency) · [Limits](#limits-of-this-research) · [Sources](#sources)

## Main findings

1. **Combat uses Polytopia's formula without its terrain defense.** Damage has the same shape, but forests and mountains give
   no defense here. Position matters less than in every combat game compared.
2. **Walls barely work.** A wall (20 money + 15 stone + 5 ore) lowers a swordsman's hit on a swordsman from 38 to 36 and does
   not change the number of hits needed.
3. **The knight has no counter.** The project's own balance report flags it as super-strong: nothing beats it at 60% or more.
4. **Tribes are uneven in AI games.** Villagers win about twice as often as Cats and Forest people in 30 Turns.
5. **30 Turns rewards exploring and building.** Explored tiles are the winner's largest score source (26%). Temples, meant as a
   score path, gave winners about 0 points in 600 games.
6. **There is one real way to win Capture:** own more villages. Domination is a faster version of the same thing.
7. **Some in-game texts are wrong**, including four unit prices in the skill tree.

## Compared games

| Game | Why it is relevant | What it does well |
|---|---|---|
| The Battle of Polytopia | Closest relative: tribes, tech tree, villages, 30-turn mode, same damage formula | Terrain defense, tech price grows with cities, public reasons for balance changes |
| The Battle for Wesnoth | Hex map, zone of control, veterans, villages | Terrain-based hit chance, day/night, upkeep tied to villages |
| Civilization V (via Unciv) / VI | Hex 4X, disasters, universities | Unit-class counters, flanking, several victory types |
| Advance Wars / AWBW / Wargroove | Capture and unit counters | Matchup-based damage, first-turn compensation, positional crits |
| UniWar | Hex, ranged and melee, capture | Gang-up bonus that grows with position |
| Northgard | Winter, food, building limit per region | Several victories, winter as a planning deadline |
| Old World | Soren Johnson's 4X | Limited orders per turn |
| Into the Breach | Hazards on a small grid | Every threat is shown before it happens |

## Mechanics comparison

"—" means none found in the sources read, not proof that the game lacks it.

| Mechanic | Hex Terra | Others | Gap |
|---|---|---|---|
| Damage | `atk/(atk+def) × atk × 1.5`, scaled by HP, 10% miss | Polytopia: same form, ×4.5, no miss in the formula [1] | Counter ×2.25 is a Hex Terra addition |
| Terrain defense | None (forest only with 3 forest temples) | Polytopia ×1.5 [1]; Wesnoth: elves are hit 30% in forest, 60% on grassland [2]; Civ V, Advance Wars: yes [3][4] | **Large** (B1) |
| Fortification | Village ×1.4, wall ×1.7, tower ×2 | Polytopia: city ×1.5, wall ×4 [1] | **Wall too weak** (B2) |
| Unit counters | From stats only | Civ V spearman +50% vs mounted [5]; Advance Wars: damage depends on both unit types [4] | **No anti-cavalry** (B3) |
| Flanking / gang-up | None | Civ V +10% per adjacent ally [6]; UniWar: best when attackers are on opposite sides [7] | Medium (B5) |
| Zone of control | Stops at the first cell next to an enemy | Wesnoth: same, except skirmishers [8] | None; keep it |
| Roads | Cost halved; stone cut to a third | Polytopia raised road prices and refused to revert: "too strong" [9] | Watch (B6) |
| Veterans | 3 kills: heal + a chosen bonus | Polytopia: 3 kills, +5 max HP, heal [1] | None; the choice here is better |
| Skill price | `3 × level + 2 × opened` | Polytopia `tier × cities + 4` [10]; Unciv: more cities cost more, techs known by rivals cost less [11] | **No brake on the leader** (E1) |
| Army limit | Per village: `2 + floor(level/2)`, plus food | Wesnoth: upkeep = unit level, free up to the village count [8] | None; good |
| Turn order | No compensation | AWBW: free infantry for player 2 [12]; Wargroove: gold or HP [13] | Medium (E2) |
| Victory (conquest mode) | All villages, or domination | Civ V: science, culture, domination, diplomacy, time [14]; Northgard: fame, trade, wisdom, domination [15] | **Large** (V1) |
| Score mode | Explored tile 3, temple max 25 | Polytopia: explored tile 5, temple max 500, monument 400 [16] | **Temples far too low** (V2) |
| Disasters | Random, no warning, only harmful | Civ VI: floods and volcanoes also improve soil [17]; Into the Breach: shown in advance [18] | Medium (W1, W2) |
| Winter | Farms 1 food, water freezes, thaw kills units on ice | Northgard: less food, armies 30% weaker abroad, 10% at home [15] | Good idea already; needs a warning (W3) |

## Hex Terra measured

### Unit duels and hits to kill

From `buildReport()` (existing tool) on live stats. Duels are 1v1 on open ground.

| Unit | Mean win vs core roster | Beaten by (≥60%) | Equal-budget army win* |
|---|---:|---|---:|
| Knight | 94% | nobody | 57% |
| Swordsman | 86% | Catapult | 69% |
| Catapult | 83% | Knight | 26% |
| Berserker | 55% | Swordsman, Catapult, Knight | 6% |
| Shield | 51% | those three + Berserker | 34% |
| Warrior | 40% | Swordsman, Shield, Catapult, Knight | 95% |
| Rider | 35% | Swordsman, Shield, Knight | 69% |
| Stunner | 34% | Swordsman, Catapult, Knight | 61% |
| Archer | 32% | Swordsman, Catapult, Knight, Berserker | 95% |
| Stormcaller / Trapper | 20% | six units each | 21% / 17% |

\* Purchase price only; no terrain and no village capacity, so mass is flattered.

There are two regimes. **When money is the limit, warriors and archers win; when unit slots are the limit, knights and
swordsmen win.** Shield, berserker, trapper and stormcaller lead in neither (their abilities are only partly simulated).

Hits needed at full attacker HP, by defense bonus:

| Attacker → defender | Open ×1 | Village ×1.4 | Wall ×1.7 | ×2.5 (proposed wall) |
|---|---:|---:|---:|---:|
| Warrior → warrior | 3 | 3 | 3 | **4** |
| Swordsman → swordsman | 2 | 2 | 2 | **3** |
| Warrior → shield | 5 | 5 | 6 | **7** |
| Knight → swordsman | 2 | 3 | 3 | 3 |
| Knight → warrior | 2 | 2 | 2 | 2 |

### Tribes and seats

AI vs AI, 4 players, random tribes and seats, all Hard and Balanced personality. A fair share is 25%.
Capture games stopped at turn 100: 178 of 229 had a winner by then, the rest are counted for the player with most villages.
**These numbers include how well the AI plays each tribe.** |z| above about 2.7 is a strong signal given that 7 tribes are compared.

| Tribe | 30 Turns wins (600 games) | z | Capture wins (229 games) | z |
|---|---:|---:|---:|---:|
| Villagers | 34% | +3.8 | 40% | +3.7 |
| Warriors | 29% | +1.7 | 30% | +1.3 |
| Barbarians | 27% | +0.9 | 30% | +1.4 |
| Sand | 27% | +0.7 | 21% | -1.0 |
| Aqua | 25% | +0.2 | 29% | +1.0 |
| Cats | 17% | -3.3 | 13% | -3.1 |
| Forest | 16% | -3.9 | 14% | -3.0 |

| Seat | 30 Turns wins | z | Capture wins | z |
|---|---:|---:|---:|---:|
| 1 | 29% | +2.2 | 24% | -0.3 |
| 2 | 27% | +1.1 | 27% | +0.7 |
| 3 | 25% | +0.0 | 26% | +0.4 |
| 4 | 19% | -3.3 | 23% | -0.8 |

- Villagers lead, and Cats and Forest trail, in both modes. This fits the earlier note that Cats are weak in 4-player games.
- The last seat is behind in 30 Turns. Capture shows no clear seat effect.
- Warriors and Barbarians share the same start skill (Climbing), so only their special unit separates them.

### Where the winner's points come from (30 Turns)

| Source | Points | Share |
|---|---:|---:|
| Explored tiles | 437 | 26% |
| Buildings | 398 | 24% |
| Kills | 212 | 13% |
| Village upgrades | 181 | 11% |
| Villages owned | 161 | 10% |
| Skills | 120 | 7% |
| Villages captured | 118 | 7% |
| Units | 26 | 2% |
| Temples, bridges, combos | 0 | 0% |

- The winner had the most villages (or tied) in 92% of games, so score mode is still mostly a village race.
- Median winning score 1729, best 2918. **2 stars need 3200 for 4 players: no game reached it.** These scores exclude
  achievements, which add 100-300 each, and a good human should beat this AI.
- A temple costs 30 money + 10 stone + a slot and scores 10-25. A sawmill costs 10 money, scores 15 and gives wood.
- Swordsman, knight, shield and catapult score **0** on the board; a warrior scores 5.
- Two cooperating players can trade twice a round for 10 points each: up to 600 points each over 30 turns for small fees.

## Lessons from other games

- **Make rushes cost more; keep the unit.** Polytopia raised the knight to 10 stars when knights became easier to get, "making
  Knight rushes a little more difficult" [19].
- **Early luck must not decide games.** Polytopia removed the giant from ruins because games ended "far too fast because someone
  managed to get a random Giant out of a ruin on turn 5" [19]. Hex Terra's free random skill, and lightning for 40-60 damage,
  carry a similar risk.
- **"Who has more of X" is bad design.** A Polytopia developer called "who has more battleships" "terrible design" [9].
  Hex Terra's village count is close to that.
- **Small comeback help is accepted.** Polytopia gives stars on meeting a stronger tribe as "a soft comeback mechanic" [19].
- **More victory types do not cure snowballing by themselves**, and they make balancing harder [20]. Add one good path, not five.
- **Luck belongs before decisions, not after them.** Soren Johnson: "The 'nasty surprise' mechanic is never a good idea", and luck
  is "very inappropriate for calculations to determine victory" [21].
- **Clarity beats cleverness.** Into the Breach's team cut ideas players could not read at a glance [18].
- **Disasters are liked when they also give something.** Civ VI's lead designer aimed for balanced risk and reward [17].
- **Turn-order compensation should be about half a turn's value**; more creates a second-player advantage [13].

## World and naming consistency

### Wrong texts (checked against the code)

Fixed after this research; the table shows the texts as they were.

Shown to players in English; the Russian texts have the same errors where checked (all but the Aqua row).

| Text key | Says | Actual |
|---|---|---|
| `skill.swordsman.desc` | 15 money + 1 ore | 10 money + 2 ore |
| `skill.shields.desc` | 10 money | 8 money + 2 ore |
| `skill.catapult.desc` | 30 money + 20 wood + 5 ore | 15 money + 10 wood + 3 ore |
| `skill.knights.desc` | 20 money + 10 ore | 14 money + 5 ore |
| `skill.navigation.desc` | "Unlocks future naval features" | Units on ports become ships |
| `skill.forestry.desc` | "building factories" | Sawmills |
| `tribe.desc.villagers` | +10 money | +8 money |
| `buff.*Protection.desc` | 10 less damage | Defense ×2, a different effect |
| `tribe.desc.aqua` | Ships from the start | Ports still need the Water skill |

Also fixed: the comment above `defenseBonusFor` in `combat.ts` said village ×1.5 and wall ×1.8; the code gave ×1.4 and ×1.7.

### Naming and theme

- **Warriors** (tribe) / Warrior (unit), and **Villagers** (tribe) / village: ambiguous in sentences.
- **Tribe names mix three ideas:** animals (Cats), jobs (Villagers, Warriors), places (Forest, Aqua, Sand people).
- **Skill names mix units and crafts:** Archer, Swordsman, Shields and Knights beside Smithery and Forestry.
- **Smithery unlocks mines**, not a smithy. **Water** unlocks ports.
- **"Storm"** is both random weather and a stormcaller action with different rules.
- **Cats** are the stealth tribe but start with Shields, the slowest defensive unit.
- **Aqua people** start with Navigation, which does nothing until they also buy Water.
- **Barbarians** are "the mountain tribe", but Warriors start with the same Climbing.

What already fits well: biomes matched to tribes, freezing water, burning forests, temples tied to their element, desert farms.

## Limits of this research

- Tribe and seat results are AI vs AI. They show where to look; they do not prove how humans fare. The benchmark also ignored the
  tribes' home biomes then; that is fixed since.
- Fandom wikis refused automated reading, so Civ VI combat and loyalty details are left out. Civ V numbers come from Unciv, an
  open-source remake that states its rules equal Civ V, or from fan guides.
- Polytopia's formula comes from a fan calculator (2019-2020); its wall value may have changed since.
- [6] was seen only as a search summary, and its site was down when links were checked. The appgamer link in the proposals was also only seen as a summary. [10], [15] and [16] are fan guides.
- Weather, stealth, traps and stun are not modelled in the duel numbers.

To reproduce: duel numbers come from `buildReport()` in `src/game/balance/balance-report.ts`. The tribe numbers came from a
temporary script, now kept as `tools/ai-tribes.ts`. It draws other games, so its shares differ by a few points.

## Sources

1. [Polytopia battle calculator FAQ](https://frothfrenzy.github.io/polytopiacalculator)
2. [Wesnoth philosophy](https://wiki.wesnoth.org/WesnothPhilosophy)
3. [Unciv battle damage code](https://github.com/yairm210/Unciv/blob/master/core/src/com/unciv/logic/battle/BattleDamage.kt)
4. [Advance Wars, Wikipedia](https://en.wikipedia.org/wiki/Advance_Wars)
5. [Unciv unit data](https://raw.githubusercontent.com/yairm210/Unciv/master/android/assets/jsons/Civ%20V%20-%20Gods%20%26%20Kings/Units.json)
6. [Civ V combat bonuses, Carl's guide](https://carlsguides.com/strategy/civilization5/war/combatbonuses.php)
7. [UniWar: how to play](https://www.uniwar.com/howtoplay.page)
8. [Wesnoth in-game help source](https://raw.githubusercontent.com/wesnoth/wesnoth/master/data/core/help.cfg)
9. [Polytopia developer replies on the naval update](https://devtrackers.gg/polytopia/p/1db16015-highs-and-lows-of-the-new-update)
10. [Polytopia tech costs](https://polytopiaplanner.com/tech-tree/)
11. [Unciv tech manager code](https://github.com/yairm210/Unciv/blob/master/core/src/com/unciv/logic/civilization/managers/TechManager.kt)
12. [AWBW map guide: first-turn advantage](https://thegamerasd.github.io/AWBW-Mapmaking-Guide/beginner/introduction_to_fta.html)
13. [Wargroove: first-turn advantage](https://wargroovewiki.com/First_Turn_Advantage)
14. [Unciv victory types](https://raw.githubusercontent.com/yairm210/Unciv/master/android/assets/jsons/Civ%20V%20-%20Gods%20%26%20Kings/VictoryTypes.json)
15. [Northgard guide 2026](https://after-strategy.com/en/northgard-complete-guide-viking-rts-2026.md)
16. [Polytopia score guide](https://polytopiaplanner.com/score-guide/)
17. [Game Informer: Civ VI Gathering Storm](https://www.gameinformer.com/preview/2019/01/31/fighting-the-storm-in-civs-next-expansion)
18. [Into the Breach on clarity](https://www.gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-)
19. [Polytopia Balance Pass 2](https://devtrackers.gg/polytopia/p/33c86c0c-ui-improvements-balance-pass-2)
20. [PCGamesN: strategy endgame design](https://www.pcgamesn.com/civilization-vi/strategy-game-endgame-design)
21. [Soren Johnson on luck](https://www.gamedeveloper.com/game-platforms/analysis-soren-johnson-on-playing-the-odds)
22. [Wesnoth time-of-day values](https://raw.githubusercontent.com/wesnoth/wesnoth/master/data/core/macros/schedules.cfg)
23. [Wargroove damage matrix and crits](https://wargroovewiki.com/Damage_Matrix)
