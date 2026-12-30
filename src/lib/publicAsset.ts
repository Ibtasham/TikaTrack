/**
 * Resolves static assets inside `public/` relative to Vite's `BASE_URL` so
 * links work identically at `/` (Node / AI Studio) and `/TikaTrack/` (GitHub Pages).
 */
export function publicAssetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = relativePath.replace(/^\/+/, '');
  return `${normalizedBase}${cleanPath}`;
}
