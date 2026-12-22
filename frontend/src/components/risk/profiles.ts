import { type LucideIcon, Scale, Shield, Sprout } from 'lucide-react';

/** One icon per ready-made risk level. */
export const PROFILE_ICONS: Record<string, LucideIcon> = {
  conservative: Shield,
  standard: Scale,
  'small-account': Sprout,
};
