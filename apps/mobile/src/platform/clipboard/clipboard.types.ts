export interface Clipboard {
  readonly available: boolean;
  copy(text: string): Promise<boolean>;
}
