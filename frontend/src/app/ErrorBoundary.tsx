import { Component, type ReactNode } from 'react';

import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

interface State {
  error: Error | null;
}

/** A mistake in the interface shows a message instead of an empty screen. The bot goes on. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <main className="mx-auto grid max-w-lg gap-4 p-6 pt-[20vh]">
        <Note tone="bad">
          <b>{t('This page has a problem. The AI itself keeps running.')}</b>
          <code className="text-xs wrap-anywhere">{error.message}</code>
        </Note>
        <Button className="justify-self-start" onClick={() => location.reload()}>
          {t('Load it again')}
        </Button>
      </main>
    );
  }
}
