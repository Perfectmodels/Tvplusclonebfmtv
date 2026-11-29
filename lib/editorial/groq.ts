import 'server-only';
import { ApiError } from '../api/response';

type Message = { role: 'system' | 'user' | 'assistant'; content: string };

export function requireGroqKey() {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new ApiError('OpenAI doit être configuré par un administrateur.', 503, 'UNAVAILABLE');
  return key;
}

export async function completeGroq(key: string, messages: Message[], maxTokens: number, json = false): Promise<string> {
  const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4.1';
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(25_000),
    body: JSON.stringify({
      model,
      messages,
      max_completion_tokens: maxTokens,
      temperature: 0.3,
      ...(model.startsWith('openai/gpt-oss-') ? { reasoning_effort: 'low' } : {}),
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
  }).catch(() => {
    throw new ApiError('OpenAI ne répond pas. Réessayez dans un instant.', 503, 'UNAVAILABLE');
  });

  if (response.status === 429) throw new ApiError('Le quota du fournisseur OpenAI est temporairement atteint.', 429, 'RATE_LIMITED');
  if (!response.ok) throw new ApiError('OpenAI a refusé la demande. Contactez un administrateur si le problème persiste.', 503, 'UNAVAILABLE');

  const result = await response.json().catch(() => null);
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new ApiError('La réponse de OpenAI est vide. Essayez une nouvelle génération.', 502, 'UNAVAILABLE');
  }
  return content.trim();
}
