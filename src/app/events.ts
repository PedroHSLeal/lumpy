// The app-wide events (spec, "Stores"). Payloads carry paths, never note content.
import { createEmitter } from "./emitter";

export type AppEvents = {
  "workspace-opened": { name: string },
  "tree-changed": {},
  "note-opened": { path: string },
  "note-changed": { path: string },
  "note-saved": { path: string },
  "note-closed": { path: string },
  "extension-loaded": { id: string },
  "extension-unloaded": { id: string },
};

export type AppEventName = keyof AppEvents;

export const APP_EVENTS: AppEventName[] = [
  "workspace-opened", "tree-changed", "note-opened", "note-changed", "note-saved", "note-closed",
  "extension-loaded", "extension-unloaded",
];

export const appEvents = createEmitter<AppEvents>();
