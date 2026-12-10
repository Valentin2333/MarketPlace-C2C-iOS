import { useCallback, useEffect, useState } from "react";

export type Countdown = {
  remainingMs: number;
  active: boolean;
  start(durationMs: number): void;
  reset(): void;
};

export function useCountdown(): Countdown {
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (deadline === null) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) setDeadline(null);
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  const start = useCallback((durationMs: number) => {
    const current = Date.now();
    setNow(current);
    setDeadline(current + Math.max(0, durationMs));
  }, []);

  const reset = useCallback(() => setDeadline(null), []);

  const remainingMs = deadline === null ? 0 : Math.max(0, deadline - now);
  return { remainingMs, active: remainingMs > 0, start, reset };
}
