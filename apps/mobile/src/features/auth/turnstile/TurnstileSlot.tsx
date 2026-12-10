import { Banner } from "@/ui";
import type { TurnstileGate } from "../hooks/useTurnstileGate";
import { authCopy } from "../model/copy";
import { TurnstileField } from "./TurnstileField";

export type TurnstileSlotProps = {
  gate: TurnstileGate;
  onError: () => void;
};

export function TurnstileSlot({ gate, onError }: TurnstileSlotProps) {
  if (!gate.required) return null;
  if (gate.siteKey === null) {
    return (
      <Banner
        tone="danger"
        title="Verification unavailable"
        message={authCopy.turnstileUnavailable}
        testID="turnstile-unavailable"
      />
    );
  }
  return (
    <TurnstileField
      siteKey={gate.siteKey}
      resetSignal={gate.resetSignal}
      onToken={gate.setToken}
      onError={onError}
    />
  );
}
