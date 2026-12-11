// Interface state that isn't the workspace or the notes: whether the rail is open.
import { createEmitter } from "../emitter";

const state = { railOpen: false };
export const uiChanged = createEmitter<{ change: void }>();

export const ui = {
  get railOpen() { return state.railOpen; },
  setRailOpen(open: boolean) {
    if (state.railOpen == open) return;
    state.railOpen = open;
    uiChanged.emit("change", undefined);
  },
};

export const MOBILE_QUERY = "(max-width: 560px)";
export const isMobile = () => matchMedia(MOBILE_QUERY).matches;
