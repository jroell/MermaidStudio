import { costUsd, type Prices, type Usage } from 'spend-guard';

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';

// The newest Gemini Flash model. PRICES holds its list price per 1M tokens on OpenRouter (checked
// 2026-12-24). Thinking tokens bill as output. Every request also sends these numbers as the highest
// price to accept, so a dearer model is refused instead of being counted too low.
export const MODEL = '~google/gemini-flash-latest';
const PRICE = { inputPerM: 1.5, outputPerM: 7.5 };
export const PRICES: Prices = { [MODEL]: PRICE };

export const MAX_CODE_CHARS = 20_000;
const MAX_ERROR_CHARS = 2_000;
// Thinking tokens count toward this limit and bill at the output rate.
export const MAX_OUTPUT_TOKENS = 16_384;
// Below the 120 seconds vercel.json gives the function, so the visitor always gets an answer.
const TIMEOUT_MS = 100_000;

// Upper bound for one call: prompt text at the input limits, counted generously at one token
// per 3 characters, plus a full output budget.
const PROMPT_TEMPLATE_CHARS = 1_000;
const WORST_CASE_INPUT_TOKENS = Math.ceil((MAX_CODE_CHARS + MAX_ERROR_CHARS + PROMPT_TEMPLATE_CHARS) / 3);
const ESTIMATED_MAX_USD = costUsd(PRICES, {
  model: MODEL,
  inputTokens: WORST_CASE_INPUT_TOKENS,
  outputTokens: MAX_OUTPUT_TOKENS,
});

/** The part of an OpenRouter reply this endpoint reads. */
type Completion = {
  choices?: { message?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  error?: { code?: number; message?: string };
};

/** What a visitor reads when the key is missing or rejected. */
export const FIXES_OFFLINE_MESSAGE =
  'Fixes are not available right now. Your diagram is safe, and you can keep editing.';

/** The part of a spend-guard instance this endpoint uses. */
export type FixGuard = {
  check(req: Request, o: { estimatedUsd: number }): Promise<{ ok: true } | { ok: false; response: Response }>;
  record(u: Usage): Promise<number>;
};

type FixInput = { code: string; errorMessage: string };

function buildPrompt({ code, errorMessage }: FixInput): string {
  return `
    You are an expert Mermaid.js diagram developer.
    The user has provided Mermaid code that is failing to render.
    
    Error Message: "${errorMessage}"
    
    Broken Code:
    \`\`\`mermaid
    ${code}
    \`\`\`
    
    Task:
    1. Analyze the syntax error.
    2. Fix the code so it renders correctly while preserving the original intent.
    3. Return ONLY the corrected Mermaid code. Do not wrap it in markdown code blocks (no \`\`\`). Do not add explanations. Just the raw code string.
  `;
}

/** Strips a markdown fence if the model added one despite the instructions. */
function cleanFixedCode(text: string): string {
  return text
    .replace(/^```mermaid\n/, '')
    .replace(/^```\n/, '')
    .replace(/\n```$/, '');
}

export function createFixHandler({ guard, apiKey }: { guard: FixGuard; apiKey: string }) {
  return async function handleFix(request: Request): Promise<Response> {
    const input = await readInput(request);
    if ('invalid' in input) return errorResponse(400, 'invalid_request', input.invalid);

    const gate = await guard.check(request, { estimatedUsd: ESTIMATED_MAX_USD });
    if (!gate.ok) return gate.response;

    let completion: Completion;
    try {
      completion = await complete(buildPrompt(input), apiKey);
    } catch (cause) {
      if (cause instanceof RefusedKey) {
        console.error('fix: OpenRouter refused OPENROUTER_API_KEY. Check the key, its limit and the balance.', cause);
        return errorResponse(502, 'not_configured', FIXES_OFFLINE_MESSAGE);
      }
      console.error('fix: OpenRouter request failed', cause);
      return errorResponse(502, 'upstream_failed', 'The fix service did not answer. Try again in a moment.');
    }

    await recordUsage(guard, completion.usage);

    const text = completion.choices?.[0]?.message?.content?.trim();
    if (!text) {
      return errorResponse(502, 'empty_response', 'No fix came back. Try again.');
    }
    return Response.json({ code: cleanFixedCode(text) });
  };
}

/** The key is unknown or blocked, its daily limit is reached, or the account has no credit left. */
class RefusedKey extends Error {}

async function complete(prompt: string, apiKey: string): Promise<Completion> {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: MAX_OUTPUT_TOKENS,
      reasoning: { effort: 'low' },
      provider: { max_price: { prompt: PRICE.inputPerM, completion: PRICE.outputPerM } },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await response.json().catch(() => ({}))) as Completion;
  // A model that fails after it started answers 200 with an error in the body.
  if (response.ok && !body.error) return body;
  const status = response.ok ? body.error?.code : response.status;
  const reason = `HTTP ${status}: ${body.error?.message ?? 'no message'}`;
  throw status === 401 || status === 402 || status === 403 ? new RefusedKey(reason) : new Error(reason);
}

async function readInput(request: Request): Promise<FixInput | { invalid: string }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { invalid: 'Send a JSON body with code and errorMessage strings.' };
  }
  if (typeof body !== 'object' || body === null) {
    return { invalid: 'Send a JSON body with code and errorMessage strings.' };
  }
  const { code, errorMessage } = body as Record<string, unknown>;
  if (typeof code !== 'string' || typeof errorMessage !== 'string') {
    return { invalid: 'Send a JSON body with code and errorMessage strings.' };
  }
  if (!code.trim()) return { invalid: 'There is no diagram code to fix.' };
  if (code.length > MAX_CODE_CHARS) {
    return { invalid: `Suggest a fix handles diagrams up to ${MAX_CODE_CHARS.toLocaleString('en-US')} characters.` };
  }
  return { code, errorMessage: errorMessage.slice(0, MAX_ERROR_CHARS) };
}

async function recordUsage(guard: FixGuard, usage: Completion['usage']): Promise<void> {
  let tokens: Omit<Usage, 'model'>;
  if (usage?.prompt_tokens === undefined || usage.completion_tokens === undefined) {
    console.error('fix: the reply had no token counts, recording the worst-case estimate');
    tokens = { inputTokens: WORST_CASE_INPUT_TOKENS, outputTokens: MAX_OUTPUT_TOKENS };
  } else {
    tokens = { inputTokens: usage.prompt_tokens, outputTokens: usage.completion_tokens };
  }
  try {
    await guard.record({ model: MODEL, ...tokens });
  } catch (cause) {
    // The call is already paid for, so return the result. Later checks fail closed while Redis is down.
    console.error('fix: could not record spend for a completed call', { tokens, cause });
  }
}

function errorResponse(status: number, error: string, message: string): Response {
  return Response.json({ error, message }, { status });
}
