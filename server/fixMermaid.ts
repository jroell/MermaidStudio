import { ApiError, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import { costUsd, type Prices, type Usage } from 'spend-guard';

// gemini-3.8-flash is a stable model. Its Standard paid rate is $0.75 input and $3.75 output per 1M
// tokens through 2026-12-31, then $1.50 and $7.50, with thinking tokens billed as output
// (https://ai.google.dev/gemini-api/docs/pricing, checked 2026-12-24). PRICES holds the later rate so
// the spend cap stays correct after the change.
export const MODEL = 'gemini-3.8-flash';
export const PRICES: Prices = { [MODEL]: { inputPerM: 1.5, outputPerM: 7.5 } };

export const MAX_CODE_CHARS = 20_000;
const MAX_ERROR_CHARS = 2_000;
// Thinking tokens count toward this limit and bill at the output rate.
export const MAX_OUTPUT_TOKENS = 16_384;

// Upper bound for one call: prompt text at the input limits, counted generously at one token
// per 3 characters, plus a full output budget.
const PROMPT_TEMPLATE_CHARS = 1_000;
const WORST_CASE_INPUT_TOKENS = Math.ceil((MAX_CODE_CHARS + MAX_ERROR_CHARS + PROMPT_TEMPLATE_CHARS) / 3);
const ESTIMATED_MAX_USD = costUsd(PRICES, {
  model: MODEL,
  inputTokens: WORST_CASE_INPUT_TOKENS,
  outputTokens: MAX_OUTPUT_TOKENS,
});

/** The part of the @google/genai client this endpoint uses, so tests can pass a fake. */
export type GeminiClient = {
  models: {
    generateContent(
      params: GenerateContentParameters,
    ): Promise<Pick<GenerateContentResponse, 'text' | 'usageMetadata'>>;
  };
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

export function createFixHandler({ guard, gemini }: { guard: FixGuard; gemini: GeminiClient }) {
  return async function handleFix(request: Request): Promise<Response> {
    const input = await readInput(request);
    if ('invalid' in input) return errorResponse(400, 'invalid_request', input.invalid);

    const gate = await guard.check(request, { estimatedUsd: ESTIMATED_MAX_USD });
    if (!gate.ok) return gate.response;

    let result: Awaited<ReturnType<GeminiClient['models']['generateContent']>>;
    try {
      result = await gemini.models.generateContent({
        model: MODEL,
        contents: buildPrompt(input),
        // No temperature: Gemini 3.5 Flash and later deprecate the sampling settings.
        config: { maxOutputTokens: MAX_OUTPUT_TOKENS },
      });
    } catch (cause) {
      if (isRejectedKey(cause)) {
        console.error(`fix: Gemini rejected GEMINI_API_KEY (HTTP ${cause.status}). Set a working key.`, cause);
        return errorResponse(502, 'not_configured', FIXES_OFFLINE_MESSAGE);
      }
      console.error('fix: Gemini request failed', cause);
      return errorResponse(502, 'upstream_failed', 'The fix service did not answer. Try again in a moment.');
    }

    await recordUsage(guard, result.usageMetadata);

    const text = result.text?.trim();
    if (!text) {
      return errorResponse(502, 'empty_response', 'No fix came back. Try again.');
    }
    return Response.json({ code: cleanFixedCode(text) });
  };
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

// An unknown or expired key answers 400 with the reason API_KEY_INVALID. A blocked one answers 401 or 403.
function isRejectedKey(cause: unknown): cause is ApiError {
  if (!(cause instanceof ApiError)) return false;
  return cause.status === 401 || cause.status === 403 || cause.message.includes('API_KEY_INVALID');
}

async function recordUsage(guard: FixGuard, usage: GenerateContentResponse['usageMetadata']): Promise<void> {
  let tokens: Omit<Usage, 'model'>;
  if (usage?.promptTokenCount === undefined) {
    console.error('fix: Gemini response had no usage metadata, recording the worst-case estimate');
    tokens = { inputTokens: WORST_CASE_INPUT_TOKENS, outputTokens: MAX_OUTPUT_TOKENS };
  } else {
    tokens = {
      inputTokens: usage.promptTokenCount,
      outputTokens: (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0),
    };
  }
  try {
    await guard.record({ model: MODEL, ...tokens });
  } catch (cause) {
    // The call is already paid for, so return the result. Later checks fail closed while Redis is down.
    console.error('fix: could not record spend for a completed Gemini call', { tokens, cause });
  }
}

function errorResponse(status: number, error: string, message: string): Response {
  return Response.json({ error, message }, { status });
}
