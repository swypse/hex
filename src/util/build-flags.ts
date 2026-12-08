/** Multiplayer, accounts and the relay server. Off in the itch.io build (`vite build --mode itch`, see `.env.itch`); on everywhere else. */
export const MULTIPLAYER_ENABLED = import.meta.env.VITE_MULTIPLAYER !== 'off';

/** Typed cheat words (resources, skills, fog, winwin, ...). Off in the itch.io build; on everywhere else for dev and testing. */
export const CHEATS_ENABLED = import.meta.env.VITE_CHEATS !== 'off';
