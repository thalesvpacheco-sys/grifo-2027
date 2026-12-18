import path from 'node:path';
import { env } from './env';

/**
 * Imagens do site anterior (Laravel), mantidas nas MESMAS URLs (/src/uploads/...) para não perder
 * indexação no Google Imagens nem links externos. Os arquivos ficam em DATA_DIR/legado/,
 * com a mesma estrutura de pastas do site antigo (blog/, portfolio/, portfolio/galeria/{id}/...).
 */
export const LEGACY_PREFIX = '/src/uploads/';
export const LEGACY_TYPES: Record<string, string> = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.avif': 'image/avif' };

/** Caminho no disco para uma URL /src/uploads/..., ou null se a URL não for válida (bloqueia path traversal). */
export function legacyFile(url: string): string | null {
  if (!url.startsWith(LEGACY_PREFIX)) return null;
  const parts = url.slice(LEGACY_PREFIX.length).split('/');
  if (!parts.length || parts.length > 5 || parts.some((p) => !/^[a-z0-9][a-z0-9._-]{0,160}$/i.test(p) || p.includes('..'))) return null;
  const base = path.join(env.dataDir, 'legado');
  const file = path.join(base, ...parts);
  if (!file.startsWith(base + path.sep)) return null;
  if (!LEGACY_TYPES[path.extname(file).toLowerCase()]) return null;
  return file;
}
