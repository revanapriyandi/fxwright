import { Bot, Copy, ExternalLink } from 'lucide-react';
import type { ReactElement } from 'react';
import { toast } from 'sonner';

import type { Headline } from '@/api/types';
import { useAskAgent } from '@/components/agent/ask';
import { useDetail } from '@/components/detail/context';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';
import { siteOf } from '@/lib/site';

export function ArticleActions({ headline }: { headline: Headline }): ReactElement {
  const { link, title } = headline;
  const ask = useAskAgent();
  const show = useDetail();
  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(link);
    toast.success(t('Link copied'));
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild size="sm">
        <a href={link} target="_blank" rel="noopener noreferrer">
          <ExternalLink /> {t('Open the original at {site}', { site: siteOf(link) })}
        </a>
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          show(null); // the agent answers beside the page, not behind a window
          ask(
            t(
              'Read this article and tell me what it means for my markets: {title} ({link})',
              {
                title,
                link,
              },
            ),
          );
        }}
      >
        <Bot /> {t('Ask the AI agent about it')}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => void copy()}>
        <Copy /> {t('Copy the link')}
      </Button>
    </div>
  );
}
