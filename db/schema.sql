CREATE TABLE IF NOT EXISTS practice_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  browser_key text NOT NULL,
  lesson text NOT NULL CHECK (lesson IN ('bfs', 'dfs', 'bst', 'stack', 'queue')),
  trace_input text NOT NULL CHECK (char_length(trace_input) <= 480),
  saved_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (browser_key, lesson, trace_input)
);

CREATE INDEX IF NOT EXISTS practice_runs_latest
  ON practice_runs (browser_key, saved_at DESC);
