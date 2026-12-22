import type { LucideIcon } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';

import { Sketch } from '@/components/Sketch';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

interface Props {
  Icon: LucideIcon;
  title: string;
  children?: ReactNode;
}

/** Says why there is nothing here and what will change that. */
export const Nothing = ({ Icon, title, children }: Props): ReactElement => (
  <Empty className="py-8">
    <EmptyHeader className="relative isolate">
      <Sketch className="absolute -top-3 -z-10" />
      <EmptyMedia variant="icon">
        <Icon aria-hidden />
      </EmptyMedia>
      <EmptyTitle>{title}</EmptyTitle>
      {children && <EmptyDescription>{children}</EmptyDescription>}
    </EmptyHeader>
  </Empty>
);
