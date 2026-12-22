import { Images } from 'lucide-react';
import type { ReactElement } from 'react';

import { usePictures } from '@/api/queries';
import type { Picture } from '@/api/types';
import { Loaded } from '@/components/Loaded';
import { Nothing } from '@/components/Nothing';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { formatMoment } from '@/lib/format';
import { t } from '@/lib/i18n';

const TRADE = /^\d{8}_\d{4}_(.+)$/; // 20261222_0700_EURUSD

function titleOf({ name }: Picture): string {
  const trade = TRADE.exec(name);
  if (trade) return t('Trade in {name}', { name: trade[1] });
  const [kind, ...rest] = name.split('_');
  const values = { name: rest.join('_') };
  return kind === 'learning'
    ? t('Learning result of {name}', values)
    : t('Outlook for {name}', values);
}

/** Opens in a large view, without leaving the page. */
function Card({ picture }: { picture: Picture }): ReactElement {
  const title = titleOf(picture);
  const image = (
    <img
      src={`${picture.url}?${Math.round(picture.time)}`}
      alt=""
      loading="lazy"
      width={1210}
      height={726}
      className="h-auto w-full rounded-lg bg-white"
    />
  );
  return (
    <li>
      <Dialog>
        <DialogTrigger className="grid w-full gap-1.5 rounded-lg border bg-card p-2 text-left text-xs transition-colors hover:border-input focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          {image}
          <b className="font-medium">{title}</b>
          <small className="text-xs text-muted-foreground">
            {formatMoment(picture.time)}
          </small>
        </DialogTrigger>
        <DialogContent className="sm:max-w-5xl" aria-describedby={undefined}>
          <DialogTitle>{title}</DialogTitle>
          {image}
        </DialogContent>
      </Dialog>
    </li>
  );
}

export function Pictures(): ReactElement {
  const pictures = usePictures();
  return (
    <Loaded query={pictures} size="h-96">
      {(items) =>
        items.length ? (
          <ul className="grid gap-2 overflow-auto p-2 [grid-template-columns:repeat(auto-fill,minmax(min(100%,15rem),1fr))]">
            {items.map((picture) => (
              <Card key={picture.url} picture={picture} />
            ))}
          </ul>
        ) : (
          <Nothing Icon={Images} title={t('No pictures yet')}>
            {t(
              'The AI draws a picture for every trade, every bar and every round of learning.',
            )}
          </Nothing>
        )
      }
    </Loaded>
  );
}
