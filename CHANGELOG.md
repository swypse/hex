# Changelog

Add a line under *Unreleased* with every player-visible change. `npm version patch|minor|major` turns that section into the new release.

## [Unreleased]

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

