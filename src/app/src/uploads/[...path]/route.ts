import fs from 'node:fs';
import path from 'node:path';
import { LEGACY_PREFIX, LEGACY_TYPES, legacyFile } from '@/lib/legacy-files';

/** Imagens do site anterior nas URLs originais (/src/uploads/...). Ver src/lib/legacy-files.ts. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const file = legacyFile(LEGACY_PREFIX + parts.join('/'));
  if (!file) return new Response('Not found', { status: 404 });
  let stat: fs.Stats;
  try {
    stat = fs.statSync(file);
    if (!stat.isFile()) throw new Error();
  } catch {
    return new Response('Not found', { status: 404 });
  }
  return new Response(fs.readFileSync(file), {
    headers: {
      'Content-Type': LEGACY_TYPES[path.extname(file).toLowerCase()],
      'Content-Length': String(stat.size),
      'Cache-Control': 'public, max-age=2592000, stale-while-revalidate=86400',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
