import { ActionSheetIOS } from "react-native";
import { type ActionMenuOptions, DEFAULT_CANCEL_LABEL } from "./store";

export { confirm } from "./alertDialogs";

export function showActionMenu({
  title,
  message,
  actions,
  cancelLabel = DEFAULT_CANCEL_LABEL,
}: ActionMenuOptions): void {
  const enabled = actions.filter((action) => !action.disabled);
  if (enabled.length === 0) return;
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      message,
      options: [...enabled.map((action) => action.label), cancelLabel],
      cancelButtonIndex: enabled.length,
      destructiveButtonIndex: enabled.flatMap((action, index) =>
        action.destructive ? [index] : [],
      ),
    },
    (index) => enabled[index]?.onPress(),
  );
}
