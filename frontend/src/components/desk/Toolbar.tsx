import { Maximize2, Minimize2 } from 'lucide-react';
import type { ReactElement } from 'react';
import { TabsetMaximizeButton } from 'react-resizable-panels';

import { MoreButton } from '@/components/menu/MoreButton';
import type { Menu } from '@/components/menu/types';
import { t } from '@/lib/i18n';

import { MAXIMIZE_LOOK } from './look';

/** The buttons at the right end of every panel. */
export const Toolbar = ({
  name,
  menu,
}: {
  name: string;
  menu: () => Menu;
}): ReactElement => (
  <>
    <MoreButton label={t('Arrange {name}', { name })} menu={menu} />
    <TabsetMaximizeButton
      aria-label={t('Fill the desk')}
      title={({ isMaximized }) =>
        isMaximized ? t('Restore the size') : t('Fill the desk')
      }
      className={MAXIMIZE_LOOK}
    >
      {({ isMaximized }) =>
        isMaximized ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />
      }
    </TabsetMaximizeButton>
  </>
);
