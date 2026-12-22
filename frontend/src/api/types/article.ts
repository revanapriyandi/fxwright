// The JSON shapes of web/reader.py and data/news.py.
export interface Headline {
  time: number;
  title: string;
  source: string;
  link: string;
  /** What the feed itself tells about it. */
  teaser: string;
  /** How likely it moves prices today, according to Jev. Only for headlines. */
  chance?: number | null;
}

export interface ArticleBlock {
  kind: 'heading' | 'text' | 'item' | 'code';
  text: string;
}

export interface Article extends Headline {
  blocks: ArticleBlock[];
  /** Why there is no text. */
  missing: '' | 'refused' | 'failed' | 'empty';
}

export interface ArticleEffect {
  currency: string;
  direction: 'stronger' | 'weaker' | 'unclear';
  why: string;
}

export interface ArticleSummary {
  gist: string;
  points: string[];
  effects: ArticleEffect[];
  importance: 'high' | 'medium' | 'low';
  caution: string;
  time: number;
  /** Only the teaser of the feed could be read. */
  from_teaser: boolean;
}
