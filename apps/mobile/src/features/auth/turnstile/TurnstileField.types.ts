export type TurnstileFieldProps = {
  siteKey: string;
  resetSignal: number;
  onToken: (token: string | null) => void;
  onError: () => void;
};

export const TURNSTILE_HEIGHT = 70;
export const TURNSTILE_LABEL = "Human verification";
