// A quoted attribute value may hold ">", so tags are matched past quoted strings.
const TAG = /<[a-zA-Z](?:[^>"']|"[^"]*"|'[^']*')*>/g;
const ATTRIBUTE = /\s([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const WEB_ELEMENTS = new Set(['script', 'iframe', 'img', 'object', 'embed', 'foreignObject']);
const STYLESHEET = /<style[^>]*>([\s\S]*?)<\/style>/g;
// A url() that leaves the document, or an @import.
const OUTSIDE_CSS = /@import|url\(\s*(?!["']?(?:#|data:)|&quot;(?:#|data:))/;

/** Everything in the markup that could run code or make a browser load something. */
export function activeContent(svg: string): string[] {
  const found = [...svg.matchAll(STYLESHEET)].flatMap(([, css = '']) => css.match(OUTSIDE_CSS) ?? []);
  for (const [tag] of svg.matchAll(TAG)) {
    const element = tag.slice(1).match(/^[\w:-]+/)![0];
    if (WEB_ELEMENTS.has(element)) found.push(tag);
    for (const [, name = '', double, single] of tag.matchAll(ATTRIBUTE)) {
      const value = (double ?? single ?? '').trim();
      const handler = /^on/i.test(name);
      const address = /(^|:)href$|^src$/.test(name);
      const unsafeLink = address && element !== 'image' && /^(javascript|vbscript|data):/i.test(value);
      const load = address && element === 'image' && !value.startsWith('data:');
      if (handler || unsafeLink || load || OUTSIDE_CSS.test(value)) found.push(`<${element} ${name}="${value}">`);
    }
  }
  return found;
}
