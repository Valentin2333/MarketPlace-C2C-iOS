import {
  type EmbeddedDatabase,
  startEmbeddedPostgres,
} from "./embeddedPostgres.js";
import { binPath, runNode } from "./nodeBin.js";

const DB_NAME = "marketplace_test";

const CI_ENV: Record<string, string> = {
  PORT: "4001",
  FRONTEND_ORIGIN: "http://localhost:5173",
  JWT_SECRET: "test-secret-only-used-in-tests",
  GMAIL_USER: "test@example.com",
  GMAIL_CLIENT_ID: "dummy",
  GMAIL_CLIENT_SECRET: "dummy",
  GMAIL_REFRESH_TOKEN: "dummy",
  R2_ACCOUNT_ID: "dummy",
  R2_ACCESS_KEY_ID: "dummy",
  R2_SECRET_ACCESS_KEY: "dummy",
  R2_BUCKET_NAME: "dummy",
  R2_PUBLIC_URL: "https://pub-dummy.r2.dev",
  GOOGLE_CLIENT_ID: "dummy-google-verification-is-mocked-in-tests",
  TURNSTILE_SECRET_KEY: "",
};

async function run(
  label: string,
  args: string[],
  env: NodeJS.ProcessEnv,
): Promise<number> {
  console.log(`\n[test:local] ${label}`);
  return runNode(args, env);
}

async function main(): Promise<number> {
  let database: EmbeddedDatabase | undefined;

  const cleanup = async (): Promise<void> => {
    const current = database;
    database = undefined;
    await current?.stop();
  };

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      void cleanup().finally(() => process.exit(130));
    });
  }

  try {
    console.log("[test:local] Starting PostgreSQL 16 on 127.0.0.1");
    database = await startEmbeddedPostgres({ database: DB_NAME });
    console.log(`[test:local] PostgreSQL is on port ${database.port}`);

    const { NODE_ENV: _nodeEnv, ...inheritedEnv } = process.env;
    const env: NodeJS.ProcessEnv = {
      ...inheritedEnv,
      ...CI_ENV,
      DATABASE_URL: database.url,
    };
    const migrateCode = await run(
      "Running migrations (migrate:test)",
      [binPath("tsx", "tsx"), "scripts/migrateTest.ts"],
      env,
    );
    if (migrateCode !== 0) return migrateCode;

    return await run(
      "Running vitest",
      [binPath("vitest", "vitest"), "run", ...process.argv.slice(2)],
      env,
    );
  } catch (error) {
    console.error("[test:local] Failed:", error);
    if (database && database.logs.length > 0) {
      console.error(`[test:local] Postgres log:\n${database.logs.join("\n")}`);
    }
    return 1;
  } finally {
    await cleanup();
  }
}

process.exitCode = await main();
