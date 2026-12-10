import type { ReactNode } from "react";
import { useSession } from "@/features/session";
import { SkeletonList } from "@/ui";
import { NotFoundState } from "./NotFoundState";

export type AdminOnlyProps = { children: ReactNode };

export function AdminOnly({ children }: AdminOnlyProps) {
  const { status, isAdmin } = useSession();
  if (status === "restoring") return <SkeletonList rows={4} />;
  if (!isAdmin) return <NotFoundState />;
  return <>{children}</>;
}
