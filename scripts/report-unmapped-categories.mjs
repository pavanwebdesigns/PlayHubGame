import { readFileSync } from 'node:fs';
import { upsertIssue } from './upsert-github-issue.mjs';

const TITLE = 'Unmapped GamePix categories';

let unmapped = [];
try {
  unmapped = JSON.parse(readFileSync('data/unmapped-categories.json', 'utf8'));
} catch {
  console.log('No unmapped-categories.json from this build.');
  process.exit(0);
}

if (!Array.isArray(unmapped) || unmapped.length === 0) {
  console.log('No unmapped categories.');
  process.exit(0);
}

const run = process.env.GITHUB_SERVER_URL
  ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : 'local';

upsertIssue({
  title: TITLE,
  body: [
    'The catalog build found GamePix categories that are not in `config/taxonomy.ts`.',
    'Publish continued. Those games were placed in the **casual** hub and kept their raw tag.',
    '',
    ...unmapped.map((name) => `- \`${name}\``),
    '',
    `Run: ${run}`,
  ].join('\n'),
});
