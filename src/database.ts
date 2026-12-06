import pg from 'pg';
import type { LessonMode } from './engine.js';

export interface SavedRun {
  id: string;
  lesson: LessonMode;
  input: string;
  savedAt: Date | string;
}

type Query = (sql: string, parameters: string[]) => Promise<SavedRun[]>;
export interface RunStore {
  list(browserKey: string): Promise<SavedRun[]>;
  save(browserKey: string, lesson: LessonMode, input: string): Promise<SavedRun>;
}

export const runColumns = 'id, lesson, trace_input AS input, saved_at AS "savedAt"';

export function createRunStore(query: Query): RunStore {
  return {
    list(browserKey) {
      return query(`
        SELECT ${runColumns} FROM practice_runs
        WHERE browser_key = $1 ORDER BY saved_at DESC LIMIT 20
      `, [browserKey]);
    },
    async save(browserKey, lesson, input) {
      const [run] = await query(`
        INSERT INTO practice_runs (browser_key, lesson, trace_input)
        VALUES ($1, $2, $3)
        ON CONFLICT (browser_key, lesson, trace_input)
        DO UPDATE SET saved_at = now()
        RETURNING ${runColumns}
      `, [browserKey, lesson, input]);
      return run;
    },
  };
}

export function postgresRunStore(connectionString: string): RunStore {
  const pool = new pg.Pool({
    connectionString,
    max: 4,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 4_000,
    statement_timeout: 5_000,
    allowExitOnIdle: true,
  });
  pool.on('error', (error: Error & { code?: string }) => {
    console.error(JSON.stringify({ event: 'postgres_pool_error', code: error.code ?? error.name }));
  });
  return createRunStore(async (sql, parameters) => {
    const result = await pool.query<SavedRun>(sql, parameters);
    return result.rows;
  });
}
