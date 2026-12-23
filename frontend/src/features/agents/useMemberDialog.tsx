import { type ReactNode, useState } from 'react';

import { useSettings } from '@/api/queries';
import type { Member } from '@/api/types/team';

import { MemberDialog } from './MemberDialog';
import { freeLook } from './room/looks';

/** The most agents a team can have, the same as in the settings of the program. */
export const MOST_AGENTS = 8;

const BLANK: Member = {
  id: '',
  name: '',
  role: 'second',
  connection: '',
  instructions: '',
  sources: [],
  markets: [],
  say: 'earned',
  enabled: true,
  look: 0,
};

/** Opens the window of an agent from any panel, for a new one or for one of the team. */
export function useMemberDialog(members: Member[]): {
  dialog: ReactNode;
  edit: (member: Member) => void;
  add: () => void;
} {
  const { data: settings } = useSettings();
  const [edited, setEdited] = useState<Member | null>(null);
  const add = (): void => {
    // One without a choice of its own wears the next look of its role.
    const others = members.filter(({ role }) => role === 'second');
    const taken = others.map(({ look }, i) => look || i + 3);
    setEdited({ ...BLANK, look: freeLook(taken) });
  };
  const dialog = edited && settings && (
    <MemberDialog member={edited} settings={settings} onClose={() => setEdited(null)} />
  );
  return { dialog, edit: setEdited, add };
}
