import fs from 'fs';
import path from 'path';

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

export interface SitePage {
  contentType: string;
  body: Buffer;
}

/** Answers a GET for a path with a file of the site, or null when the site has no such file. */
export type StaticSite = (pathname: string) => SitePage | null;

// A malformed escape ("%E0%A4%A") makes decodeURIComponent throw; nothing is served at such a path (#189 review).
function decodedRelative(pathname: string): string | null {
  try {
    return decodeURIComponent(pathname).replace(/^\/+/, '');
  } catch {
    return null;
  }
}

/**
 * Serves the files of one folder (the built phone app) to the browser tests, and nothing outside it: a path that climbs
 * out with "..", an unknown file type and a missing file are all "not here".
 *
 * Usage:
 *   const site = staticSiteIn('/opt/app/dist-mobile');
 *   site('/assets/index.js'); // { contentType: 'text/javascript; charset=utf-8', body }
 */
export function staticSiteIn(rootDir: string): StaticSite {
  const root = path.resolve(rootDir);
  return (pathname) => {
    const relative = pathname === '/' ? 'index.html' : decodedRelative(pathname);
    if (relative === null) return null;
    const file = path.resolve(root, relative);
    const contentType = CONTENT_TYPES[path.extname(file).toLowerCase()];
    if (!contentType || !file.startsWith(root + path.sep) || !fs.existsSync(file)) return null;
    if (!fs.statSync(file).isFile()) return null;
    return { contentType, body: fs.readFileSync(file) };
  };
}
