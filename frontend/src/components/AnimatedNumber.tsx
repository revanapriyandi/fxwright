import { motion, useSpring, useTransform } from 'motion/react';
import { type ReactElement, useEffect } from 'react';

interface Props {
  value: number;
  format: (value: number) => string;
  className?: string;
}

/** Runs to a new value, so a change catches the eye without blinking. */
export function AnimatedNumber({ value, format, className }: Props): ReactElement {
  const spring = useSpring(value, { stiffness: 120, damping: 24 });
  const text = useTransform(spring, format);
  useEffect(() => {
    spring.set(value);
  }, [spring, value]);
  return <motion.span className={className}>{text}</motion.span>;
}
