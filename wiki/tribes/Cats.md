# Cats

The Cats are the stealthy tribe: they start with Archer open, which leads to Catapult, and they field the Stalker, a fragile scout that vanishes after its first move and strikes unseen.

## Overview

| Property      | Value |
|---------------|-------|
| Colour        | pink |
| Start bonus   | the **Archer** skill is open from the start (archers, then Catapult) |
| Special unit  | [Stalker](#stalker) |

Otherwise the tribe plays by the common rules in [Game](../Game.md): the same units, skills, buildings and economy, the
same start (a capital with a warrior and a nearby free village). The special unit is spawnable only by this
tribe and needs no skill. It has its own artwork and spawn-popup icon; the tribe's other units use the tribe's own art.

## Stalker

Scout that vanishes after its first move and strikes unseen. Fragile (30 HP, 0 defense), so it is a harassment and scouting unit rather than a fighter.

| Move | Attack | Defense | Range | HP | Spawn cost | Upkeep (money / food) | Board score |
|------|--------|---------|-------|----|------------|-----------------------|-------------|
| 20 | 20 | 0 | 1 | 30 | 9 money + 2 ore | 3 / 3 | 9 |

- **Stealth on the first move.** The stalker spawns visible. Its first move after spawning enables stealth: it becomes invisible to every other player before the walk starts (the owner still sees it, slightly dimmed).
- **Enable stealth.** A visible stalker can hide in place with the "Enable stealth" action, which uses its whole turn. Moving hides it only once, on that first move.
- **Sneak attack.** Attacking from stealth **doubles** the stalker's attack (a 20-attack stalker strikes with 40). Any attack, on a unit or a building, reveals it.
- **Bumping.** An enemy whose move would step onto a hidden stalker stops one cell short and reveals it; if the stalker was the first cell of the path, the enemy keeps its move. A trapper that tries to trap its cell reveals it too.
- **Hidden from enemies.** A hidden stalker is never shown as attackable, never blocks enemy pathing and is invisible to the AI.
- **Ambush.** A hidden stalker may walk up to an enemy village (or hide beside it) and strike the unit inside from stealth. If it is still hidden beside an enemy village at the end of its owner's next turn, it is revealed and the village owner sees "Stalker in your village!". Walking away in time restarts the count; moving to another cell beside an enemy village does not. A stealthed stalker can never move onto an enemy village cell, even an empty one.
