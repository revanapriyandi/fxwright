import { X } from 'lucide-react';
import type { ReactElement } from 'react';

import { LanguageMenu } from '@/components/LanguageMenu';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { Stepper } from './Stepper';
import { STEPS } from './steps';

interface Props {
  index: number;
  onGo: (to: number) => void;
  onLeave?: () => void;
}

export const TopBar = ({ index, onGo, onLeave }: Props): ReactElement => (
  <header className="sticky top-0 z-10 border-b bg-background">
    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 md:px-8">
      <p className="flex items-center gap-2.5 text-base font-semibold">
        <Logo className="size-8" /> <span className="max-sm:sr-only">FXWright</span>
      </p>
      <Stepper steps={STEPS} current={index} onGo={onGo} />
      <span className="flex items-center">
        <LanguageMenu />
        {onLeave && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('Leave setup')}
            onClick={onLeave}
          >
            <X />
          </Button>
        )}
      </span>
    </div>
  </header>
);
