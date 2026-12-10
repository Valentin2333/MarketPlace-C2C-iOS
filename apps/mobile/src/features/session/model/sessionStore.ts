import type { AuthUser } from "@marketplace/shared";
import { createStore } from "zustand/vanilla";
import type { SessionSnapshot } from "@/data";

export type SessionStatus = "restoring" | "signedOut" | "signedIn" | "banned";

export type SessionUser = SessionSnapshot &
  Partial<Omit<AuthUser, keyof SessionSnapshot>>;

export type SessionNotice = "expired" | null;

export interface SessionState {
  status: SessionStatus;
  user: SessionUser | null;
  ready: boolean;
  notice: SessionNotice;
}

export const initialSessionState: SessionState = {
  status: "restoring",
  user: null,
  ready: false,
  notice: null,
};

export const sessionStore = createStore<SessionState>()(() => ({
  ...initialSessionState,
}));

export type SessionStore = typeof sessionStore;

export function resetSessionStore(): void {
  sessionStore.setState({ ...initialSessionState }, true);
}
