# Changelog

Add a line under *Unreleased* with every player-visible change. `npm version patch|minor|major` turns that section into the new release.

## [Unreleased]

## [0.1.3] - 2026-12-31

### Added
- Stone roads: move three times cheaper, safe from earthquakes; build new ones or pave regular roads
- Stone bridges: cross two water tiles, safe from earthquakes and fire
- Achievement "Message in a Bottle": collect 3 bottles for 300 points

### Changed
- Village walls give +11 defense instead of +3
- Units on foot get +2 defense in forests and +4 on mountains
- Shields get +10 defense against riders and knights
- Earthquakes can destroy regular roads
- Bridges need at least one land end on your territory
- Cats start with Archer, Aqua people with Water, Villagers with 4 extra money
- The Villagers' builder is cheaper to spawn and keep
- Score rebalance: temples and strong units give more points, explored tiles fewer; only the first 5 trades count
- Quick capture bonus: 15 fewer turns to earn it (45 turns with 4 players)
- Computer players build walls, and use builders, stalkers and trappers better
- The domination countdown is shown below the points
- Clearer results window; the setup screen explains how to win in each mode
- New sword, capture, archer, shield and sawmill art

### Fixed
- The results window says "Victory by domination" and counts the final bonuses
- A win in the last quick capture round gets the bonus
- Help, skill and tutorial texts match the rules, and the Heal button shows the real amount
- The buttons of the results window fit narrow phones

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

