import { motion } from 'motion/react';
import type { ReactElement, ReactNode } from 'react';

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface Props {
  title?: string;
  /** For a block that draws its own heading. */
  label?: string;
  hint?: string;
  action?: ReactNode;
  /** Let the content touch the edges, as tables and charts prefer. */
  flush?: boolean;
  className?: string;
  children: ReactNode;
}

const RISE = {
  hidden: { opacity: 0, y: 10 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } },
} as const;

/** One block of a page. Inside a `Page` the blocks appear one after the other. */
export function Panel(props: Props): ReactElement {
  const { title, label, hint, action, flush, className, children } = props;
  return (
    <motion.section
      variants={RISE}
      className={cn('min-w-0', className)}
      aria-label={title ?? label}
    >
      <Card
        size="sm"
        className={cn('h-full rounded-lg ring-border', flush && !title && 'py-0')}
      >
        {title && (
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              {title}
            </CardTitle>
            {hint && <CardDescription>{hint}</CardDescription>}
            {action && <CardAction>{action}</CardAction>}
          </CardHeader>
        )}
        <CardContent className={cn('min-w-0 flex-1', flush && 'px-0')}>
          {children}
        </CardContent>
      </Card>
    </motion.section>
  );
}
