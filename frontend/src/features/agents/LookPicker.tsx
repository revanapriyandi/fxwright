import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type ReactElement, useEffect, useRef } from 'react';

import type { AgentRole } from '@/api/types/team';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { lookOf, LOOKS } from './room/looks';
import type { Preview } from './room/preview';

interface Props {
  role: AgentRole;
  look: number;
  onPick: (look: number) => void;
}

/** The robot that stands for the agent in the meeting room, moving as it will there. */
export function LookPicker({ role, look, onPick }: Props): ReactElement {
  const host = useRef<HTMLDivElement>(null);
  const preview = useRef<Preview | null>(null);
  const shown = lookOf(role, look, 0);
  const latest = useRef(shown);
  const number = LOOKS.indexOf(shown) + 1;
  const step = (by: number): void =>
    onPick(((number - 1 + by + LOOKS.length) % LOOKS.length) + 1);

  useEffect(() => {
    let isGone = false;
    import('./room/preview')
      .then(({ createPreview }) => {
        if (isGone || !host.current) return;
        preview.current = createPreview(host.current);
        preview.current.show(latest.current);
      })
      .catch(() => undefined); // without 3D the arrows still work
    return () => {
      isGone = true;
      preview.current?.dispose();
      preview.current = null;
    };
  }, []);

  useEffect(() => {
    latest.current = shown;
    preview.current?.show(shown);
  }, [shown]);

  return (
    <div
      role="group"
      aria-label={t('Look')}
      className="flex items-center justify-center gap-2 rounded-xl border bg-background p-2"
    >
      <Button
        size="icon"
        variant="ghost"
        aria-label={t('Previous look')}
        onClick={() => step(-1)}
      >
        <ChevronLeft />
      </Button>
      <div className="grid justify-items-center">
        <div ref={host} className="relative h-44 w-52" />
        <span role="status" className="text-xs text-muted-foreground tabular-nums">
          {t('Look {n} of {all}', { n: number, all: LOOKS.length })}
        </span>
      </div>
      <Button
        size="icon"
        variant="ghost"
        aria-label={t('Next look')}
        onClick={() => step(1)}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}
