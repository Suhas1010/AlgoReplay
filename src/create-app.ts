import { createHash, randomBytes, randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler, type Request } from 'express';
import { generateInput, lessons, makeTrace, TraceInputError, type LessonMode } from './engine.js';
import type { RunStore } from './database.js';
import { page } from './shell.js';

class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

function lessonMode(value: unknown): LessonMode {
  if (typeof value !== 'string' || !Object.hasOwn(lessons, value)) {
    throw new ApiError(400, 'INVALID_LESSON', 'Choose a guided lesson.');
  }
  return value as LessonMode;
}

function traceRequest(body: unknown) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError(400, 'INVALID_BODY', 'Send a JSON object with lesson and input.');
  }
  const { lesson, input } = body as Record<string, unknown>;
  const mode = lessonMode(lesson);
  if (typeof input !== 'string' || input.length > 480) {
    throw new ApiError(400, 'INVALID_INPUT', 'Enter up to 480 characters of trace input.');
  }
  return { mode, input: input.trim() };
}

const cookieName = 'dsa_workspace';

function workspaceToken(request: Request) {
  return request.headers.cookie?.match(/(?:^|;\s*)dsa_workspace=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
}

function browserKey(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function createApp(options: { store?: RunStore; assets?: express.RequestHandler; httpsOnlyCookies?: boolean } = {}) {
  const { store, assets, httpsOnlyCookies } = options;
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Request-Id', randomUUID());
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  app.get('/', (_req, res) => res.type('html').send(page));
  if (assets) app.use('/assets', assets);

  const api = express.Router();
  api.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  api.use(express.json({ limit: '2kb' }));

  api.get('/health', (_req, res) => res.json({ status: 'ok', savedRunsEnabled: Boolean(store) }));
  api.get('/examples/:lesson', (req, res) => {
    res.json({ input: generateInput(lessonMode(req.params.lesson)) });
  });
  api.post('/traces', (req, res) => {
    const { mode, input } = traceRequest(req.body);
    res.json({ lesson: mode, input, frames: makeTrace(mode, input) });
  });

  api.get('/saved-runs', async (req, res) => {
    const token = workspaceToken(req);
    const runs = store && token ? await store.list(browserKey(token)) : [];
    res.json({ enabled: Boolean(store), runs });
  });
  api.post('/saved-runs', async (req, res) => {
    if (!store) throw new ApiError(503, 'STORAGE_DISABLED', 'Saved runs are unavailable on this deployment.');
    const { mode, input } = traceRequest(req.body);
    makeTrace(mode, input);
    const previousToken = workspaceToken(req);
    const token = previousToken ?? randomBytes(32).toString('base64url');
    const run = await store.save(browserKey(token), mode, input);
    if (!previousToken) {
      res.cookie(cookieName, token, {
        httpOnly: true, sameSite: 'strict', path: '/api',
        secure: Boolean(httpsOnlyCookies) || req.secure || process.env.VERCEL === '1',
        maxAge: 180 * 24 * 60 * 60 * 1000,
      });
    }
    res.json({ run });
  });
  api.use((_req, _res, next) => next(new ApiError(404, 'NOT_FOUND', 'That API route does not exist.')));
  app.use('/api', api);

  const sendError: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) { next(error); return; }
    if (error instanceof TraceInputError) error = new ApiError(422, 'INVALID_INPUT', error.message);
    if (error.type === 'entity.parse.failed') error = new ApiError(400, 'INVALID_JSON', 'The request needs valid JSON.');
    if (error.type === 'entity.too.large') error = new ApiError(413, 'BODY_TOO_LARGE', 'The request is too large.');
    const requestId = res.getHeader('X-Request-Id');
    if (!(error instanceof ApiError)) {
      console.error(JSON.stringify({ event: 'request_failed', requestId, kind: error.name, code: error.code }));
      error = new ApiError(500, 'SERVER_ERROR', 'The server could not finish this request.');
    }
    res.status(error.status).json({ error: { code: error.code, message: error.message, requestId } });
  };
  app.use(sendError);
  return app;
}
