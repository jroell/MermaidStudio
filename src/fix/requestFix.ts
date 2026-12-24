/** Why no fix came, in words for the visitor. */
export class FixError extends Error {
  constructor(
    message: string,
    /** Whether asking again can help. */
    readonly retry: boolean,
  ) {
    super(message);
    this.name = 'FixError';
  }
}

const NO_ANSWER = 'The fix service did not answer. Try again in a moment.';

/** Asks the server to repair the text. Rejects with a `FixError`, or when `signal` aborts. */
export async function requestFix(code: string, errorMessage: string, signal: AbortSignal): Promise<string> {
  let response: Response;
  try {
    response = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, errorMessage }),
      signal,
    });
  } catch {
    throw new FixError('The fix service could not be reached. Check your connection.', true);
  }

  const body: unknown = await response.json().catch(() => null);
  const answer = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  if (response.ok && typeof answer.code === 'string') return answer.code;

  if (response.ok || typeof answer.message !== 'string') throw new FixError(NO_ANSWER, true);
  // Below 500 the request itself was refused. `not_configured` means the service has no working key.
  throw new FixError(answer.message, response.status >= 500 && answer.error !== 'not_configured');
}
