// Runs before the first paint so the wrong theme never flashes.
// Kept in its own file so a strict Content-Security-Policy can allow it.
// The full logic is in src/utils/appearance.ts.
(function () {
  var theme = 'dark';
  try {
    theme = JSON.parse(localStorage.getItem('heylo-appearance')).state.theme;
  } catch {
    /* nothing saved yet, or storage is blocked */
  }
  if (theme === 'system') {
    theme = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  document.documentElement.dataset.theme = theme;
})();
