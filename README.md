# DSA Step Lab

[Open the live visualizer](https://dsa-step-lab.suredahlia4.chatgpt.site/)

An interactive C++ practice lab. Compare BFS and DFS on the same tree, see why stack and queue removals differ, and follow binary search tree insertion one comparison at a time. Each step pairs the state of the data structure with the corresponding C++-style pseudocode.

The C++ editor traces small single-file programs in a browser worker and displays variables, basic arrays, and console output. The interpreter supports common loops, conditions, functions, and basic I/O. Its scope excludes full modern C++, STL containers, and multiple source files.

## Run locally

Requires Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Add a PostgreSQL connection to enable saved guided runs in the browser.

```sh
export DATABASE_URL='postgres://user:password@localhost:5432/dsa_step_lab'
npm run migrate
npm run dev
```

In PowerShell use `$env:DATABASE_URL = 'postgres://user:password@localhost:5432/dsa_step_lab'` for the environment variable. The guided trace API and C++ editor work immediately with the default setup.

## Architecture

- **React and TypeScript** render immutable execution snapshots. The timeline can move in either direction without re-executing the input.
- **Node.js and Express** generate randomized examples and validated guided traces. The API has a payload limit, structured errors, and a request ID header.
- **PostgreSQL** stores saved guided inputs using parameterized queries, an indexed history query, and an atomic upsert. A random HttpOnly cookie identifies the browser workspace. The database keeps a hash of that key.
- **Browser Web Worker** runs the C++ interpreter with bounded trace length and a timeout. User-written C++ and its standard input stay in the browser.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check server and saved-run configuration |
| GET | `/api/examples/:lesson` | Generate a small valid input |
| POST | `/api/traces` | Generate a guided trace |
| GET | `/api/saved-runs` | List up to 20 saved runs for the current browser |
| POST | `/api/saved-runs` | Save or refresh a guided input |

```sh
curl -X POST http://localhost:3000/api/traces \
  -H 'Content-Type: application/json' \
  -d '{"lesson":"bfs","input":"8,4,12,2,6,10,14"}'
```

Supported lesson keys are `stack`, `queue`, `bst`, `bfs`, and `dfs`. Both POST endpoints accept a lesson key and an input string.

## Validation and deployment

```sh
npm run check
npm test
npm run build
```

The test suite checks traversal order, empty inputs, duplicate values, snapshot consistency, C++ execution, and the saved-run API against PostgreSQL in-process. Vercel uses the Express entry point in `src/index.ts` and serves the generated client bundle from `public/assets`. With `DATABASE_URL` or `POSTGRES_URL` configured, the build applies the schema in `db/schema.sql`.

The Sites build uses `npm run build:sites` to bundle the same Express application for a Worker. For saved runs on Sites, apply `db/schema.sql` to a Neon PostgreSQL database and configure its connection string as a `DATABASE_URL` secret. The live demo runs the guided lessons and C++ editor without a connected database.

The browser interpreter is powered by [JSCPP](https://github.com/felixhao28/JSCPP).
