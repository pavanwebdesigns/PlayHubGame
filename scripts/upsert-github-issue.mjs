/**
 * Open one GitHub issue with this title, or comment on the open one.
 * Used by the nightly Publish so a repeating failure does not file a new issue.
 */
import { spawnSync } from 'node:child_process';

export function upsertIssue({ title, body }) {
  const listed = spawnSync(
    'gh',
    [
      'issue',
      'list',
      '--state',
      'open',
      '--search',
      `in:title ${JSON.stringify(title)}`,
      '--json',
      'number,title',
      '--limit',
      '20',
    ],
    { encoding: 'utf8' },
  );
  if (listed.status !== 0) {
    throw new Error(listed.stderr || 'gh issue list failed');
  }
  const issues = JSON.parse(listed.stdout || '[]');
  const match = issues.find((issue) => issue.title === title);
  if (match) {
    const comment = spawnSync(
      'gh',
      ['issue', 'comment', String(match.number), '--body', body],
      { encoding: 'utf8' },
    );
    if (comment.status !== 0) {
      throw new Error(comment.stderr || 'gh issue comment failed');
    }
    console.log(`Updated issue #${match.number}`);
    return match.number;
  }
  const created = spawnSync(
    'gh',
    ['issue', 'create', '--title', title, '--body', body],
    { encoding: 'utf8' },
  );
  if (created.status !== 0) {
    throw new Error(created.stderr || 'gh issue create failed');
  }
  console.log(created.stdout.trim());
  return created.stdout.trim();
}
