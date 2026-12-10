import { startStack } from "./stack/start.ts";

export default async function globalSetup(): Promise<() => Promise<void>> {
  const stack = await startStack();
  return async () => {
    await stack.stop();
  };
}
