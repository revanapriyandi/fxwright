import { type ReactElement, useState } from 'react';

import type { Article, ArticleBlock } from '@/api/types';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

const FIRST = 8;

const MISSING = {
  '': '',
  refused: t(
    'This website does not let programs read its articles. Open the original to read it.',
  ),
  failed: t('The article could not be loaded. Open the original to read it.'),
  empty: t('The text could not be found on the page. Open the original to read it.'),
};

function Block({ block: { kind, text } }: { block: ArticleBlock }): ReactElement {
  if (kind === 'heading') return <h4 className="pt-2 text-base font-semibold">{text}</h4>;
  if (kind === 'item') {
    return (
      <p className="relative pl-4 before:absolute before:left-0 before:content-['•']">
        {text}
      </p>
    );
  }
  if (kind === 'code') {
    return (
      <pre className="rounded-lg bg-muted p-3 text-xs whitespace-pre-wrap">{text}</pre>
    );
  }
  return <p>{text}</p>;
}

/** The article in plain text, without the page around it. */
export function ArticleText({ article }: { article: Article }): ReactElement {
  const { blocks, missing, teaser } = article;
  const [isWhole, setWhole] = useState(false);
  const shown = isWhole ? blocks : blocks.slice(0, FIRST);
  return (
    <section aria-label={t('The article')} className="grid gap-3">
      <h3 className="text-sm font-semibold">{t('The article')}</h3>
      {missing && <Note tone="info">{MISSING[missing]}</Note>}
      {!blocks.length && teaser && (
        <p className="max-w-prose leading-relaxed">{teaser}</p>
      )}
      <div className="grid max-w-prose gap-3 text-sm leading-relaxed wrap-anywhere">
        {shown.map((block, i) => (
          <Block key={i} block={block} />
        ))}
      </div>
      {blocks.length > shown.length && (
        <Button
          size="sm"
          variant="outline"
          className="justify-self-start"
          onClick={() => setWhole(true)}
        >
          {t('Read the whole article')}
        </Button>
      )}
    </section>
  );
}
