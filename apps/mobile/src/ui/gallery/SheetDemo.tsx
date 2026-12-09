import { useState } from "react";
import { Button } from "../Button";
import { SheetScreen } from "../Sheet";
import { Text } from "../Text";
import { TextField } from "../TextField";

export type SheetDemoProps = { onDismiss: () => void };

export function SheetDemo({ onDismiss }: SheetDemoProps) {
  const [title, setTitle] = useState("");
  return (
    <SheetScreen title="New listing" onDismiss={onDismiss}>
      <Text tone="secondary">
        A form sheet on iOS, a bottom sheet or centred dialog on the web.
      </Text>
      <TextField label="Title" value={title} onChangeText={setTitle} />
      <Button label="Publish" fullWidth onPress={onDismiss} />
    </SheetScreen>
  );
}
