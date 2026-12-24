import { toBase64 } from '../base64';
import { readDiagram, type Diagram } from '../diagram';

// The diagram travels in the fragment, which a browser never sends to a server.
const PREFIX = '#d=';
const VERSION = 1;
// A link can unpack to far more than it weighs, so unpacking stops here.
const MAX_UNPACKED_BYTES = 200 * 1024;

export type SharedLink = { kind: 'none' } | { kind: 'damaged' } | { kind: 'diagram'; diagram: Diagram };

/** The fragment that carries a diagram, to put after the page's address. */
export async function shareHash({ code, style, background, margin }: Diagram): Promise<string> {
  const json = JSON.stringify({ v: VERSION, code, style, background, margin });
  const packed = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const base64 = toBase64(new Uint8Array(await new Response(packed).arrayBuffer()));
  return PREFIX + base64.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export async function readShareHash(hash: string): Promise<SharedLink> {
  if (!hash.startsWith(PREFIX)) return { kind: 'none' };
  try {
    const value: unknown = JSON.parse(await unpack(hash.slice(PREFIX.length)));
    const versioned = typeof value === 'object' && value !== null && 'v' in value && value.v === VERSION;
    const diagram = versioned ? readDiagram(value) : null;
    return diagram ? { kind: 'diagram', diagram } : { kind: 'damaged' };
  } catch {
    // Bad base64, a cut-off stream, broken text or broken JSON all mean the same to the visitor.
    return { kind: 'damaged' };
  }
}

async function unpack(text: string): Promise<string> {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let unpacked = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return unpacked + decoder.decode();
    size += value.byteLength;
    if (size > MAX_UNPACKED_BYTES) {
      await reader.cancel();
      throw new Error('the shared diagram is too large');
    }
    unpacked += decoder.decode(value, { stream: true });
  }
}
