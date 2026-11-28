import { Pool } from "pg";

let pool: Pool | null = null;
let tablesInitialized = false;

function getPool(): Pool | null {
  const connectionString =
    process.env.DATABASE_URL ||
    (process.env.PGHOST
      ? `postgresql://${process.env.PGUSER || "n8n_user"}:${process.env.PGPASSWORD || ""}@${process.env.PGHOST}:${process.env.PGPORT || 5432}/${process.env.PGDATABASE || "portfolio_db"}`
      : "");

  if (!connectionString) {
    return null;
  }

  if (!pool) {
    pool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 3000,
    });

    pool.on("error", (err) => {
      console.warn("[PostgreSQL] Background pool error:", err.message);
    });
  }

  return pool;
}

async function ensureActivityTable(client: Pool) {
  if (tablesInitialized) return;
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS api_activity_logs (
        id SERIAL PRIMARY KEY,
        timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        ip VARCHAR(45) NOT NULL,
        endpoint VARCHAR(100) NOT NULL,
        cost INT DEFAULT 1,
        summary TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_api_activity_ip ON api_activity_logs(ip);
      CREATE INDEX IF NOT EXISTS idx_api_activity_time ON api_activity_logs(timestamp);
    `);
    tablesInitialized = true;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn("[PostgreSQL] Could not verify api_activity_logs table:", msg);
  }
}

export interface UsageLogParams {
  ip: string;
  cost?: number;
  endpoint?: string;
  summary?: string;
}

/**
 * Persists IP rate-limit counts, site-wide budget, and audit trails directly into PostgreSQL.
 * Designed to be non-blocking and fail-safe: failures are logged without crashing API routes.
 */
export async function logApiUsageToPostgres(params: UsageLogParams): Promise<void> {
  const db = getPool();
  if (!db) return;

  const rawIp = params.ip || "unknown";
  const ip = rawIp === "::1" || rawIp === "::ffff:127.0.0.1" ? "127.0.0.1" : rawIp;
  const cost = typeof params.cost === "number" ? Math.max(0, Math.min(10, Math.floor(params.cost))) : 1;
  const endpoint = (params.endpoint || "general").slice(0, 100);
  const summary = (params.summary || "").slice(0, 500);

  try {
    await ensureActivityTable(db);

    // Only increment rate limits and budgets if this was an active AI query (cost > 0)
    if (cost > 0) {
      // 1. Update or initialize per-IP counter for today
      await db.query(
        `
        INSERT INTO ip_limits (ip, count, last_updated)
        VALUES ($1, $2, CURRENT_DATE)
        ON CONFLICT (ip) DO UPDATE SET
          count = CASE 
            WHEN ip_limits.last_updated = CURRENT_DATE THEN ip_limits.count + EXCLUDED.count 
            ELSE EXCLUDED.count 
          END,
          last_updated = CURRENT_DATE;
        `,
        [ip, cost]
      );

      // 2. Update site-wide daily total budget
      await db.query(
        `
        INSERT INTO global_budget (day, count)
        VALUES (CURRENT_DATE, $1)
        ON CONFLICT (day) DO UPDATE SET
          count = global_budget.count + EXCLUDED.count;
        `,
        [cost]
      );
    }

    // 3. Write detailed activity audit record (recorded for all events including visits)
    await db.query(
      `
      INSERT INTO api_activity_logs (ip, endpoint, cost, summary)
      VALUES ($1, $2, $3, $4);
      `,
      [ip, endpoint, cost, summary]
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[PostgreSQL Logger] Failed to write usage for IP ${ip}: ${msg}`);
  }
}
