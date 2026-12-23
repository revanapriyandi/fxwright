import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { post, restartBot } from '@/api/client';
import type { Settings } from '@/api/types';
import type { Member } from '@/api/types/team';
import { useStatus } from '@/components/status';
import { lang, t } from '@/lib/i18n';
import { setPath } from '@/lib/path';

const FIELDS = [
  'id',
  'name',
  'role',
  'connection',
  'instructions',
  'sources',
  'markets',
  'say',
  'enabled',
  'look',
] as const;

/** Only what belongs into the settings, without the record that is shown beside it. */
const plain = (member: Member): Member =>
  Object.fromEntries(FIELDS.map((key) => [key, member[key]])) as unknown as Member;

function idFor(name: string, taken: string[]): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 30) || 'agent';
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

/** Saves the team, and lets a running AI begin again with it. Open trades keep their stops. */
export function useSaveMembers(settings: Settings, onDone: () => void) {
  const queries = useQueryClient();
  const { bot } = useStatus();
  const { members } = settings.values.team as { members: Member[] };
  const mutation = useMutation({
    mutationFn: async ({ member, old }: { member: Member | null; old: string }) => {
      const ids = members.map(({ id }) => id);
      const next = member && plain({ ...member, id: old || idFor(member.name, ids) });
      const kept = members.map((one) => (one.id === old ? next : one));
      const list = [...kept, old ? null : next].filter((one) => one !== null);
      const config = setPath(settings.values, 'team.members', list);
      const saved = await post<Settings>('settings', {
        config,
        secrets: {},
        language: lang,
      });
      queries.setQueryData(['settings'], saved);
      if (bot.running) {
        toast.info(t('The AI starts again with the new team'));
        await restartBot();
      }
    },
    onSuccess: () => {
      toast.success(t('Saved'));
      void queries.invalidateQueries();
      onDone();
    },
  });
  return {
    save: (member: Member | null, old: string) => mutation.mutate({ member, old }),
    isSaving: mutation.isPending,
    error: mutation.error,
  };
}
