// Point & Lift's provider: Claude Haiku vision through the Anthropic Messages API, called only from
// this worker with the key from its secret. The photo goes to the model and nowhere else: it is not
// stored, logged, or put in any error. Swappable: the route only needs askVision().
import Anthropic from '@anthropic-ai/sdk';
import type { Deps } from './env';
import { RECOGNIZE } from './limits';
import { ANSWER_SCHEMA, SYSTEM_PROMPT } from './visionPrompt';

export class VisionTimeout extends Error {}
export class VisionFailed extends Error {}

/**
 * The model's answer as parsed JSON (unchecked: the route checks it); null when it gave no usable
 * JSON (a refusal, a cut off or malformed reply: no guess). VisionTimeout after `timeoutMs`,
 * VisionFailed when the API call itself fails. The errors carry no message, so nothing leaks.
 */
export async function askVision(apiKey: string, imageB64: string, deps: Pick<Deps, 'fetch'>, timeoutMs: number = RECOGNIZE.timeoutMs): Promise<unknown> {
  // Everything explicit: no environment variable or profile can redirect or re-key the call.
  const client = new Anthropic({ apiKey, authToken: null, baseURL: 'https://api.anthropic.com', fetch: deps.fetch, maxRetries: 0, timeout: timeoutMs });
  const ctrl = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      ctrl.abort();
      reject(new VisionTimeout());
    }, timeoutMs);
  });
  try {
    const call = client.messages.create(
      {
        model: RECOGNIZE.model,
        max_tokens: RECOGNIZE.maxTokens,
        // Fast and cheap: a lookup, not a reasoning task (thinking off is allowed at low effort on Haiku 5.5).
        thinking: { type: 'disabled' },
        output_config: { effort: 'low', format: { type: 'json_schema', schema: ANSWER_SCHEMA } },
        // The catalog prompt never changes between scans: cached.
        system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imageB64 } },
              { type: 'text', text: 'Which machine from the list is this?' },
            ],
          },
        ],
      },
      { signal: ctrl.signal },
    );
    const msg = await Promise.race([call, deadline]);
    if (msg.stop_reason !== 'end_turn') return null;
    const text = msg.content.find((b) => b.type === 'text');
    if (!text || text.type !== 'text') return null;
    try {
      return JSON.parse(text.text) as unknown;
    } catch {
      return null;
    }
  } catch (e) {
    if (timedOut || e instanceof VisionTimeout || e instanceof Anthropic.APIConnectionTimeoutError) throw new VisionTimeout();
    throw new VisionFailed();
  } finally {
    clearTimeout(timer);
  }
}
