// Calls to the local API, with errors in the language of the interface.
import { t, tx } from '@/lib/i18n';

import type { AppState, FieldError } from './types';

interface ErrorBody {
  error?: string;
  fields?: FieldError[];
}

export class ApiError extends Error {
  readonly fields: FieldError[];

  constructor(
    readonly status: number,
    body: ErrorBody,
  ) {
    super(tx(body.error ?? `HTTP ${status}`));
    this.fields = body.fields ?? [];
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let answer: Response;
  try {
    answer = await fetch(`/api/${path}`, options);
  } catch {
    throw new ApiError(0, {
      error: t('The interface is not answering. Is FXWright still open?'),
    });
  }
  const body: unknown = await answer.json().catch(() => ({}));
  if (!answer.ok) throw new ApiError(answer.status, body as ErrorBody);
  return body as T;
}

export const get = <T>(path: string): Promise<T> => request<T>(path);

export const post = <T>(path: string, body: Blob | object = {}): Promise<T> =>
  request<T>(path, {
    method: 'POST',
    // The server refuses changes without this header, which other websites cannot send.
    headers: { 'X-FXWright': '1', 'Content-Type': 'application/json' },
    body: body instanceof Blob ? body : JSON.stringify(body),
  });

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** Start a job and wait for its result. Throws with the job's own error. */
export async function runJob<T>(name: string, options: object = {}): Promise<T> {
  await post('jobs', { name, ...options });
  for (;;) {
    await sleep(700);
    const job = (await get<AppState>('state')).jobs[name];
    if (!job || job.running) continue;
    if (!job.ok) throw new Error(tx(job.error || 'It failed without a message.'));
    return job.result as T;
  }
}

/** Stop the bot and wait until it is gone. */
export async function stopBot(): Promise<void> {
  await post('bot', { action: 'stop' });
  for (let attempt = 0; attempt < 120; attempt++) {
    await sleep(1000);
    const bot = (await get<AppState>('state')).status?.bot;
    if (bot && !bot.running && !bot.starting) return;
  }
  throw new Error(t('The AI did not stop in time. Try again in a minute.'));
}

export async function restartBot(): Promise<void> {
  await stopBot();
  await post('bot', { action: 'start' });
}
