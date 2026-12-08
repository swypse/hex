/// <reference types="vite/client" />

/** `version` of package.json. */
declare const __APP_VERSION__: string;
/** Short git commit of the build; ends with `+` when built with uncommitted changes. */
declare const __APP_COMMIT__: string;
/** Which build this is: `itch`, `web` or `dev`. */
declare const __APP_CHANNEL__: string;
