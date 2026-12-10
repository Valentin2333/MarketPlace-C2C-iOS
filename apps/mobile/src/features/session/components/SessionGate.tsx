import type { ReactNode } from "react";
import { useStore } from "zustand";
import { useUpdateStatus } from "@/data";
import { sessionStore } from "../model/sessionStore";
import { SuspendedScreen } from "../screens/SuspendedScreen";
import { UpdateRequiredScreen } from "../screens/UpdateRequiredScreen";
import { ServerWakingBanner } from "./ServerWakingBanner";

export type SessionGateProps = {
  children: ReactNode;
};

export function SessionGate({ children }: SessionGateProps) {
  const update = useUpdateStatus();
  const banned = useStore(sessionStore, (state) => state.status === "banned");
  if (update === "required") return <UpdateRequiredScreen />;
  if (banned) return <SuspendedScreen />;
  return (
    <>
      {children}
      <ServerWakingBanner />
    </>
  );
}
