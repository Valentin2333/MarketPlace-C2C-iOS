import type { AuthUser, TokenPair } from "@marketplace/shared";
import type { SessionController } from "./sessionController";
import type { SessionUser } from "./sessionStore";

let active: SessionController | null = null;

export function setActiveSessionController(
  controller: SessionController | null,
): void {
  active = controller;
}

function controller(): SessionController {
  if (!active) throw new Error("SessionProvider is not mounted");
  return active;
}

export interface AuthActions {
  signIn(tokens: TokenPair | null, user: AuthUser): Promise<void>;
  signOut(): Promise<void>;
  markBanned(): void;
  updateUser(patch: Partial<SessionUser>): Promise<void>;
}

export const authActions: AuthActions = {
  signIn: (tokens, user) => controller().signIn(tokens, user),
  signOut: () => controller().signOut(),
  markBanned: () => controller().markBanned(),
  updateUser: (patch) => controller().updateUser(patch),
};

export function signOut(): Promise<void> {
  return authActions.signOut();
}
