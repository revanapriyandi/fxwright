// The room takes its colours from the theme of the interface.
const NAMES = [
  'background',
  'card',
  'foreground',
  'muted',
  'muted-foreground',
  'border',
  'primary',
  'up',
  'down',
  'warn',
] as const;

export type Palette = Record<(typeof NAMES)[number], string> & { isDark: boolean };

export function readPalette(): Palette {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  const colours = NAMES.map((name) => [
    name,
    style.getPropertyValue(`--${name}`).trim() || '#888888',
  ]);
  return {
    ...(Object.fromEntries(colours) as Palette),
    isDark: root.classList.contains('dark'),
  };
}
