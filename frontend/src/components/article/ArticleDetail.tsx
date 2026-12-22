import type { ReactElement } from 'react';

import { useArticle } from '@/api/articles';
import type { Headline } from '@/api/types';
import { Loaded } from '@/components/Loaded';

import { ArticleActions } from './ArticleActions';
import { ArticleSummary } from './ArticleSummary';
import { ArticleText } from './ArticleText';

/** The short version first, then the article itself, always with the way to the original. */
export function ArticleDetail({ headline }: { headline: Headline }): ReactElement {
  const article = useArticle(headline.link);
  return (
    <div className="grid gap-4">
      <ArticleActions headline={headline} />
      <Loaded query={article} size="h-64">
        {(found) => (
          <>
            <ArticleSummary article={found} />
            <ArticleText article={found} />
          </>
        )}
      </Loaded>
    </div>
  );
}
