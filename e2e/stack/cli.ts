import { startStack } from "./start.ts";

const stack = await startStack();
console.log("[e2e] Stack is running. Press Ctrl+C to stop it.");

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    if (stopping) return;
    stopping = true;
    void stack.stop().finally(() => process.exit(0));
  });
}
