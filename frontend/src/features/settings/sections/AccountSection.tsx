import { LogIn, Plug, Wallet } from 'lucide-react';
import type { ReactElement } from 'react';
import { Link } from 'react-router';

import { DraftField } from '@/components/forms/DraftField';
import {
  MT5_LOGIN,
  PRACTICE_BALANCE,
  TERMINAL_PATH,
} from '@/components/forms/fields/broker';
import type { Field } from '@/components/forms/types';
import { useConnect } from '@/components/mt5/context';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { FieldGroup } from '../FieldGroup';
import { Group } from '../Group';
import type { SectionProps } from '../types';

const KIND: Field = {
  path: 'broker.type',
  label: t('Trade with'),
  kind: 'select',
  options: [
    ['practice', t('Generated prices, for practice')],
    ['mt5', 'MetaTrader 5'],
  ],
};

const MODE: Field = {
  path: 'mode',
  label: t('Kind of account'),
  help: t('The AI refuses to run when the account in MetaTrader 5 is of the other kind.'),
  kind: 'select',
  options: [
    ['demo', t('Demo, play money')],
    ['live', t('Real money')],
  ],
};

export function AccountSection({ draft }: SectionProps): ReactElement {
  const practice = draft.get('broker.type') === 'practice';
  const { open } = useConnect();
  const again = (
    <span className="flex flex-wrap gap-2">
      <Button size="sm" onClick={open}>
        <Plug /> {t('Find MetaTrader 5')}
      </Button>
      <Button asChild variant="outline" size="sm">
        <Link to="/setup">{t('Go through the setup again')}</Link>
      </Button>
    </span>
  );
  return (
    <>
      <Group title={t('Account')} Icon={Wallet} action={again}>
        <DraftField draft={draft} field={KIND} />
        <DraftField draft={draft} field={practice ? PRACTICE_BALANCE : MODE} />
        {!practice && draft.get('mode') === 'live' && (
          <Note tone="warn">
            {t(
              'Some countries restrict trading robots. In Indonesia, ask your broker whether it accepts your own robot first.',
            )}
          </Note>
        )}
      </Group>
      {!practice && (
        <FieldGroup
          title={t('Log in by itself')}
          Icon={LogIn}
          hint={t(
            'Leave these empty to use the account that is already open in MetaTrader 5.',
          )}
          draft={draft}
          fields={[...MT5_LOGIN, TERMINAL_PATH]}
        />
      )}
    </>
  );
}
