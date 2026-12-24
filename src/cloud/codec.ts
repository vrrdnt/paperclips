import { decode, encode, parseCheckpoint } from '../game/saveCodec';

const compressedLimit = 128 * 1024;
const rawLimit = 2 * 1024 * 1024;

export function inspectCheckpoint(raw: string) {
  return { ...parseCheckpoint(raw), raw };
}

export async function pack(raw: string) {
  const source = new Blob([raw]);
  if (source.size > rawLimit) throw new RangeError();
  const stream = source.stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  if (bytes.length > compressedLimit) throw new RangeError();
  return encode(bytes);
}

export async function unpack(encoded: string) {
  if (typeof encoded !== 'string' || encoded.length > Math.ceil(compressedLimit / 3) * 4) throw new RangeError();
  const bytes = decode(encoded);
  if (bytes.length > compressedLimit) throw new RangeError();
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, raw = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > rawLimit) {
      await reader.cancel();
      throw new RangeError();
    }
    raw += decoder.decode(value, { stream: true });
  }
  return inspectCheckpoint(raw + decoder.decode());
}
