import { Server } from 'lucide-react';
import type { ReactElement } from 'react';

import { cn } from '@/lib/utils';

const FILES = import.meta.glob<string>('../../assets/logos/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});
const LOGOS = Object.fromEntries(
  Object.entries(FILES).map(([file, url]) => [file.replace(/^.*\/|\.svg$/g, ''), url]),
);
/** These logos are plain black, so they take the colour of the text around them. */
const PLAIN = new Set(['openai', 'xai', 'groq', 'ollama', 'typesafe', 'vercel']);

/** The logo of an AI provider. Decoration only: the name always stands beside it. */
export function AiLogo({
  id,
  className,
}: {
  id: string;
  className?: string;
}): ReactElement {
  const url = LOGOS[id];
  if (!url) return <Server aria-hidden className={cn('size-5', className)} />;
  if (!PLAIN.has(id)) {
    return <img src={url} alt="" className={cn('size-5 object-contain', className)} />;
  }
  const mask = `url("${url}") center / contain no-repeat`;
  return (
    <span
      aria-hidden
      className={cn('inline-block size-5 bg-foreground', className)}
      style={{ mask, WebkitMask: mask }}
    />
  );
}
