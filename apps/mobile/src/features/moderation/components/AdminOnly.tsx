import type { ReactNode } from "react";
import { useSession } from "@/features/session";
import { LoadingState } from "@/ui";
import { NotFoundState } from "./NotFoundState";

export type AdminOnlyProps = { children: ReactNode };

export function AdminOnly({ children }: AdminOnlyProps) {
  const { status, isAdmin } = useSession();
  if (status === "restoring") return <LoadingState />;
  if (!isAdmin) return <NotFoundState />;
  return <>{children}</>;
}
