import { GoogleGenAI } from '@google/genai';
import type { Redis } from '@upstash/redis';
import { createSpendGuard } from 'spend-guard';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createFixHandler,
  MAX_CODE_CHARS,
  MAX_OUTPUT_TOKENS,
  MODEL,
  PRICES,
  type FixGuard,
  type GeminiClient,
} from '../server/fixMermaid';

const BROKEN = {
  code: 'flowchart TD\n    A[Start] --> B{Missing Bracket\n    B --> C[End]',
  errorMessage: "Parse error on line 2: Expecting 'DIAMOND_STOP', got 'NEWLINE'",
};
const FIXED = 'flowchart TD\n    A[Start] --> B{Missing Bracket}\n    B --> C[End]';

function fixRequest(body: unknown): Request {
  return new Request('http://localhost/api/generate', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-real-ip': '203.0.113.7' },
    body: JSON.stringify(body),
  });
}

function fakeGemini(result: Awaited<ReturnType<GeminiClient['models']['generateContent']>>) {
  const generateContent = vi.fn<GeminiClient['models']['generateContent']>(async () => result);
  return { client: { models: { generateContent } } satisfies GeminiClient, generateContent };
}

function fakeRedis(overrides: Partial<Record<'get' | 'incrbyfloat' | 'expire', (...args: unknown[]) => unknown>> = {}) {
  const redis = {
    get: vi.fn<(...args: unknown[]) => unknown>(overrides.get ?? (async () => null)),
    incrbyfloat: vi.fn<(...args: unknown[]) => unknown>(overrides.incrbyfloat ?? (async () => 0)),
    expire: vi.fn<(...args: unknown[]) => unknown>(overrides.expire ?? (async () => 1)),
  };
  return { redis, asRedis: redis as unknown as Redis };
}

function realGuard(redis: Redis) {
  return createSpendGuard({
    app: 'mermaid-studio',
    redis,
    perVisitor: { requests: 30, window: '1 h' },
    dailyCapUsd: 5,
    totalDailyCapUsd: 20,
    prices: PRICES,
    now: () => new Date('2026-09-25T12:00:00Z'),
  });
}

function allowingGuard(record: FixGuard['record'] = vi.fn<FixGuard['record']>(async () => 0)): FixGuard {
  return { check: vi.fn<FixGuard['check']>(async () => ({ ok: true })), record };
}

/** Stands in for Google's HTTP API, so the real @google/genai client runs without a key or a bill. */
function stubGoogle(status: number, body: unknown) {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function handlerWithRealClient(record = vi.fn<FixGuard['record']>(async () => 0)) {
  return createFixHandler({ guard: allowingGuard(record), gemini: new GoogleGenAI({ apiKey: 'test-key' }) });
}

const OFFLINE = 'Fixes are not available right now. Your diagram is safe, and you can keep editing.';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('fix endpoint refusals', () => {
  it('passes the daily_budget refusal through unchanged and never calls Gemini', async () => {
    const { redis, asRedis } = fakeRedis({ get: async () => 100 });
    const gemini = fakeGemini({ text: FIXED });

    const response = await createFixHandler({ guard: realGuard(asRedis), gemini: gemini.client })(fixRequest(BROKEN));

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: 'daily_budget',
      message: "Today's budget is used up, come back tomorrow.",
    });
    expect(gemini.generateContent).not.toHaveBeenCalled();
    expect(redis.incrbyfloat).not.toHaveBeenCalled();
  });

  it('passes the 503 through when Redis cannot be read and never calls Gemini', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { asRedis } = fakeRedis({
      get: async () => {
        throw new Error('connect ECONNREFUSED');
      },
    });
    const gemini = fakeGemini({ text: FIXED });

    const response = await createFixHandler({ guard: realGuard(asRedis), gemini: gemini.client })(fixRequest(BROKEN));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: 'budget_unavailable',
      message: 'Spending limits cannot be checked right now. Try again in a minute.',
    });
    expect(gemini.generateContent).not.toHaveBeenCalled();
  });

  it('passes a rate_limited refusal through with its Retry-After header', async () => {
    const refusal = new Response(
      JSON.stringify({ error: 'rate_limited', message: 'Too many requests. Try again in a few minutes.' }),
      { status: 429, headers: { 'content-type': 'application/json', 'Retry-After': '120' } },
    );
    const record = vi.fn<FixGuard['record']>(async () => 0);
    const guard: FixGuard = { check: vi.fn<FixGuard['check']>(async () => ({ ok: false, response: refusal })), record };
    const gemini = fakeGemini({ text: FIXED });

    const response = await createFixHandler({ guard, gemini: gemini.client })(fixRequest(BROKEN));

    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('120');
    expect(await response.json()).toEqual({
      error: 'rate_limited',
      message: 'Too many requests. Try again in a few minutes.',
    });
    expect(gemini.generateContent).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('rejects a request without code before checking the budget or calling Gemini', async () => {
    const guard = allowingGuard();
    const gemini = fakeGemini({ text: FIXED });

    const response = await createFixHandler({ guard, gemini: gemini.client })(fixRequest({ errorMessage: 'x' }));

    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe('invalid_request');
    expect(guard.check).not.toHaveBeenCalled();
    expect(gemini.generateContent).not.toHaveBeenCalled();
  });

  it('rejects code over 20,000 characters and names the limit', async () => {
    const guard = allowingGuard();
    const gemini = fakeGemini({ text: FIXED });

    const response = await createFixHandler({ guard, gemini: gemini.client })(
      fixRequest({ code: 'A'.repeat(MAX_CODE_CHARS + 1), errorMessage: 'x' }),
    );

    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe('Suggest a fix handles diagrams up to 20,000 characters.');
    expect(gemini.generateContent).not.toHaveBeenCalled();
  });
});

describe('fix endpoint against the Gemini API', () => {
  it('asks gemini-3.8-flash on the v1 API without sampling settings and returns the fixed diagram', async () => {
    const google = stubGoogle(200, {
      candidates: [{ content: { role: 'model', parts: [{ text: FIXED }] } }],
      usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 40, thoughtsTokenCount: 60 },
    });
    const record = vi.fn<FixGuard['record']>(async () => 0);

    const response = await handlerWithRealClient(record)(fixRequest(BROKEN));

    expect(await response.json()).toEqual({ code: FIXED });
    const [url, init] = google.mock.lastCall ?? [];
    expect(String(url)).toContain('/v1/models/gemini-3.8-flash:generateContent');
    expect(JSON.parse(String(init?.body)).generationConfig).toEqual({ maxOutputTokens: MAX_OUTPUT_TOKENS });
    expect(record).toHaveBeenCalledWith({ model: 'gemini-3.8-flash', inputTokens: 300, outputTokens: 100 });
  });

  it.each([
    [400, 'INVALID_ARGUMENT', 'API key not valid. Please pass a valid API key.', 'API_KEY_INVALID'],
    [401, 'UNAUTHENTICATED', 'Request had invalid authentication credentials.', 'ACCESS_TOKEN_TYPE_UNSUPPORTED'],
    [403, 'PERMISSION_DENIED', 'Your API key was reported as leaked.', 'API_KEY_SERVICE_BLOCKED'],
  ])(
    'answers that fixes are offline and logs the cause when Google rejects the key with %i %s',
    async (code, status, message, reason) => {
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
      stubGoogle(code, { error: { code, status, message, details: [{ reason }] } });
      const record = vi.fn<FixGuard['record']>(async () => 0);

      const response = await handlerWithRealClient(record)(fixRequest(BROKEN));

      expect(response.status).toBe(502);
      expect(await response.json()).toEqual({ error: 'not_configured', message: OFFLINE });
      expect(logged.mock.lastCall?.[0]).toContain('Gemini rejected GEMINI_API_KEY');
      expect(record).not.toHaveBeenCalled();
    },
  );

  it('asks the visitor to try again and records nothing when Google fails for another reason', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    stubGoogle(500, { error: { code: 500, status: 'INTERNAL', message: 'Internal error.' } });
    const record = vi.fn<FixGuard['record']>(async () => 0);

    const response = await handlerWithRealClient(record)(fixRequest(BROKEN));

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      error: 'upstream_failed',
      message: 'The fix service did not answer. Try again in a moment.',
    });
    expect(record).not.toHaveBeenCalled();
  });
});

describe('fix endpoint usage recording', () => {
  it('returns the fixed code and records prompt tokens as input and candidate plus thinking tokens as output', async () => {
    const { redis, asRedis } = fakeRedis();
    const guard = realGuard(asRedis);
    const gemini = fakeGemini({
      text: '```mermaid\n' + FIXED + '\n```',
      usageMetadata: { promptTokenCount: 1200, candidatesTokenCount: 150, thoughtsTokenCount: 850 },
    });

    const response = await createFixHandler({
      guard: { check: async () => ({ ok: true }), record: guard.record },
      gemini: gemini.client,
    })(fixRequest(BROKEN));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ code: FIXED });

    const params = gemini.generateContent.mock.lastCall?.[0];
    expect(params?.model).toBe(MODEL);
    expect(params?.config).toEqual({ maxOutputTokens: MAX_OUTPUT_TOKENS });
    expect(params?.contents).toContain(BROKEN.code);
    expect(params?.contents).toContain(BROKEN.errorMessage);

    // 1200 input tokens at $1.50/M plus 1000 output tokens at $7.50/M.
    const expectedUsd = 0.0093;
    expect(redis.incrbyfloat).toHaveBeenCalledTimes(2);
    expect(redis.incrbyfloat).toHaveBeenNthCalledWith(
      1,
      'spend:mermaid-studio:2026-09-25',
      expect.closeTo(expectedUsd, 10),
    );
    expect(redis.incrbyfloat).toHaveBeenNthCalledWith(2, 'spend:all:2026-09-25', expect.closeTo(expectedUsd, 10));
  });

  it('records usage even when Gemini returns no text', async () => {
    const record = vi.fn<FixGuard['record']>(async () => 0);
    const gemini = fakeGemini({
      text: undefined,
      usageMetadata: { promptTokenCount: 900, thoughtsTokenCount: MAX_OUTPUT_TOKENS },
    });

    const response = await createFixHandler({ guard: allowingGuard(record), gemini: gemini.client })(
      fixRequest(BROKEN),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'empty_response', message: 'No fix came back. Try again.' });
    expect(record).toHaveBeenCalledWith({ model: MODEL, inputTokens: 900, outputTokens: MAX_OUTPUT_TOKENS });
  });

  it('records the worst-case estimate when Gemini omits usage metadata', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const record = vi.fn<FixGuard['record']>(async () => 0);
    const gemini = fakeGemini({ text: FIXED });

    const response = await createFixHandler({ guard: allowingGuard(record), gemini: gemini.client })(
      fixRequest(BROKEN),
    );

    expect(response.status).toBe(200);
    expect(record).toHaveBeenCalledTimes(1);
    const usage = record.mock.lastCall?.[0];
    expect(usage?.model).toBe(MODEL);
    expect(usage?.outputTokens).toBe(MAX_OUTPUT_TOKENS);
    expect(usage?.inputTokens).toBeGreaterThan(0);
  });
});

describe('api/generate configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ['the Gemini key', undefined],
    ['the spending caps', 'test-key'],
  ])('answers 503 and says editing still works without %s', async (_missing, geminiKey) => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('GEMINI_API_KEY', geminiKey);
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'http://127.0.0.1:1');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'token');
    vi.stubEnv('DAILY_CAP_USD', undefined);
    vi.stubEnv('TOTAL_DAILY_CAP_USD', undefined);
    const { POST } = await import('../api/generate');

    const response = await POST(fixRequest(BROKEN));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'not_configured', message: OFFLINE });
    expect(logged).toHaveBeenCalled();
  });
});
