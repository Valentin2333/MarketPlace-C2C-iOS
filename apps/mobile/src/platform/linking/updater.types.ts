export type UpdateMethod = "store" | "reload";

export interface AppUpdater {
  method: UpdateMethod;
  run(): Promise<boolean>;
}
