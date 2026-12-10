import { registerHooks } from "node:module";

const stubs: ReadonlyArray<readonly [string, string]> = [
  [
    "/apps/api/dist/email/gmail.js",
    new URL("./gmail.ts", import.meta.url).href,
  ],
  ["/apps/api/dist/storage/r2.js", new URL("./r2.ts", import.meta.url).href],
];

registerHooks({
  resolve(specifier, context, nextResolve) {
    const resolved = nextResolve(specifier, context);
    for (const [suffix, url] of stubs) {
      if (resolved.url.endsWith(suffix)) return { url, shortCircuit: true };
    }
    return resolved;
  },
});
