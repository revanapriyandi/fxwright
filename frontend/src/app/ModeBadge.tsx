import { Plug } from 'lucide-react';
import { type ReactElement, Suspense, useState } from 'react';
import { Link } from 'react-router';

import { useConnect } from '@/components/mt5/context';
import { Placeholder } from '@/components/Placeholder';
import { useStatus } from '@/components/status';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { t } from '@/lib/i18n';
import { later } from '@/lib/later';
import { cn } from '@/lib/utils';

const CompanyPanel = later(
  () => import('@/components/panels/CompanyPanel'),
  'CompanyPanel',
);

/** Which money is at stake must never be in doubt. A click tells more about the account. */
export function ModeBadge(): ReactElement {
  const { practice, mode, beat } = useStatus();
  const { open: connect } = useConnect();
  const [open, setOpen] = useState(false);
  if (practice) {
    return (
      <Button variant="outline" size="sm" onClick={connect}>
        <Plug /> {t('Practice')}
        <span className="hidden text-primary xl:inline">{t('Connect MetaTrader 5')}</span>
      </Button>
    );
  }
  const isLive = mode === 'live';
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(isLive && 'border-down text-down')}
        >
          {isLive ? t('Real money') : t('Demo')}
          <span className="hidden font-normal text-muted-foreground xl:inline">
            {beat.server} {beat.login}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={t('Account')}
        className="max-h-[80dvh] w-[min(34rem,94vw)] overflow-y-auto p-3"
      >
        <Suspense fallback={<Placeholder />}>
          <CompanyPanel />
        </Suspense>
        <Button variant="outline" size="sm" asChild>
          <Link to="/settings/account" onClick={() => setOpen(false)}>
            {t('Change the account')}
          </Link>
        </Button>
      </PopoverContent>
    </Popover>
  );
}
