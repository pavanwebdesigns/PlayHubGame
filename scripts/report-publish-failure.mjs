import { upsertIssue } from './upsert-github-issue.mjs';

const TITLE = 'Nightly Publish failed';

const run = process.env.GITHUB_SERVER_URL
  ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : 'local';

upsertIssue({
  title: TITLE,
  body: [
    'The scheduled Publish workflow failed.',
    '',
    `- Source: \`${process.env.GITHUB_SHA ?? 'unknown'}\``,
    `- Run: ${run}`,
    '',
    'This issue is reused on later nightly failures.',
  ].join('\n'),
});
