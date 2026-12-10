import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  type EmbeddedDatabase,
  freePort,
  startEmbeddedPostgres,
} from "../../apps/api/scripts/embeddedPostgres.ts";
import { seed } from "../fixtures/seed.ts";
import {
  apiEnv,
  mobileBuildEnv,
  STACK_ENV_KEY,
  type StackInfo,
  type StackUrls,
  systemEnv,
  webBuildEnv,
} from "./env.ts";
import {
  assetsHandler,
  listen,
  type RunningServer,
  staticHandler,
} from "./http.ts";
import {
  apiDir,
  e2eDir,
  mobileDir,
  repoRoot,
  stackDir,
  stackFile,
  webDir,
} from "./paths.ts";
import {
  binPath,
  type LongRunning,
  runNode,
  startNode,
  waitForHttp,
} from "./processes.ts";

const DEFAULT_PORTS = { api: 4610, mobile: 4611, web: 4612, assets: 4613 };

function log(message: string): void {
  console.log(`[e2e] ${message}`);
}

function preferredPort(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

async function pickPorts(): Promise<typeof DEFAULT_PORTS> {
  const api = await freePort(preferredPort("E2E_API_PORT", DEFAULT_PORTS.api));
  const mobile = await freePort(
    preferredPort("E2E_MOBILE_PORT", DEFAULT_PORTS.mobile),
  );
  const web = await freePort(preferredPort("E2E_WEB_PORT", DEFAULT_PORTS.web));
  const assets = await freePort(
    preferredPort("E2E_ASSETS_PORT", DEFAULT_PORTS.assets),
  );
  return { api, mobile, web, assets };
}

async function buildApps(urls: StackUrls): Promise<void> {
  if (process.env.E2E_SKIP_BUILD === "1") {
    log("E2E_SKIP_BUILD=1: using the existing dist folders");
    return;
  }
  log("Building api, mobile (expo export -p web) and web with turbo");
  const started = Date.now();
  await runNode(
    [
      binPath("turbo", "turbo"),
      "run",
      "build",
      "--filter=@marketplace/api",
      "--filter=@marketplace/mobile",
      "--filter=@marketplace/web",
      "--output-logs=errors-only",
    ],
    {
      cwd: repoRoot,
      env: {
        ...process.env,
        ...mobileBuildEnv(urls),
        ...webBuildEnv(urls),
        EXPO_NO_TELEMETRY: "1",
        TURBO_TELEMETRY_DISABLED: "1",
      },
      label: "turbo build",
    },
  );
  log(`Build done in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

export interface RunningStack {
  info: StackInfo;
  stop: () => Promise<void>;
}

export async function startStack(): Promise<RunningStack> {
  const started = Date.now();
  const ports = await pickPorts();
  const host = "http://127.0.0.1";
  const urls: StackUrls = {
    apiUrl: `${host}:${ports.api}`,
    wsUrl: `ws://127.0.0.1:${ports.api}/ws`,
    mobileUrl: `${host}:${ports.mobile}`,
    webUrl: `${host}:${ports.web}`,
    assetsUrl: `${host}:${ports.assets}`,
  };

  rmSync(stackDir, { recursive: true, force: true });
  const uploadsDir = path.join(stackDir, "uploads");
  const runDir = path.join(stackDir, "run");
  mkdirSync(uploadsDir, { recursive: true });
  mkdirSync(runDir, { recursive: true });
  const mailboxFile = path.join(stackDir, "mailbox.jsonl");
  writeFileSync(mailboxFile, "");

  const servers: RunningServer[] = [];
  let api: LongRunning | undefined;
  let database: EmbeddedDatabase | undefined;

  const stop = async (): Promise<void> => {
    await Promise.all(servers.map((server) => server.close()));
    servers.length = 0;
    await api?.stop();
    api = undefined;
    await database?.stop();
    database = undefined;
  };

  try {
    log("Starting embedded PostgreSQL 16");
    const [db] = await Promise.all([
      startEmbeddedPostgres({
        database: "marketplace_e2e",
        tempPrefix: "marketplace-e2e-pg-",
      }),
      buildApps(urls),
    ]);
    database = db;

    const info: StackInfo = {
      ...urls,
      databaseUrl: db.url,
      mailboxFile,
      uploadsDir,
    };

    log("Running the API migrations");
    await runNode([path.join(apiDir, "dist", "migrate.js")], {
      cwd: runDir,
      env: { ...systemEnv(), DATABASE_URL: db.url },
      label: "migrate",
    });

    log("Seeding fixtures");
    await seed(db.url, urls.assetsUrl);

    log(`Starting the API on ${urls.apiUrl}`);
    const hooks = pathToFileURL(
      path.join(e2eDir, "stack", "stubs", "register.ts"),
    ).href;
    api = startNode(
      ["--import", hooks, path.join(apiDir, "dist", "index.js")],
      { cwd: runDir, env: apiEnv(info, ports.api), label: "api" },
    );
    await waitForHttp(`${urls.apiUrl}/health`, api);

    servers.push(
      await listen(ports.assets, assetsHandler(uploadsDir)),
      await listen(ports.mobile, staticHandler(path.join(mobileDir, "dist"))),
      await listen(ports.web, staticHandler(path.join(webDir, "dist"))),
    );

    writeFileSync(stackFile, JSON.stringify(info, null, 2));
    process.env[STACK_ENV_KEY] = JSON.stringify(info);
    log(
      `Stack ready in ${((Date.now() - started) / 1000).toFixed(1)} s: mobile ${urls.mobileUrl}, web ${urls.webUrl}, api ${urls.apiUrl}`,
    );
    return { info, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}
