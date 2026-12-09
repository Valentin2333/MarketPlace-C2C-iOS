import { pool } from "./pool.js";

const columnChecks = new Map<string, Promise<boolean>>();

export function hasColumn(table: string, column: string): Promise<boolean> {
  const key = `${table}.${column}`;
  let check = columnChecks.get(key);
  if (!check) {
    check = pool
      .query(
        `SELECT 1 FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = $1 AND column_name = $2`,
        [table, column],
      )
      .then((result) => (result.rowCount ?? 0) > 0);
    check.catch(() => columnChecks.delete(key));
    columnChecks.set(key, check);
  }
  return check;
}

export function resetSchemaChecks(): void {
  columnChecks.clear();
}
