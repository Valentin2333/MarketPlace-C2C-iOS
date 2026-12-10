import type { IconName } from "../icons";

export type MenuAction = {
  key: string;
  label: string;
  icon?: IconName;
  destructive?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
};

export type ActionMenuOptions = {
  title?: string;
  message?: string;
  actions: readonly MenuAction[];
  cancelLabel?: string;
};

export type ToastTone = "neutral" | "success" | "danger" | "info";

export type ToastOptions = {
  message: string;
  tone?: ToastTone;
  action?: { label: string; onPress: () => void };
  durationMs?: number;
  dismissLabel?: string;
};

export type DialogRequest =
  | ({
      kind: "confirm";
      id: number;
      resolve: (confirmed: boolean) => void;
    } & Required<Pick<ConfirmOptions, "confirmLabel" | "cancelLabel">> &
      ConfirmOptions)
  | ({ kind: "menu"; id: number; cancelLabel: string } & ActionMenuOptions);

export type ToastRequest = ToastOptions & { id: number };

type State = {
  dialogs: readonly DialogRequest[];
  toasts: readonly ToastRequest[];
};

type Listener = () => void;

let state: State = { dialogs: [], toasts: [] };
let nextId = 1;
const listeners = new Set<Listener>();

function setState(next: State): void {
  state = next;
  for (const listener of listeners) listener();
}

export const overlayStore = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot(): State {
    return state;
  },
  nextId(): number {
    nextId += 1;
    return nextId;
  },
  pushDialog(dialog: DialogRequest): void {
    setState({ ...state, dialogs: [...state.dialogs, dialog] });
  },
  removeDialog(id: number): void {
    setState({
      ...state,
      dialogs: state.dialogs.filter((dialog) => dialog.id !== id),
    });
  },
  pushToast(toast: ToastRequest): void {
    setState({ ...state, toasts: [...state.toasts, toast].slice(-3) });
  },
  removeToast(id: number): void {
    setState({
      ...state,
      toasts: state.toasts.filter((toast) => toast.id !== id),
    });
  },
  reset(): void {
    setState({ dialogs: [], toasts: [] });
  },
};

export const DEFAULT_CONFIRM_LABEL = "OK";
export const DEFAULT_CANCEL_LABEL = "Cancel";
export const DEFAULT_TOAST_MS = 5000;

export function showToast(options: ToastOptions): number {
  const id = overlayStore.nextId();
  overlayStore.pushToast({ ...options, id });
  return id;
}

export function dismissToast(id: number): void {
  overlayStore.removeToast(id);
}
