# Changelog

Add a line under *Unreleased* with every player-visible change. `npm version patch|minor|major` turns that section into the new release.

## [Unreleased]

### Added
- itch.io build: no multiplayer, accounts or cheat codes
- Build version on the start screen and in About
- Builder can build a university
- Smoother start screen animation: fonts are prepared after it
- Less of a freeze on Resume and Start: images are sent to the graphics card beforehand
- Resume shows Loading... as soon as it is pressed
- Terrain strip with all biomes at the bottom of the start screen
- Smaller start screen logo on small screens
- Start screen logo and menu are centred
- Tutorial steps for roads: why they matter, the Roads skill, connecting two villages
- "Exit to main menu" button in the tutorial
- The tutorial highlights the Capture button

### Changed
- PixiJS updated to 8.23.0
- The unit help button opens the help at that unit, on the Units tab
- Selected hex panel: the close button is a round button outside its top-right corner
- Tribe screen: the second row of tribes is centred; the itch.io build shows no stars or games count
- Selected unit panel: kills and defense bonus sources are on the unit line; upkeep has its own line
- All text uses the regular font weight; the bold font is removed
- The tribe screen no longer has the coloured strip at the top
- Builder discount is 1/3 (was 20%)
- Online players are listed under the help button
- Camera centres on a new veteran before the bonus choice
- Village upgrade cost shows resource icons
- Faster unit hop; larger exploration score over the fog
- Tutorial map has forests, mountains, desert, tundra, taiga and rainforest
- No "You meet" message in the tutorial
- Map labels are hidden when a hex is narrower than 100 px
- Help: Keyboard is the last tab
- Sounds are `.m4a`
- A raging Berserker counter-attacks when hit
- Units score for their owner, wherever they stand
- 30 Turns mode plays all 30 turns

### Fixed
- No more console warnings about the app icon, destroyed textures and audio autoplay
- Screens lay out correctly after a phone is rotated or the window is resized
- In-game help matches the real unit stats and rules
- A raging Berserker takes no counter-attack damage when it attacks
- Multiplayer rooms can no longer be set above 7 players
- Building limit help text matches the real rule
- Keyboard cursor is visible in the skill tree
- The game no longer fails when the browser blocks local storage
