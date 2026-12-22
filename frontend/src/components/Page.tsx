import { motion } from 'motion/react';
import type { ReactElement, ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface Props {
  title: string;
  lead?: string;
  /** Controls next to the title. */
  tools?: ReactNode;
  /** The title is read out but not shown, for pages that explain themselves. */
  quiet?: boolean;
  /** Take exactly the height of the screen, for a desk with panels. */
  fill?: boolean;
  children: ReactNode;
}

const STAGGER = { shown: { transition: { staggerChildren: 0.05 } } };

/** The frame of every page: heading, tools and the content over the full width. */
export function Page(props: Props): ReactElement {
  const { title, lead, tools, quiet, fill, children } = props;
  return (
    <motion.div
      variants={STAGGER}
      initial="hidden"
      animate="shown"
      className={cn(
        'flex w-full flex-col gap-2 p-2',
        fill && 'lg:min-h-[34rem] lg:flex-1 lg:overflow-hidden',
      )}
    >
      <header
        className={cn(
          'flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-1',
          quiet && !tools && 'sr-only',
        )}
      >
        <div className={cn('flex flex-wrap items-baseline gap-x-3', quiet && 'sr-only')}>
          <h1 className="text-base font-semibold tracking-tight">{title}</h1>
          {lead && <p className="text-xs text-muted-foreground">{lead}</p>}
        </div>
        {tools}
      </header>
      {children}
    </motion.div>
  );
}
