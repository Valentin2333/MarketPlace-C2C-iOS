import {
  DEV_RUNTIME_VERSION,
  resolveRuntimeVersion,
} from "./resolveRuntimeVersion";

describe("resolveRuntimeVersion", () => {
  it("prefers the expo-updates runtime version", () => {
    expect(resolveRuntimeVersion("fp-1", "cfg-1")).toBe("fp-1");
  });

  it("falls back to a string runtimeVersion from the app config", () => {
    expect(resolveRuntimeVersion(null, "cfg-1")).toBe("cfg-1");
  });

  it("uses dev when neither is a usable string", () => {
    expect(resolveRuntimeVersion(null, { policy: "fingerprint" })).toBe(
      DEV_RUNTIME_VERSION,
    );
    expect(resolveRuntimeVersion("", undefined)).toBe(DEV_RUNTIME_VERSION);
  });
});
