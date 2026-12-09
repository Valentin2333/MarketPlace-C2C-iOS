import type { SymbolViewProps } from "expo-symbols";
import type { ColorToken } from "@/theme";

type SymbolName = Exclude<SymbolViewProps["name"], string>;
type SFSymbolName = NonNullable<SymbolName["ios"]>;
type WebSymbolName = NonNullable<SymbolName["web"]>;

export type IconGlyph = { ios: SFSymbolName; web: WebSymbolName };

export const icons = {
  browse: { ios: "square.grid.2x2", web: "grid_view" },
  "browse.fill": { ios: "square.grid.2x2.fill", web: "grid_view" },
  heart: { ios: "heart", web: "favorite" },
  "heart.fill": { ios: "heart.fill", web: "favorite" },
  tag: { ios: "tag", web: "sell" },
  "tag.fill": { ios: "tag.fill", web: "sell" },
  chat: { ios: "bubble.left.and.bubble.right", web: "forum" },
  "chat.fill": { ios: "bubble.left.and.bubble.right.fill", web: "forum" },
  person: { ios: "person.crop.circle", web: "account_circle" },
  "person.fill": { ios: "person.crop.circle.fill", web: "account_circle" },
  search: { ios: "magnifyingglass", web: "search" },
  close: { ios: "xmark", web: "close" },
  "close.circle": { ios: "xmark.circle.fill", web: "cancel" },
  "chevron.right": { ios: "chevron.right", web: "chevron_right" },
  "chevron.left": { ios: "chevron.left", web: "chevron_left" },
  back: { ios: "chevron.backward", web: "arrow_back" },
  plus: { ios: "plus", web: "add" },
  minus: { ios: "minus", web: "remove" },
  check: { ios: "checkmark", web: "check" },
  "check.circle": { ios: "checkmark.circle.fill", web: "check_circle" },
  error: { ios: "exclamationmark.circle.fill", web: "error" },
  warning: { ios: "exclamationmark.triangle.fill", web: "warning" },
  info: { ios: "info.circle.fill", web: "info" },
  offline: { ios: "wifi.slash", web: "wifi_off" },
  refresh: { ios: "arrow.clockwise", web: "refresh" },
  share: { ios: "square.and.arrow.up", web: "share" },
  more: { ios: "ellipsis", web: "more_horiz" },
  "more.circle": { ios: "ellipsis.circle", web: "more_horiz" },
  trash: { ios: "trash", web: "delete" },
  edit: { ios: "pencil", web: "edit" },
  flag: { ios: "flag", web: "flag" },
  block: { ios: "hand.raised", web: "block" },
  camera: { ios: "camera", web: "photo_camera" },
  photos: { ios: "photo.on.rectangle", web: "photo_library" },
  photo: { ios: "photo", web: "image" },
  location: { ios: "mappin.and.ellipse", web: "location_on" },
  filters: { ios: "line.3.horizontal.decrease.circle", web: "tune" },
  sort: { ios: "arrow.up.arrow.down", web: "swap_vert" },
  eye: { ios: "eye", web: "visibility" },
  "eye.slash": { ios: "eye.slash", web: "visibility_off" },
  mail: { ios: "envelope", web: "mail" },
  lock: { ios: "lock", web: "lock" },
  settings: { ios: "gearshape", web: "settings" },
  logout: { ios: "rectangle.portrait.and.arrow.right", web: "logout" },
  help: { ios: "questionmark.circle", web: "help" },
  bell: { ios: "bell", web: "notifications" },
  send: { ios: "arrow.up.circle.fill", web: "send" },
  clock: { ios: "clock", web: "schedule" },
  box: { ios: "shippingbox", web: "inventory_2" },
  shield: { ios: "checkmark.shield", web: "shield_person" },
  report: { ios: "exclamationmark.bubble", web: "report" },
  external: { ios: "arrow.up.right.square", web: "open_in_new" },
  seen: { ios: "checkmark.circle", web: "done_all" },
} as const satisfies Record<string, IconGlyph>;

export type IconName = keyof typeof icons;

export const iconNames = Object.keys(icons) as IconName[];

export type IconProps = {
  name: IconName;
  size?: number;
  color?: ColorToken;
  accessibilityLabel?: string;
  testID?: string;
};
