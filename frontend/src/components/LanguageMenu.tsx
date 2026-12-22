import { Languages } from 'lucide-react';
import type { ReactElement } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { type Lang, lang, LANGUAGES, setLang, t } from '@/lib/i18n';

export const LanguageMenu = (): ReactElement => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="icon" aria-label={t('Language')}>
        <Languages />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuRadioGroup
        value={lang}
        onValueChange={(next) => setLang(next as Lang)}
      >
        {LANGUAGES.map(([id, name]) => (
          <DropdownMenuRadioItem key={id} value={id} lang={id}>
            {name}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>
);
