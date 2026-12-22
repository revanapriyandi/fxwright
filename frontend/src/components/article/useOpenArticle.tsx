import { Suspense } from 'react';

import type { Headline } from '@/api/types';
import { useDetail } from '@/components/detail/context';
import { Placeholder } from '@/components/Placeholder';
import { formatMoment } from '@/lib/format';
import { later } from '@/lib/later';
import { siteOf } from '@/lib/site';

const ArticleDetail = later(() => import('./ArticleDetail'), 'ArticleDetail');

/** Opens an article in a window of the interface instead of a new tab. */
export function useOpenArticle(): (headline: Headline) => void {
  const show = useDetail();
  return (headline) =>
    show({
      title: headline.title,
      about: `${siteOf(headline.source)}, ${formatMoment(headline.time)}`,
      body: (
        <Suspense fallback={<Placeholder />}>
          <ArticleDetail headline={headline} />
        </Suspense>
      ),
    });
}
