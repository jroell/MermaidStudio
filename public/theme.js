// Runs before the first paint, so a visitor who chose a theme never sees a flash of the other one.
// A file and not an inline script, so the page can forbid inline scripts.
try {
  const theme = localStorage.getItem('mermaid-studio.theme');
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme;
    const color = theme === 'dark' ? '#0E1716' : '#FFFFFF';
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = color;
  }
} catch {
  // Storage is blocked, so the page follows the system theme.
}
