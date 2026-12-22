import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { lang } from '@/lib/i18n';

import { get, post } from './client';
import type { Article, ArticleSummary } from './types';

export const loadArticle = (link: string): Promise<Article> =>
  get<Article>(`article?link=${encodeURIComponent(link)}`);

export const useArticle = (link: string): UseQueryResult<Article> =>
  useQuery({
    queryKey: ['article', link],
    queryFn: () => loadArticle(link),
    staleTime: Infinity,
    retry: false,
  });

/** Written once per article and language, then kept by the server. */
export const useSummary = (
  link: string,
  enabled: boolean,
): UseQueryResult<ArticleSummary> =>
  useQuery({
    queryKey: ['summary', link, lang],
    queryFn: () => post<ArticleSummary>('article/summary', { link, language: lang }),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
    enabled,
  });
