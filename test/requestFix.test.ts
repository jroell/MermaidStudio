import { afterEach, describe, expect, it, vi } from 'vitest';

import { FixError, requestFix } from '../src/fix/requestFix';

const never = new AbortController().signal;

/** Answers every request the way the server or the network would. */
function serverAnswers(answer: () => Promise<Response>) {
  const fetchMock = vi.fn<typeof fetch>(answer);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const json = (status: number, body: unknown) => async () => Response.json(body, { status });

async function failure(): Promise<FixError> {
  const error = await requestFix('x', 'y', never).catch((cause: unknown) => cause);
  expect(error).toBeInstanceOf(FixError);
  return error as FixError;
}

afterEach(() => vi.unstubAllGlobals());

describe('asking for a fix', () => {
  it('sends the text and the error, and returns the fixed text', async () => {
    const fetchMock = serverAnswers(json(200, { code: 'flowchart TD\n  A --> B' }));

    await expect(requestFix('flowchart TD\n  A -->', 'Line 2: no target', never)).resolves.toBe(
      'flowchart TD\n  A --> B',
    );

    const [address, request] = fetchMock.mock.calls[0]!;
    expect([address, request?.method]).toEqual(['/api/generate', 'POST']);
    expect(JSON.parse(String(request?.body))).toEqual({
      code: 'flowchart TD\n  A -->',
      errorMessage: 'Line 2: no target',
    });
  });

  it.each([
    [429, 'daily_budget', "Today's budget is used up, come back tomorrow.", false],
    [429, 'rate_limited', 'Too many requests. Try again in a few minutes.', false],
    [400, 'invalid_request', 'Suggest a fix handles diagrams up to 20,000 characters.', false],
    [503, 'not_configured', 'Fixes are not available right now. Your diagram is safe.', false],
    [502, 'not_configured', 'Fixes are not available right now. Your diagram is safe.', false],
    [502, 'upstream_failed', 'The fix service did not answer. Try again in a moment.', true],
    [503, 'budget_unavailable', 'Spending limits cannot be checked right now. Try again in a minute.', true],
  ])('shows the server message for %i %s, and offers another try only when it can help', async (...row) => {
    const [status, error, message, retry] = row;
    serverAnswers(json(status, { error, message }));

    expect(await failure()).toMatchObject({ message, retry });
  });

  it.each([
    ['a page instead of an answer', async () => new Response('<html>Not found</html>', { status: 404 })],
    ['an answer without a diagram', json(200, { text: 'sorry' })],
  ])('says the service did not answer when it sends %s', async (_what, answer) => {
    serverAnswers(answer);

    expect(await failure()).toMatchObject({
      message: 'The fix service did not answer. Try again in a moment.',
      retry: true,
    });
  });

  it('names the connection when the request never got through', async () => {
    serverAnswers(() => Promise.reject(new TypeError('Failed to fetch')));

    expect(await failure()).toMatchObject({
      message: 'The fix service could not be reached. Check your connection.',
      retry: true,
    });
  });
});
