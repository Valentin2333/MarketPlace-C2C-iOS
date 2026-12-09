import {
  type ActionMenuOptions,
  type ConfirmOptions,
  DEFAULT_CANCEL_LABEL,
  DEFAULT_CONFIRM_LABEL,
  overlayStore,
} from "./store";

export function confirm({
  confirmLabel = DEFAULT_CONFIRM_LABEL,
  cancelLabel = DEFAULT_CANCEL_LABEL,
  ...options
}: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    overlayStore.pushDialog({
      kind: "confirm",
      id: overlayStore.nextId(),
      confirmLabel,
      cancelLabel,
      resolve,
      ...options,
    });
  });
}

export function showActionMenu({
  cancelLabel = DEFAULT_CANCEL_LABEL,
  ...options
}: ActionMenuOptions): void {
  if (options.actions.every((action) => action.disabled)) return;
  overlayStore.pushDialog({
    kind: "menu",
    id: overlayStore.nextId(),
    cancelLabel,
    ...options,
  });
}
