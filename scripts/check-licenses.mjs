// Reads `pnpm -r licenses list --prod --json` from stdin and fails on licences nobody has reviewed.
import { text } from 'node:stream/consumers';

const ALLOWED = new Set([
  'MIT',
  'ISC',
  '0BSD',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  'BlueOak-1.0.0',
  // Self-hosted fonts: bundling is allowed, selling the font files alone is not.
  'OFL-1.1',
]);

// Empty or malformed input throws, so a failing pnpm command cannot pass silently.
const licenses = Object.entries(JSON.parse(await text(process.stdin)));
if (licenses.length === 0) throw new Error('No production packages were listed.');

const rejected = licenses.filter(([license]) => !ALLOWED.has(license));
for (const [license, packages] of rejected) {
  console.error(`${license}: ${packages.map(({ name }) => name).join(', ')}`);
}
if (rejected.length > 0) process.exitCode = 1;
else {
  const count = licenses.reduce((sum, [, packages]) => sum + packages.length, 0);
  console.log(`All licences of ${String(count)} production packages are allowed.`);
}
