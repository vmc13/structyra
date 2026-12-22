// Reads `pnpm licenses list --prod --json` from stdin and fails on licences nobody has reviewed.
import { text } from 'node:stream/consumers';

const ALLOWED = new Set([
  'MIT',
  'ISC',
  '0BSD',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  'BlueOak-1.0.0',
]);

const input = (await text(process.stdin)).trim();

if (input.startsWith('No licenses in packages found')) {
  console.log('No production dependencies.');
} else {
  // Empty or malformed input throws, so a failing pnpm command cannot pass silently.
  const rejected = Object.entries(JSON.parse(input)).filter(([license]) => !ALLOWED.has(license));
  for (const [license, packages] of rejected) {
    console.error(`${license}: ${packages.map(({ name }) => name).join(', ')}`);
  }
  if (rejected.length > 0) process.exitCode = 1;
  else console.log('All production licences are allowed.');
}
