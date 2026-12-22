import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useEffect } from 'react';
import { useNavigate } from 'react-router';

import { useSettings } from '@/api/queries';
import { Loaded } from '@/components/Loaded';
import { useConnect } from '@/components/mt5/context';
import { t } from '@/lib/i18n';

import { Installer } from './Installer';

/** The installer: five steps from nothing to a running bot. */
export default function SetupPage(): ReactElement {
  const settings = useSettings();
  const { chosen } = useConnect();
  const navigate = useNavigate();
  const queries = useQueryClient();
  useEffect(() => {
    document.title = `${t('Setup')}, FXWright`;
  }, []);

  const leave = async (): Promise<void> => {
    await queries.invalidateQueries();
    await navigate('/');
  };
  return (
    <Loaded query={settings}>
      {(data) => (
        <Installer
          // An account found meanwhile fills the steps anew.
          key={chosen?.terminal.path ?? ''}
          settings={data}
          found={chosen}
          onDone={() => void leave()}
        />
      )}
    </Loaded>
  );
}
