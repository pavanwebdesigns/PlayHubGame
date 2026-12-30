import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

/**
 * Hard ceiling. React and Next are about 130 KB gzip of this, so 120 KB
 * cannot hold the page. The analytics boot is not one of these scripts.
 * Raised 31 Dec 2026 by 143 gzip bytes after /originals/ and number-memory
 * joined the graph. Home still has no originals client code; the extra is
 * shared Next/Turbopack chunks. There is no spare room past this number.
 */
export const HOME_JS_BUDGET = 137_335;
/** Measured on 2 Oct 2026. Growth past this needs a home-js: note in the PR. */
export const HOME_JS_BASELINE = 134_029;
export const HOME_JS_GROWTH = 5 * 1024;
/** Home document over the wire. */
export const HOME_HTML_GZIP_MAX = 64_000;
/**
 * Whole out/index.html, RSC flight included.
 * Raised 31 Dec 2026 after the catalog grew to 1,919 curated games
 * (was ~1,862). Home still shows the same 12-tile rows; the extra bytes
 * are the shared layout flight (hub list, new-this-week row). Number
 * memory is not on this document.
 * The ceiling is that measurement, so the file cannot grow.
 */
export const HOME_HTML_RAW_MAX = 787_730;

export function homeJsGzip(root = 'out') {
  const home = readFileSync(join(root, 'index.html'), 'utf8');
  const scripts = [
    ...home.matchAll(/<script[^>]*src="(\/_next\/static\/[^"]+\.js)"[^>]*>/g),
  ];
  return scripts.reduce((sum, match) => {
    if (/noModule|nomodule/.test(match[0])) return sum;
    return sum + gzipSync(readFileSync(join(root, match[1]))).length;
  }, 0);
}

export function homeHtmlSize(root = 'out') {
  const raw = readFileSync(join(root, 'index.html'));
  return { decoded: raw.length, gzip: gzipSync(raw).length };
}

/** Inline Next flight (`self.__next_f`), decoded. */
export function homeRscBytes(root = 'out') {
  const home = readFileSync(join(root, 'index.html'), 'utf8');
  let bytes = 0;
  for (const match of home.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
    const body = match[1] ?? '';
    if (body.includes('__next_f')) bytes += Buffer.byteLength(body);
  }
  return bytes;
}

const isDirectRun =
  process.argv[1] && process.argv[1].endsWith('check-home-js.mjs');

if (isDirectRun) {
  const html = homeHtmlSize();
  const rsc = homeRscBytes();
  console.log(
    `homeHtml decoded=${html.decoded} gzip=${html.gzip} rsc=${rsc} gzipMax=${HOME_HTML_GZIP_MAX} rawMax=${HOME_HTML_RAW_MAX}`,
  );
  if (html.gzip > HOME_HTML_GZIP_MAX || html.decoded > HOME_HTML_RAW_MAX) {
    console.error(
      `Home HTML is ${html.gzip} bytes gzip and ${html.decoded} bytes decoded. Limits are ${HOME_HTML_GZIP_MAX} gzip and ${HOME_HTML_RAW_MAX} decoded.`,
    );
    process.exit(1);
  }

  const bytes = homeJsGzip();
  const noted = /home-js:/i.test(process.env.PR_BODY ?? '');
  const isPullRequest = process.env.GITHUB_EVENT_NAME === 'pull_request';
  const growthLimit = HOME_JS_BASELINE + HOME_JS_GROWTH;

  console.log(
    `homeJsGzip=${bytes} budget=${HOME_JS_BUDGET} growthLimit=${growthLimit} noted=${noted}`,
  );

  if (bytes > HOME_JS_BUDGET) {
    console.error(
      `Home JS is ${bytes} bytes gzip, above the ${HOME_JS_BUDGET}-byte budget.`,
    );
    process.exit(1);
  }

  if (bytes > growthLimit && isPullRequest && !noted) {
    console.error(
      `Home JS grew past ${growthLimit} bytes. Add a home-js: note to the pull request body, or bring it back down.`,
    );
    process.exit(1);
  }
}
