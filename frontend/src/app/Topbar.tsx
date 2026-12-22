import { Bot, Keyboard, Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import type { ReactElement } from 'react';

import { BotMenu } from '@/components/bot/BotMenu';
import { LanguageMenu } from '@/components/LanguageMenu';
import { Logo } from '@/components/Logo';
import { agentOpen } from '@/components/agent/ask';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { AccountBar } from './AccountBar';
import { CommandMenu } from './CommandMenu';
import { ModeBadge } from './ModeBadge';
import { useAppShortcuts } from './useAppShortcuts';

function ThemeToggle(): ReactElement {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={isDark ? t('Use light colours') : t('Use dark colours')}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
    >
      {isDark ? <Sun /> : <Moon />}
    </Button>
  );
}

function AgentButton(): ReactElement {
  const isOpen = agentOpen.use();
  return (
    <Button
      variant={isOpen ? 'default' : 'outline'}
      size="sm"
      aria-pressed={isOpen}
      onClick={() => agentOpen.set(!isOpen)}
    >
      <Bot />
      <span className="hidden sm:inline">{t('AI agent')}</span>
    </Button>
  );
}

export function Topbar(): ReactElement {
  const showShortcuts = useAppShortcuts();
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b bg-sidebar px-3">
      <Logo className="size-7 md:hidden" />
      <AccountBar />
      <div className="ml-auto flex items-center gap-1">
        <ModeBadge />
        <AgentButton />
        <CommandMenu />
        {/* On a phone both live in the settings under Display and access. */}
        <span className="hidden sm:contents">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('Keyboard shortcuts')}
            onClick={showShortcuts}
          >
            <Keyboard />
          </Button>
          <LanguageMenu />
          <ThemeToggle />
        </span>
        <BotMenu />
      </div>
    </header>
  );
}
