/** Every table of the interface has rows of the same height and cells of the same width. */
/** A narrow panel leaves out what matters least, instead of cutting off what matters most. */
export const FROM = {
  md: 'hidden @md/table:table-cell',
  lg: 'hidden @2xl/table:table-cell',
  xl: 'hidden @4xl/table:table-cell',
};

export const CELL = 'h-8 px-2.5 py-0 whitespace-nowrap first:pl-3 last:pr-3';
