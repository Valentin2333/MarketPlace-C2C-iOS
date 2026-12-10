import { useSyncExternalStore } from "react";
import { Modal, Pressable, View } from "react-native";
import { Button } from "../Button";
import { Icon } from "../Icon";
import { Text } from "../Text";
import { type DialogRequest, overlayStore } from "./store";

function close(dialog: DialogRequest, confirmed: boolean): void {
  overlayStore.removeDialog(dialog.id);
  if (dialog.kind === "confirm") dialog.resolve(confirmed);
}

function DialogBody({ dialog }: { dialog: DialogRequest }) {
  if (dialog.kind === "confirm") {
    return (
      <>
        <View className="gap-2">
          <Text variant="headline" accessibilityRole="header" align="center">
            {dialog.title}
          </Text>
          {dialog.message ? (
            <Text variant="subheadline" tone="secondary" align="center">
              {dialog.message}
            </Text>
          ) : null}
        </View>
        <View className="flex-row gap-3">
          <Button
            label={dialog.cancelLabel}
            variant="tinted"
            fullWidth
            className="flex-1"
            onPress={() => close(dialog, false)}
          />
          <Button
            label={dialog.confirmLabel}
            variant={dialog.destructive ? "destructive" : "filled"}
            fullWidth
            className="flex-1"
            onPress={() => close(dialog, true)}
          />
        </View>
      </>
    );
  }
  return (
    <>
      {dialog.title ? (
        <View className="gap-1 px-2">
          <Text variant="headline" accessibilityRole="header" align="center">
            {dialog.title}
          </Text>
          {dialog.message ? (
            <Text variant="footnote" tone="secondary" align="center">
              {dialog.message}
            </Text>
          ) : null}
        </View>
      ) : null}
      <View role="menu" className="overflow-hidden rounded-lg bg-surface">
        {dialog.actions.map((action, index) => (
          <Pressable
            key={action.key}
            role="menuitem"
            disabled={action.disabled}
            aria-disabled={action.disabled}
            onPress={() => {
              close(dialog, true);
              action.onPress();
            }}
            className={`min-h-11 flex-row items-center gap-3 px-4 py-3 hover:bg-fill focus-visible:bg-fill ${index > 0 ? "border-separator border-t" : ""} ${action.disabled ? "opacity-50" : ""}`}
          >
            {action.icon ? (
              <Icon
                name={action.icon}
                size={18}
                color={action.destructive ? "danger" : "label"}
              />
            ) : null}
            <Text tone={action.destructive ? "danger" : "primary"}>
              {action.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Button
        label={dialog.cancelLabel}
        variant="tinted"
        fullWidth
        onPress={() => close(dialog, false)}
      />
    </>
  );
}

export function DialogHost() {
  const { dialogs } = useSyncExternalStore(
    overlayStore.subscribe,
    overlayStore.getSnapshot,
    overlayStore.getSnapshot,
  );
  const dialog = dialogs[dialogs.length - 1];
  if (!dialog) return null;
  return (
    <Modal
      transparent
      visible
      animationType="fade"
      onRequestClose={() => close(dialog, false)}
    >
      <View className="flex-1 items-center justify-end bg-overlay p-4 min-[600px]:justify-center">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={dialog.cancelLabel}
          className="absolute inset-0"
          onPress={() => close(dialog, false)}
        />
        <View
          role={dialog.kind === "confirm" ? "alertdialog" : "dialog"}
          aria-modal
          aria-label={dialog.title}
          className="w-full max-w-[400px] gap-4 rounded-2xl bg-elevated p-4 shadow-lg"
        >
          <DialogBody dialog={dialog} />
        </View>
      </View>
    </Modal>
  );
}
