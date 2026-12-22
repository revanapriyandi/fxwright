import type { ReactElement } from 'react';

import type { AgentPermission } from '@/api/types';
import { PERMISSIONS } from '@/components/agent/permissions';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { t } from '@/lib/i18n';

interface Props {
  value: AgentPermission;
  onPick: (permission: AgentPermission) => void;
}

/** What the agent may do without you, always in sight and one click away. */
export function PermissionPicker({ value, onPick }: Props): ReactElement {
  const now = PERMISSIONS.find(({ id }) => id === value) ?? PERMISSIONS[1];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="xs"
          aria-label={t('Permission: {name}', { name: now.name })}
        >
          <now.Icon /> {now.name}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => onPick(next as AgentPermission)}
        >
          {PERMISSIONS.map(({ id, name, text, Icon }) => (
            <DropdownMenuRadioItem key={id} value={id} className="items-start gap-2">
              <Icon aria-hidden className="mt-0.5" />
              <span className="grid">
                {name}
                <small className="text-muted-foreground">{text}</small>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
