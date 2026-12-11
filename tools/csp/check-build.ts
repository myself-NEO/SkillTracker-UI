// Runs after `ng build` (npm's postbuild, so also on Vercel): fails the build when the built page has
// inline code that vercel.json's Content-Security-Policy doesn't allow. Deploying it anyway would
// ship a site whose theme script or stylesheet loader the browser blocks. See csp.ts.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { missingSources, vercelCsp } from './csp';

const root = path.resolve(import.meta.dirname, '../..');
const page = path.join(root, 'dist/browser/index.html');
const missing = missingSources(readFileSync(page, 'utf8'), vercelCsp(readFileSync(path.join(root, 'vercel.json'), 'utf8')));

if (missing.length > 0) {
  console.error(
    `vercel.json's Content-Security-Policy would block inline code in ${path.relative(root, page)}.\n` +
      `Add to its script-src: ${missing.join(' ')}`,
  );
  process.exit(1);
}
console.log('CSP check: vercel.json allows every inline script and handler in the built index.html.');
