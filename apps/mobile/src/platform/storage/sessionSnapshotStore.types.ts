export interface SecureValueStore {
  get(): Promise<string | null>;
  set(value: string | null): Promise<void>;
}

export const SESSION_SNAPSHOT_KEY = "marketplace.sessionSnapshot";
