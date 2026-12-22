import { BookOpen, Bot, ExternalLink, Newspaper } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import { useHeadlines, useLibrary } from '@/api/desk';
import { PanelBar, PanelBody } from '@/components/desk/PanelBar';
import type { Headline } from '@/api/types';
import { useAskAgent } from '@/components/agent/ask';
import { useOpenArticle } from '@/components/article/useOpenArticle';
import { Choice } from '@/components/Choice';
import { Loaded } from '@/components/Loaded';
import { Nothing } from '@/components/Nothing';
import { useStatus } from '@/components/status';
import { DataTable } from '@/components/table/DataTable';
import type { Column } from '@/components/table/types';
import { formatMoment } from '@/lib/format';
import { t } from '@/lib/i18n';
import { markHeadline } from '@/lib/marks';
import { siteOf } from '@/lib/site';

const openOriginal = ({ link }: Headline): void => {
  window.open(link, '_blank', 'noopener,noreferrer');
};

const site = ({ source }: Headline): string => siteOf(source);

const COLUMNS: Column<Headline>[] = [
  { title: t('Time'), cell: ({ time }) => formatMoment(time), sortBy: (x) => x.time },
  { title: t('Headline'), wide: true, cell: ({ title }) => title },
  { from: 'lg', title: t('Source'), cell: site, sortBy: site },
];

function List({
  items,
  mark,
}: {
  items: Headline[];
  mark?: (one: Headline) => ReturnType<typeof markHeadline>;
}) {
  const read = useOpenArticle();
  const ask = useAskAgent();
  return (
    <DataTable
      caption={t('Headlines')}
      columns={COLUMNS}
      rows={items}
      rowKey={({ title, source }) => source + title}
      onOpen={read}
      mark={mark}
      rowMenu={(one) => [
        { text: t('Read it here'), Icon: BookOpen, run: () => read(one) },
        {
          text: t('Ask the AI agent about it'),
          Icon: Bot,
          run: () =>
            ask(t('What does this mean for my markets? {title}', { title: one.title })),
        },
        {
          text: t('Open the original in a new tab'),
          Icon: ExternalLink,
          run: () => openOriginal(one),
        },
      ]}
    />
  ) satisfies ReactElement;
}

type View = 'all' | 'mine';
const VIEWS: [View, string][] = [
  ['all', t('All')],
  ['mine', t('My markets')],
];

/** The latest headlines. The ones about a currency of the bot are marked. */
export function HeadlinesPanel(): ReactElement {
  const headlines = useHeadlines();
  const { markets } = useStatus();
  const [view, setView] = useState<View>('all');
  const symbols = markets.map(({ symbol }) => symbol);
  const mark = (one: Headline) => markHeadline(one, symbols);
  return (
    <Loaded query={headlines}>
      {(items) =>
        items.length ? (
          <PanelBody
            bar={
              <PanelBar>
                <Choice
                  label={t('Headlines')}
                  options={VIEWS}
                  value={view}
                  onPick={setView}
                />
              </PanelBar>
            }
          >
            <List items={view === 'all' ? items : items.filter(mark)} mark={mark} />
          </PanelBody>
        ) : (
          <Nothing Icon={Newspaper} title={t('No headlines right now')} />
        )
      }
    </Loaded>
  );
}

function Library({ name }: { name: 'articles' | 'code' }): ReactElement {
  const items = useLibrary(name);
  return <Loaded query={items}>{(list) => <List items={list} />}</Loaded>;
}

export const ArticlesPanel = (): ReactElement => <Library name="articles" />;
export const CodePanel = (): ReactElement => <Library name="code" />;
