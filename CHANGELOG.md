# Changelog

Add a line under *Unreleased* with every player-visible change. `npm version patch|minor|major` turns that section into the new release.

## [Unreleased]

### Added
- Farms that yield more thanks to Agronomy have more and longer rows
- New action, skill, tribe, resource and achievement icons that match the new buildings and units

### Changed
- Selected hex panel: larger text, shorter lines, unit HP, owner and terrain; two columns on low screens
- Buildings, ships, units and icons share one palette of wood, gray and accent colors
- Selected, error, success and hint colors are the same on every screen
- Spawn menu is a list: each unit as it looks on the map, its stats, price and what it still needs
- Icons in the context menu and the builder's menu fit inside their circles
- A ship hops when it is upgraded
- Low rises of the ground instead of small rocks on land and forest hexes
- Market: every deal shows what you get and what you pay; offers start from a fair price; villages are picked with one tap, only when you own several
- Achievements: points are marked as pts, the ring around an opened achievement is smooth
- Triple Sink Job achievement shows a regular ship, not a pirate one

### Fixed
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

