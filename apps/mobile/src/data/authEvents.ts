export type AuthEvent = "sessionExpired" | "banned";

export type AuthEventListener = (event: AuthEvent) => void;

export interface AuthEvents {
  emit(event: AuthEvent): void;
  subscribe(listener: AuthEventListener): () => void;
}

export function createAuthEvents(): AuthEvents {
  const listeners = new Set<AuthEventListener>();
  return {
    emit(event) {
      for (const listener of [...listeners]) listener(event);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
