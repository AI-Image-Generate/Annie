import pkg from "../package.json";

/** The single visible version: edit package.json, never this file. */
export const VERSION: string = pkg.version;
