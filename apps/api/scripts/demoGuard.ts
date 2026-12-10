export class DemoGuardError extends Error {}

export function databaseHost(databaseUrl: string): string {
  try {
    return new URL(databaseUrl).hostname.toLowerCase();
  } catch (error) {
    throw new DemoGuardError("DATABASE_URL is not a valid URL", {
      cause: error,
    });
  }
}

function hostOverrideParams(databaseUrl: string): string[] {
  let params: URLSearchParams;
  try {
    params = new URL(databaseUrl).searchParams;
  } catch {
    return [];
  }
  return [
    ...new Set([...params.keys()].map((key) => key.toLowerCase())),
  ].filter((key) => key === "host" || key === "hostaddr");
}

export function assertDemoDatabase(env: NodeJS.ProcessEnv): string {
  if (env.DEMO_MODE?.trim().toLowerCase() !== "true") {
    throw new DemoGuardError("Refusing to run: DEMO_MODE is not true");
  }
  const databaseUrl = env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new DemoGuardError("Refusing to run: DATABASE_URL is not set");
  }
  const allowed = (env.DEMO_DATABASE_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) {
    throw new DemoGuardError("Refusing to run: DEMO_DATABASE_HOSTS is not set");
  }
  for (const name of ["PGHOST", "PGHOSTADDR"]) {
    if (env[name]?.trim()) {
      throw new DemoGuardError(
        `Refusing to run: ${name} is set and could redirect the connection`,
      );
    }
  }
  const overrides = hostOverrideParams(databaseUrl);
  if (overrides.length > 0) {
    throw new DemoGuardError(
      `Refusing to run: DATABASE_URL sets ${overrides.join(", ")} in its query string`,
    );
  }
  const host = databaseHost(databaseUrl);
  if (!allowed.includes(host)) {
    throw new DemoGuardError(
      `Refusing to run: database host ${host} is not in DEMO_DATABASE_HOSTS`,
    );
  }
  return host;
}

export function demoUserPassword(env: NodeJS.ProcessEnv): string {
  const password = env.DEMO_USER_PASSWORD ?? "";
  if (password.length < 8) {
    throw new DemoGuardError(
      "Refusing to run: DEMO_USER_PASSWORD must be at least 8 characters",
    );
  }
  return password;
}

export function isMainModule(metaUrl: string): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  const normalize = (value: string) =>
    value
      .replace(/\\/g, "/")
      .replace(/^file:\/+/, "")
      .toLowerCase();
  return normalize(decodeURIComponent(metaUrl)) === normalize(entry);
}
