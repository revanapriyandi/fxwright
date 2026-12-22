import type { ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router';

import type { Settings } from '@/api/types';
import { useDraft } from '@/components/forms/useDraft';

import { SaveBar } from './SaveBar';
import { SectionNav } from './SectionNav';
import { SECTIONS } from './sections';

export function SettingsForm({ settings }: { settings: Settings }): ReactElement {
  // One draft for all sections, so moving between them loses nothing.
  const draft = useDraft(settings);
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <SectionNav />
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2">
        <form
          noValidate
          // Two columns of blocks on a wide screen, so a whole section is in sight.
          className="gap-2 2xl:columns-2"
          onSubmit={(event) => event.preventDefault()}
        >
          <Routes>
            {SECTIONS.map(({ path, View }) => (
              <Route
                key={path}
                path={`${path}/*`}
                element={<View draft={draft} settings={settings} />}
              />
            ))}
            <Route
              path="*"
              element={<Navigate to={`/settings/${SECTIONS[0].path}`} replace />}
            />
          </Routes>
        </form>
        <SaveBar draft={draft} settings={settings} />
      </div>
    </div>
  );
}
