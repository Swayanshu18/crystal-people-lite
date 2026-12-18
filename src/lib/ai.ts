import type { CoachRequest, CoachResponse, DigestRequest, DigestResponse } from '../../shared/types';

export class AiUnavailable extends Error {}

let statusPromise: Promise<{ configured: boolean; model: string | null }> | null = null;

/** Whether the server has an AI key. Cached for the session. */
export function aiStatus() {
  statusPromise ??= fetch('/api/ai')
    .then((r) => (r.ok ? r.json() : { configured: false, model: null }))
    .catch(() => ({ configured: false, model: null }));
  return statusPromise;
}

async function post<T>(body: CoachRequest | DigestRequest): Promise<T> {
  let res: Response;
  try {
    res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new AiUnavailable('Could not reach the AI service.');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 503) throw new AiUnavailable(data.error ?? 'AI is not configured.');
  if (!res.ok) throw new Error(data.error ?? `AI request failed (${res.status})`);
  return data as T;
}

export const coachReview = (req: Omit<CoachRequest, 'task'>) => post<CoachResponse>({ task: 'coach', ...req });
export const growthDigest = (req: Omit<DigestRequest, 'task'>) => post<DigestResponse>({ task: 'digest', ...req });
