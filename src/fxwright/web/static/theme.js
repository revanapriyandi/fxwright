// Runs before the first paint, so the page never flashes in the wrong theme.
{
  const saved = localStorage.getItem('fxwright-theme') ?? 'dark';
  const isDark =
    saved === 'dark' ||
    (saved === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', isDark);
}
