import { mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

export interface EmbeddedDatabase {
  url: string;
  port: number;
  logs: string[];
  stop: () => Promise<void>;
}

export interface EmbeddedDatabaseOptions {
  database: string;
  port?: number;
  tempPrefix?: string;
}

const DB_USER = "postgres";
const DB_PASSWORD = "postgres";

export function freePort(preferred = 0): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", (error: NodeJS.ErrnoException) => {
      if (preferred !== 0 && error.code === "EADDRINUSE") {
        freePort(0).then(resolve, reject);
        return;
      }
      reject(error);
    });
    server.listen(preferred, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => {
        if (address && typeof address === "object") resolve(address.port);
        else reject(new Error("Could not determine a free port"));
      });
    });
  });
}

export async function startEmbeddedPostgres(
  options: EmbeddedDatabaseOptions,
): Promise<EmbeddedDatabase> {
  const tempRoot = await mkdtemp(
    path.join(os.tmpdir(), options.tempPrefix ?? "marketplace-pg-"),
  );
  const port = options.port ?? (await freePort());
  const logs: string[] = [];

  const pg = new EmbeddedPostgres({
    databaseDir: path.join(tempRoot, "data"),
    port,
    user: DB_USER,
    password: DB_PASSWORD,
    persistent: false,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    postgresFlags: ["-c", "fsync=off", "-c", "synchronous_commit=off"],
    onLog: (message) => logs.push(String(message)),
    onError: (error) => logs.push(String(error)),
  });

  let started = false;
  const stop = async (): Promise<void> => {
    if (started) {
      started = false;
      await pg.stop().catch((error: unknown) => {
        logs.push(`Could not stop Postgres: ${String(error)}`);
      });
    }
    await rm(tempRoot, { recursive: true, force: true });
  };

  try {
    await pg.initialise();
    await pg.start();
    started = true;
    await pg.createDatabase(options.database);
  } catch (error) {
    await stop();
    const detail = logs.length > 0 ? `\nPostgres log:\n${logs.join("\n")}` : "";
    throw new Error(`Could not start embedded Postgres${detail}`, {
      cause: error,
    });
  }

  return {
    url: `postgresql://${DB_USER}:${DB_PASSWORD}@127.0.0.1:${port}/${options.database}?sslmode=disable`,
    port,
    logs,
    stop,
  };
}
