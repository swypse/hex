# Changelog

Add a line under *Unreleased* with every player-visible change. `npm version patch|minor|major` turns that section into the new release.

## [Unreleased]

### Added
- Achievement "Message in a Bottle": collect 3 bottles for 300 points
- Stone roads: a new skill after Roads. Units move three times cheaper on them, and earthquakes cannot destroy them; build one from scratch or pave a regular road, from the toolbar or the right-click menu
- Stone bridges: a new skill after Bridges. A stone bridge crosses two water tiles, works like two tiles of stone road, and earthquakes and fire cannot destroy it

### Changed
- The stalker's help says clearly what reveals it, above all staying beside an enemy village
- Domination is counted down in a clear line below the points, on every player's turn
- Quick capture is 15 turns shorter (45 turns with 4 players), because domination ends games sooner
- Results window: a new title, white tribe names, no place labels, points closer to their names, and the quick capture line only when the bonus was received
- The tribe description on the setup screen is as wide as the row of tribe icons
- The setup screen shows stars and games played only to logged-in players
- The setup screen has no stars in the background
- The setup screen explains how to win in the selected mode
- Bridges and stone bridges need at least one land end on your territory
- Tribe icons have smooth round edges and selection rings
- Cats start with the Archer skill instead of Shields
- Aqua people start with the Water skill instead of Navigation, so they can build ports at once
- Villagers start with 4 extra money instead of 8
- The Villagers' builder is cheaper: 10 money instead of 15, upkeep 1 money and 1 food instead of 2 and 3
- Computer Villagers open with a builder for their first sawmills and mines instead of learning Forestry and Smithery; it also builds universities
- Computer players raise a stalker or trapper only behind an army of 6 other units, and lay traps only near enemies
- Terrain defense: units on a forest get +2 defense and on a mountain +4, except riders and knights. The panel of an empty hex shows it
- Score rebalance: an explored tile gives 1 point instead of 3, temples give 30/60/90/120 by level instead of 10/15/20/25, swordsmen, shields, catapults and knights now give points, and only a player's first 5 trades do
- 30 Turns star ratings fit the scores players really reach
- The end screen lists points from trades
- Shields stop cavalry: a shield gets +10 defense when a rider or knight attacks it. Computer players send riders and knights at a shield mostly to finish it off
- Computer players build walls for villages they hold under attack
- Village walls protect much better: units inside get +11 defense instead of +3. Village, wall, tower and terrain together give at most +15
- The skill tree springs into place when it opens
- The tribe icon in the centre of the skill tree is slightly larger
- Earthquakes can now destroy regular roads
- The floating bottle is green and sits in the water; the Get bottle button matches it
- The bottle bounces together with its water hex
- Farm help shows resource icons, the skills that improve farms and how to build a university
- Hits show small red lines above the unit instead of a circle of red triangles
- New sword, capture, archer, shield and sawmill art
- An earthquake shakes the ground before units lose HP
- Map labels stay visible until hexes are smaller than 60 px

### Fixed
- A win in exactly the last quick capture round gets the bonus
- The buttons of the results window and the watch prompt fit narrow phones
- The game over screen says "Victory by domination" when a game ends that way, and its points and the saved result include the final bonuses
- Skill texts show the real prices of swordsmen, shields, catapults and knights, and say what Navigation and Forestry do
- Tribe texts: Villagers start with +8 money, and Aqua people need the Water skill to build ports
- Water and Forest Protection are described as +10 defense

## [0.1.2] - 2026-12-29

### Added
- Capture the map: win by domination, owning more than half of all owned villages and 2 more than anyone else for 5 rounds; the turn bar counts it down
- Farms that yield more thanks to Agronomy have more and longer rows
- Season icon beside the season name: it shows a storm's cloud and rain, a drought's heat bars and natural lightning
- New action, skill, tribe, resource and achievement icons that match the new buildings and units

### Changed
- A village with your unit in it can still spawn: the new unit appears on your free land next to it; each village spawns one unit per turn
- Villages earn 3 more money per round (base income 5 → 8)
- Units in their own village get +4 defense instead of +8, so villages fall more easily
- Farms give 1 food in winter instead of nothing; desert farms give 3 in winter instead of 2
- Warriors start with Climbing instead of Swordsman
- A hidden stalker can ambush units in villages: it stays hidden beside an enemy village until the end of its next turn
- Computer players build the army of their own strategy, attack whoever is about to win by domination, and no longer learn sailing because of pirates
- The shaded bars at the top and bottom of the game screen have the color of the background instead of black
- Selected hex panel: larger text, shorter lines, unit HP, owner and terrain; two columns on low screens
- Buildings, ships, units and icons share one palette of wood, gray and accent colors
- Selected, error, success and hint colors are the same on every screen
- Spawn menu is a list: each unit as it looks on the map, its stats, price and what it still needs
- Icons in the context menu and the builder's menu fit inside their circles
- A ship hops when it is upgraded
- A new pirate ship falls onto the map from above and bounces
- Low rises of the ground instead of small rocks on land and forest hexes
- Market: every deal shows what you get and what you pay; offers start from a fair price; villages are picked with one tap, only when you own several
- Achievements: points are marked as pts, the ring around an opened achievement is smooth
- Triple Sink Job achievement shows a regular ship, not a pirate one

### Fixed
- The map can be dragged from the empty space beside the bottom buttons
- Watch mode shows every trap and hidden stalker
- Units keep facing the way they last moved or attacked, also between turns and after resuming a game
- Water kept open by a port route or a bridge built on the last autumn turn no longer looks almost frozen
- Watch mode no longer announces the tribes it reveals
- Explorer bonus: fog lifts only where the scout has arrived, not ahead of it
- Drought heat bars and cracks are no longer drawn on ice
- Market: goods can only be offered from a village that has enough of them
- The rings around action buttons are smooth at small sizes
- Multiplayer: leaving a room or game disconnects at once; the others are told when a player or the host is gone
- Multiplayer: nobody can take the seat of a player who is online by joining under their name
- Multiplayer: a full room or a running game turns extra players away with a message
- Multiplayer: "Wait" closes the disconnect dialog; tap the map to open it again
- Multiplayer: a player who opens another site in the same tab no longer looks online
- 30 Turns: the season no longer changes when the game ends

## [0.1.1] - 2026-12-11

### Added
- itch.io build without multiplayer and cheats; build version on the start screen
- Animated terrain strip on the start screen, appearing from the centre outwards
- Slide animation when the selected hex panel is opened or closed
- Scrollbar in the stats, settings, help and achievement popups
- Tutorial: road steps, more terrain types, "Exit to main menu"
- Builder can build a university

### Changed
- Unit `?` opens the help at that unit; clearer selected unit panel with a new close button
- Stats and game over: more readable player blocks, points written as "100 pts"; no places in the stats popup
- Help: tribe icons on the Units tab are no longer faded
- Roboto for text, Roboto Condensed Semibold for headings, map labels and the top bar
- Tribe screen tidied up
- Builder discount is 1/3; units score for their owner anywhere; 30 Turns plays all 30
- PixiJS 8.23.0

### Fixed
- Smoother start screen and Resume, with a loading screen
- Screen redraws correctly after rotation or resize
- Help texts match the real rules; Berserker counter-attacks
- Console warnings
- Keyboard shortcuts in the help are no longer clipped

