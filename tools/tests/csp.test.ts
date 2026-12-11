import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { cspHash, directiveSources, inlineHandlers, inlineScripts, missingSources, vercelCsp } from '../csp/csp';

const root = path.resolve(import.meta.dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');
const vercelJson = read('vercel.json');
const csp = vercelCsp(vercelJson);

describe('the Content-Security-Policy helpers', () => {
  it('hash code the way browsers do', () => {
    // The stylesheet loader that Angular's critical-CSS inlining writes into the built page.
    expect(cspHash("this.media='all'")).toBe("'sha256-MhtPZXr7+LpJUY5qtMutB+qWfQtMaPccfe7QXtCcEYc='");
  });

  it('find inline scripts and event handlers, but not script files or text', () => {
    const html = `<head><script>a()</script><script src="main.js" type="module"></script>
      <link rel="stylesheet" href="s.css" media="print" onload="this.media=&#39;all&#39;"></head>
      <body><script type="module">b()</script><p>tone on="x"</p></body>`;
    expect(inlineScripts(html)).toEqual(['a()', 'b()']);
    expect(inlineHandlers(html)).toEqual(["this.media='all'"]);
  });

  it('say which sources a page still needs', () => {
    const html = '<script>a()</script><link rel="stylesheet" onload="b()">';
    expect(missingSources(html, "script-src 'self'")).toEqual([cspHash('a()'), "'unsafe-hashes'", cspHash('b()')]);
    expect(missingSources(html, `script-src 'self' ${cspHash('a()')} 'unsafe-hashes' ${cspHash('b()')}`)).toEqual([]);
  });
});

describe("vercel.json's security headers", () => {
  it('allow the theme script in src/index.html', () => {
    // After a change to the script, this lists the hash vercel.json needs instead. The build also
    // checks the built page, with what Angular adds to it (tools/csp/check-build.ts).
    expect(missingSources(read('src/index.html'), csp)).toEqual([]);
  });

  it('let the app reach its API', () => {
    const api = read('src/environments/environment.ts').match(/apiBaseUrl:\s*'([^']+)'/)?.[1];
    expect(api).toBeTruthy();
    expect(directiveSources(csp, 'connect-src')).toContain(new URL(api!).origin);
  });

  it('keep scripts, plugins and framing locked down', () => {
    expect(directiveSources(csp, 'script-src')).not.toContain("'unsafe-inline'");
    expect(directiveSources(csp, 'object-src')).toEqual(["'none'"]);
    expect(directiveSources(csp, 'frame-ancestors')).toEqual(["'none'"]);
    expect(directiveSources(csp, 'base-uri')).toEqual(["'self'"]);
    const rules = JSON.parse(vercelJson).headers as { source: string; headers: { key: string; value: string }[] }[];
    const headers = Object.fromEntries(rules.find((rule) => rule.source === '/(.*)')!.headers.map((h) => [h.key, h.value]));
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
  });
});
