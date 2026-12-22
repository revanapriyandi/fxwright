import { TextQuote } from 'lucide-react';
import type { ReactElement } from 'react';

import { useSummary } from '@/api/articles';
import { useAgent } from '@/api/desk';
import type { Article } from '@/api/types';
import { QuickConnect } from '@/components/ai/QuickConnect';
import { useDetail } from '@/components/detail/context';
import { Loading } from '@/components/Loading';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { SummaryBody } from './SummaryBody';

/** What the AI makes of the article. */
export function ArticleSummary({ article }: { article: Article }): ReactElement | null {
  const agent = useAgent(true);
  const show = useDetail();
  const hasAccess = Boolean(agent.data?.ready);
  const hasText = article.blocks.length > 0 || Boolean(article.teaser);
  const { data, error, refetch } = useSummary(article.link, hasAccess && hasText);
  if (!agent.data || !hasText) return null;
  return (
    <section
      aria-label={t('Summary by the AI')}
      aria-live="polite"
      className="grid gap-3 rounded-xl border border-primary/40 bg-card p-4"
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <TextQuote aria-hidden className="size-4 text-primary" />
        {t('Summary by the AI')}
      </h3>
      {!hasAccess && <QuickConnect onLeave={() => show(null)} />}
      {hasAccess && !data && !error && <Loading text={t('The AI is reading')} />}
      {error && (
        <Note tone="bad">
          {error.message}
          <Button
            size="xs"
            variant="outline"
            className="justify-self-start"
            onClick={() => void refetch()}
          >
            {t('Try again')}
          </Button>
        </Note>
      )}
      {data && <SummaryBody summary={data} time={article.time} />}
    </section>
  );
}
