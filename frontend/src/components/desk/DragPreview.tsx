import { GripVertical } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactElement } from 'react';

/** A small copy of the panel that follows the pointer. */
export const DragPreview = ({ title }: { title: string }): ReactElement => (
  <motion.div
    initial={{ opacity: 0, scale: 0.8, rotate: 0 }}
    animate={{ opacity: 0.95, scale: 1, rotate: -2 }}
    transition={{ type: 'spring', stiffness: 420, damping: 26 }}
    className="w-56 overflow-hidden rounded-lg border border-primary bg-popover text-xs shadow-2xl"
  >
    <div className="flex h-8 items-center gap-1.5 border-b px-2 font-medium">
      <GripVertical aria-hidden className="size-3.5 text-primary" />
      <span className="truncate">{title}</span>
    </div>
    <div className="grid gap-2 p-3">
      <span className="h-2 w-3/4 rounded bg-muted" />
      <span className="h-2 w-full rounded bg-muted" />
      <span className="h-2 w-1/2 rounded bg-muted" />
    </div>
  </motion.div>
);
