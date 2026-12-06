/** Multiplayer, accounts and the relay server. Off in the itch.io build (`vite build --mode itch`, see `.env.itch`); on everywhere else. */
export const MULTIPLAYER_ENABLED = import.meta.env.VITE_MULTIPLAYER !== 'off';
