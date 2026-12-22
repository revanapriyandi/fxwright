import { MessageCircleQuestion } from 'lucide-react';
import type { ReactElement } from 'react';

import { useDetail } from '@/components/detail/context';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { Insight, type InsightAbout } from './Insight';

interface Props {
  title: string;
  /** Called on the click, so that the facts are the ones on the screen at that moment. */
  about: () => InsightAbout;
}

/** Asks the AI about a whole page. */
export function InsightButton({ title, about }: Props): ReactElement {
  const show = useDetail();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => show({ title, body: <Insight about={about()} isOpen /> })}
    >
      <MessageCircleQuestion /> {t('Explain')}
    </Button>
  );
}
