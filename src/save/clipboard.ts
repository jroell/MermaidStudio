/**
 * Copies text, or fails when the browser refuses. The text may still be on its way: Safari allows
 * a copy only while it handles the press, so the wait happens inside the clipboard item.
 */
export async function copyText(text: Promise<string>): Promise<void> {
  const blob = text.then((ready) => new Blob([ready], { type: 'text/plain' }));
  await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
}

export async function copyPng(png: Promise<Blob>): Promise<void> {
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
}

/** The text as a code block that GitHub, GitLab and Notion draw as a diagram. */
export function markdownBlock(code: string): string {
  // The fence has to be longer than any run of backticks in the text.
  const longest = Math.max(2, ...[...code.matchAll(/`+/g)].map(([run]) => run.length));
  const fence = '`'.repeat(longest + 1);
  return `${fence}mermaid\n${code.trimEnd()}\n${fence}\n`;
}
