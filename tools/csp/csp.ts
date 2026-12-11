import { createHash } from 'node:crypto';

// The Content-Security-Policy that vercel.json sends allows inline code only by its SHA-256 hash.
// Two pieces of inline code exist: the theme script in src/index.html, and the onload handler that
// Angular's critical-CSS inlining puts on the stylesheet link at build time. If either changes
// without its hash, the browser blocks it: the wrong theme flashes, or the page loses its styles.
// These helpers find both and say which hashes the policy is missing (check-build.ts, csp.test.ts).

/** The CSP source that allows exactly this inline script or event handler. */
export const cspHash = (code: string): string =>
  `'sha256-${createHash('sha256').update(code, 'utf8').digest('base64')}'`;

/** The code of every inline <script> in a page (scripts with a src are files: 'self' covers them). */
export const inlineScripts = (html: string): string[] =>
  [...html.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', '#39': "'" };
const decode = (text: string) => text.replace(/&(amp|quot|apos|lt|gt|#39);/g, (_, name: string) => ENTITIES[name]);

/** The code of every inline event-handler attribute in a page's tags, such as onload="…". */
export const inlineHandlers = (html: string): string[] => {
  const tags = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').match(/<[a-z][^>]*>/gi) ?? [];
  return tags.flatMap((tag) =>
    [...tag.matchAll(/\son[a-z]+\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map((m) => decode(m[1] ?? m[2])),
  );
};

/** The sources a policy lists for one directive, e.g. directiveSources(csp, 'script-src'). */
export const directiveSources = (csp: string, directive: string): string[] =>
  csp
    .split(';')
    .map((part) => part.trim().split(/\s+/))
    .find(([name]) => name === directive)
    ?.slice(1) ?? [];

interface VercelConfig {
  headers?: { source: string; headers: { key: string; value: string }[] }[];
}

/** The Content-Security-Policy that vercel.json sends with every page. */
export const vercelCsp = (vercelJson: string): string => {
  const config = JSON.parse(vercelJson) as VercelConfig;
  const header = config.headers
    ?.find((rule) => rule.source === '/(.*)')
    ?.headers.find((h) => h.key.toLowerCase() === 'content-security-policy');
  if (!header) throw new Error('vercel.json sends no Content-Security-Policy for "/(.*)"');
  return header.value;
};

/** What script-src needs on top of what it has to run this page's inline code; [] when nothing. */
export const missingSources = (html: string, csp: string): string[] => {
  const allowed = new Set(directiveSources(csp, 'script-src'));
  const missing = inlineScripts(html).map(cspHash).filter((hash) => !allowed.has(hash));
  const handlers = inlineHandlers(html).map(cspHash);
  // Hashes allow event handlers only together with 'unsafe-hashes' (which allows nothing else).
  if (handlers.length > 0 && !allowed.has("'unsafe-hashes'")) missing.push("'unsafe-hashes'");
  missing.push(...handlers.filter((hash) => !allowed.has(hash)));
  return [...new Set(missing)];
};
