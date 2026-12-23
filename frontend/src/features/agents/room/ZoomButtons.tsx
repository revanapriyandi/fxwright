import { Minus, Plus, Scan } from 'lucide-react';
import type { ReactElement } from 'react';

import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

interface Props {
  onZoom: (factor: number) => void;
  onReset: () => void;
}

/** The wheel and two fingers do the same. */
export const ZoomButtons = ({ onZoom, onReset }: Props): ReactElement => (
  <div className="absolute top-3 right-3 z-20 grid overflow-hidden rounded-lg border bg-popover/85">
    {[
      { name: t('Closer'), Icon: Plus, act: () => onZoom(0.75) },
      { name: t('Further away'), Icon: Minus, act: () => onZoom(1.33) },
      { name: t('The whole room'), Icon: Scan, act: onReset },
    ].map(({ name, Icon, act }) => (
      <Button
        key={name}
        size="icon-sm"
        variant="ghost"
        className="rounded-none"
        aria-label={name}
        title={name}
        onClick={act}
      >
        <Icon />
      </Button>
    ))}
  </div>
);
