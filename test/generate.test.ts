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

/** Stands in for OpenRouter's HTTP API, so no test needs a key or costs money. */
function stubOpenRouter(status: number, body: unknown) {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function reply(content: string | null, usage?: { prompt_tokens: number; completion_tokens: number }) {
  return { choices: [{ message: { role: 'assistant', content } }], usage };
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

const OFFLINE = 'Fixes are not available right now. Your diagram is safe, and you can keep editing.';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('fix endpoint refusals', () => {
  it('passes the daily_budget refusal through unchanged and never calls the model', async () => {
    const { redis, asRedis } = fakeRedis({ get: async () => 100 });
    const openRouter = stubOpenRouter(200, reply(FIXED));

    const response = await createFixHandler({ guard: realGuard(asRedis), apiKey: 'test-key' })(fixRequest(BROKEN));

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: 'daily_budget',
      message: "Today's budget is used up, come back tomorrow.",
    });
    expect(openRouter).not.toHaveBeenCalled();
    expect(redis.incrbyfloat).not.toHaveBeenCalled();
  });

  it('passes the 503 through when Redis cannot be read and never calls the model', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { asRedis } = fakeRedis({
      get: async () => {
        throw new Error('connect ECONNREFUSED');
      },
    });
    const openRouter = stubOpenRouter(200, reply(FIXED));

    const response = await createFixHandler({ guard: realGuard(asRedis), apiKey: 'test-key' })(fixRequest(BROKEN));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: 'budget_unavailable',
      message: 'Spending limits cannot be checked right now. Try again in a minute.',
    });
    expect(openRouter).not.toHaveBeenCalled();
  });

  it('passes a rate_limited refusal through with its Retry-After header', async () => {
    const refusal = new Response(
      JSON.stringify({ error: 'rate_limited', message: 'Too many requests. Try again in a few minutes.' }),
      { status: 429, headers: { 'content-type': 'application/json', 'Retry-After': '120' } },
    );
    const record = vi.fn<FixGuard['record']>(async () => 0);
    const guard: FixGuard = { check: vi.fn<FixGuard['check']>(async () => ({ ok: false, response: refusal })), record };
    const openRouter = stubOpenRouter(200, reply(FIXED));

    const response = await createFixHandler({ guard, apiKey: 'test-key' })(fixRequest(BROKEN));

    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('120');
    expect(await response.json()).toEqual({
      error: 'rate_limited',
      message: 'Too many requests. Try again in a few minutes.',
    });
    expect(openRouter).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('rejects a request without code before checking the budget or calling the model', async () => {
    const guard = allowingGuard();
    const openRouter = stubOpenRouter(200, reply(FIXED));

    const response = await createFixHandler({ guard, apiKey: 'test-key' })(fixRequest({ errorMessage: 'x' }));

    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe('invalid_request');
    expect(guard.check).not.toHaveBeenCalled();
    expect(openRouter).not.toHaveBeenCalled();
  });

  it('rejects code over 20,000 characters and names the limit', async () => {
    const guard = allowingGuard();
    const openRouter = stubOpenRouter(200, reply(FIXED));

    const response = await createFixHandler({ guard, apiKey: 'test-key' })(
      fixRequest({ code: 'A'.repeat(MAX_CODE_CHARS + 1), errorMessage: 'x' }),
    );

    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe('Suggest a fix handles diagrams up to 20,000 characters.');
    expect(openRouter).not.toHaveBeenCalled();
  });
});

describe('fix endpoint against the OpenRouter API', () => {
  it('sends the diagram with a price ceiling equal to the price it counts, and returns the fix', async () => {
    const { redis, asRedis } = fakeRedis();
    const openRouter = stubOpenRouter(
      200,
      reply('```mermaid\n' + FIXED + '\n```', { prompt_tokens: 1200, completion_tokens: 1000 }),
    );

    const response = await createFixHandler({
      guard: { check: async () => ({ ok: true }), record: realGuard(asRedis).record },
      apiKey: 'test-key',
    })(fixRequest(BROKEN));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ code: FIXED });

    const [url, init] = openRouter.mock.lastCall ?? [];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test-key');
    const sent = JSON.parse(String(init?.body));
    expect(sent.model).toBe(MODEL);
    expect(sent.max_tokens).toBe(MAX_OUTPUT_TOKENS);
    expect(sent.messages[0].content).toContain(BROKEN.code);
    expect(sent.messages[0].content).toContain(BROKEN.errorMessage);
    const price = PRICES[MODEL]!;
    expect(sent.provider.max_price).toEqual({ prompt: price.inputPerM, completion: price.outputPerM });

    // 1200 input tokens at $1.50/M plus 1000 output tokens at $7.50/M.
    const spent = expect.closeTo(0.0093, 10);
    expect(redis.incrbyfloat.mock.calls).toEqual([
      ['spend:mermaid-studio:2026-09-25', spent],
      ['spend:all:2026-09-25', spent],
    ]);
  });

  it.each([
    ['an unknown key', 401, { error: { code: 401, message: 'User not found.' } }],
    ['a key at its daily limit', 402, { error: { code: 402, message: 'Key limit exceeded.' } }],
    ['a blocked key', 403, { error: { code: 403, message: 'Forbidden.' } }],
    ['a refusal inside a 200 reply', 200, { error: { code: 402, message: 'Insufficient credits.' } }],
  ])('answers that fixes are offline and logs the cause for %s', async (_case, status, body) => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    stubOpenRouter(status, body);
    const record = vi.fn<FixGuard['record']>(async () => 0);

    const response = await createFixHandler({ guard: allowingGuard(record), apiKey: 'test-key' })(fixRequest(BROKEN));

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'not_configured', message: OFFLINE });
    expect(String(logged.mock.lastCall)).toContain(body.error.message);
    expect(record).not.toHaveBeenCalled();
  });

  it.each([
    ['answers 503', async () => Response.json({ error: { code: 503, message: 'No provider.' } }, { status: 503 })],
    ['answers 200 with an error', async () => Response.json({ error: { code: 502, message: 'Provider failed.' } })],
    ['answers a web page', async () => new Response('<h1>Bad gateway</h1>', { status: 502 })],
    ['does not answer in time', () => Promise.reject(new DOMException('timed out', 'TimeoutError'))],
  ])('asks the visitor to try again when OpenRouter %s', async (_case, answer) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(answer));
    const record = vi.fn<FixGuard['record']>(async () => 0);

    const response = await createFixHandler({ guard: allowingGuard(record), apiKey: 'test-key' })(fixRequest(BROKEN));

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      error: 'upstream_failed',
      message: 'The fix service did not answer. Try again in a moment.',
    });
    expect(record).not.toHaveBeenCalled();
  });

  it('counts the spend even when no text comes back', async () => {
    const record = vi.fn<FixGuard['record']>(async () => 0);
    stubOpenRouter(200, reply(null, { prompt_tokens: 900, completion_tokens: MAX_OUTPUT_TOKENS }));

    const response = await createFixHandler({ guard: allowingGuard(record), apiKey: 'test-key' })(fixRequest(BROKEN));

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'empty_response', message: 'No fix came back. Try again.' });
    expect(record).toHaveBeenCalledWith({ model: MODEL, inputTokens: 900, outputTokens: MAX_OUTPUT_TOKENS });
  });

  it('counts the most a call can cost when the reply has no token counts', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const record = vi.fn<FixGuard['record']>(async () => 0);
    stubOpenRouter(200, reply(FIXED));

    const response = await createFixHandler({ guard: allowingGuard(record), apiKey: 'test-key' })(fixRequest(BROKEN));

    expect(response.status).toBe(200);
    const usage = record.mock.lastCall?.[0];
    expect(usage?.outputTokens).toBe(MAX_OUTPUT_TOKENS);
    expect(usage?.inputTokens).toBeGreaterThan(MAX_CODE_CHARS / 3);
  });
});

describe('api/generate configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ['the OpenRouter key', undefined],
    ['the spending caps', 'test-key'],
  ])('answers 503 and says editing still works without %s', async (_missing, openRouterKey) => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('OPENROUTER_API_KEY', openRouterKey);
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
