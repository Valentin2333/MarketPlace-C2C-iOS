import { View } from "react-native";
import { Button, Icon, Text } from "@/ui";
import { sellCopy } from "../model/copy";
import { SheetModal } from "./SheetModal";

export type CameraPrimerProps = {
  visible: boolean;
  onContinue: () => void;
  onNotNow: () => void;
};

export function CameraPrimer({
  visible,
  onContinue,
  onNotNow,
}: CameraPrimerProps) {
  return (
    <SheetModal
      visible={visible}
      title={sellCopy.takePhoto}
      onClose={onNotNow}
      closeLabel={sellCopy.notNow}
    >
      <View className="items-center gap-4 p-6">
        <Icon name="camera" size={48} color="tint" />
        <Text variant="title2" align="center" accessibilityRole="header">
          {sellCopy.cameraPrimerTitle}
        </Text>
        <Text tone="secondary" align="center">
          {sellCopy.cameraPrimer}
        </Text>
        <Button
          label={sellCopy.continue}
          fullWidth
          size="large"
          onPress={onContinue}
        />
        <Button
          label={sellCopy.notNow}
          variant="plain"
          fullWidth
          onPress={onNotNow}
        />
      </View>
    </SheetModal>
  );
}
