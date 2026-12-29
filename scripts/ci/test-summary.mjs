// Summary of a test run in the page of the GitHub Actions run (#156).
// Reads the JSON report of Jest or Vitest (same format) and, if given, the
// coverage summary of Jest (coverage-summary.json), then appends Markdown to
// $GITHUB_STEP_SUMMARY (or prints it when run on a computer).
//
//   node scripts/ci/test-summary.mjs "<title>" <results.json> [<coverage-summary.json>]
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';

const [title, resultsFile, coverageFile] = process.argv.slice(2);
if (!title || !resultsFile) {
  console.error('usage: test-summary.mjs <title> <results.json> [coverage-summary.json]');
  process.exit(2);
}

const lines = [];
const out = (line = '') => lines.push(line);
const root = process.cwd();
const short = (file) => relative(root, file).split('\\').join('/');

if (!existsSync(resultsFile)) {
  // The tests did not even start (install or compile error): the log says why
  out(`### ❌ ${title}`);
  out();
  out(`No test report (\`${resultsFile}\`): the tests did not run, see the log of the job.`);
} else {
  const report = JSON.parse(readFileSync(resultsFile, 'utf8'));
  const files = report.testResults ?? [];
  const failed = report.numFailedTests ?? 0;
  const brokenFiles = files.filter(
    (f) => f.status === 'failed' && (f.assertionResults ?? []).every((t) => t.status !== 'failed'),
  );
  const ok = failed === 0 && brokenFiles.length === 0 && report.success !== false;

  out(`### ${ok ? '✅' : '❌'} ${title}`);
  out();
  out('| Tests | Passed | Failed | Skipped | Files |');
  out('|---|---|---|---|---|');
  out(
    `| ${report.numTotalTests ?? 0} | ${report.numPassedTests ?? 0} | ${failed} | ` +
      `${(report.numPendingTests ?? 0) + (report.numTodoTests ?? 0)} | ${files.length} |`,
  );
  out();

  // The failures first: test name and the first line of its error
  const failures = files.flatMap((f) =>
    (f.assertionResults ?? [])
      .filter((t) => t.status === 'failed')
      .map((t) => ({ file: short(f.name), name: t.fullName ?? t.title, error: t.failureMessages?.[0] ?? '' })),
  );
  for (const f of brokenFiles) {
    failures.push({ file: short(f.name), name: '(the file could not run)', error: f.message ?? '' });
  }
  if (failures.length > 0) {
    out('**Failed**');
    out();
    out('| File | Test | Error |');
    out('|---|---|---|');
    for (const f of failures) {
      // First meaningful line, without colors and without Jest's "●" header
      const error =
        f.error
          .replace(/\u001b\[[0-9;]*m/g, '')
          .split('\n')
          .map((l) => l.trim())
          .find((l) => l && !l.startsWith('●')) ?? '';
      // A Markdown table cell: the backslashes first, then the pipes
      const cell = (text) => text.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').slice(0, 200);
      out(`| \`${f.file}\` | ${cell(f.name)} | ${cell(error)} |`);
    }
    out();
  }

  out('<details><summary>Every test file</summary>');
  out();
  out('| File | Tests | Result |');
  out('|---|---|---|');
  for (const f of [...files].sort((a, b) => short(a.name).localeCompare(short(b.name)))) {
    const tests = f.assertionResults ?? [];
    const bad = tests.filter((t) => t.status === 'failed').length;
    const icon = f.status === 'failed' ? '❌' : '✅';
    const result = bad ? `${bad} failed` : f.status === 'failed' ? 'could not run' : 'passed';
    out(`| \`${short(f.name)}\` | ${tests.length} | ${icon} ${result} |`);
  }
  out();
  out('</details>');
  out();
}

// Coverage per folder: src/orders, src/auth... and the total
if (coverageFile && existsSync(coverageFile)) {
  const coverage = JSON.parse(readFileSync(coverageFile, 'utf8'));
  const metrics = ['lines', 'branches', 'functions', 'statements'];
  const folders = new Map();
  for (const [file, data] of Object.entries(coverage)) {
    if (file === 'total') continue;
    const parts = short(file).split('/');
    const folder = parts.slice(0, Math.min(2, parts.length - 1)).join('/') || '.';
    const sum = folders.get(folder) ?? Object.fromEntries(metrics.map((m) => [m, { covered: 0, total: 0 }]));
    for (const m of metrics) {
      sum[m].covered += data[m].covered;
      sum[m].total += data[m].total;
    }
    folders.set(folder, sum);
  }
  const pct = ({ covered, total }) => (total === 0 ? '-' : `${((100 * covered) / total).toFixed(1)} %`);
  out('<details><summary>Coverage: ' + `${coverage.total.lines.pct} % of the lines</summary>`);
  out();
  out('| Folder | Lines | Branches | Functions | Statements |');
  out('|---|---|---|---|---|');
  for (const [folder, sum] of [...folders].sort(([a], [b]) => a.localeCompare(b))) {
    out(`| \`${folder}\` | ${metrics.map((m) => pct(sum[m])).join(' | ')} |`);
  }
  out(`| **Total** | ${metrics.map((m) => `**${coverage.total[m].pct} %**`).join(' | ')} |`);
  out();
  out('</details>');
  out();
}

const markdown = lines.join('\n') + '\n';
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
} else {
  process.stdout.write(markdown);
}
