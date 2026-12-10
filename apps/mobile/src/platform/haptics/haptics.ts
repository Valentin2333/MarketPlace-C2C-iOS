import type { Haptics } from "./haptics.types";

const noop = () => undefined;

export const haptics: Haptics = {
  selection: noop,
  impact: noop,
  notify: noop,
};
