// One command to verify the gated "@authed-new" specs once real logins exist, and to list what to fix.
//
//   node scripts/verify-new.mjs              preflight, setup if needed, then the gated logged-in specs (no payment)
//   node scripts/verify-new.mjs --booking    also the booking flow, with the GA4-002 purchase check and BKG-002
//                                            (pays ONCE per run with the Stripe test card on dev, and books)
//   node scripts/verify-new.mjs --setup      run the setup project even if created-*.json exist
//   node scripts/verify-new.mjs --dry-run    print the plan only
//   node scripts/verify-new.mjs --report-only results.json   rebuild the report from an earlier JSON result
//
// Writes verify-new-report.md (per spec: result, first error line, and the spec's own UNVERIFIED notes).
// Passwords and OTPs from auth.csv are masked in the report.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { checkAuth, readAuthCsv } from './preflight-auth.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const RESULTS = 'verify-new-results.json';
const REPORT = 'verify-new-report.md';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

function run(label, command, commandArgs, env = {}) {
  console.log(`\n=== ${label}\n$ ${command} ${commandArgs.join(' ')}`);
  return spawnSync(command, commandArgs, { stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, ...env } }).status ?? 1;
}

const secrets = () => {
  const rows = readAuthCsv();
  return [...(rows ?? new Map()).entries()].filter(([k, v]) => /password|otp/i.test(k) && v.length > 3).map(([, v]) => v);
};
const mask = (text) => secrets().reduce((t, s) => t.split(s).join('***'), text.replace(/\u001b\[[0-9;]*m/g, ''));

/** Pull the "UNVERIFIED: ..." sentence out of a spec's header comment. */
function unverifiedNote(file) {
  if (!file || !existsSync(file)) return '';
  const match = readFileSync(file, 'utf8').match(/UNVERIFIED:?\s*([\s\S]*?)\*\//);
  return match ? match[1].replace(/\s*\n\s*\*\s?/g, ' ').replace(/\s+/g, ' ').trim() : '';
}

function walk(suite, out = []) {
  for (const spec of suite.specs ?? []) {
    const test = spec.tests?.[0];
    const last = test?.results?.[test.results.length - 1];
    out.push({
      title: spec.title,
      file: spec.file ? `tests/${spec.file}`.replace(/^tests\/tests\//, 'tests/') : '',
      status: test?.status === 'skipped' ? 'skipped' : (last?.status ?? 'unknown'),
      expected: test?.status === 'expected',
      error: last?.error?.message ?? last?.errors?.[0]?.message ?? '',
    });
  }
  for (const child of suite.suites ?? []) walk(child, out);
  return out;
}

function buildReport(jsonPath) {
  const specs = walk({ suites: JSON.parse(readFileSync(jsonPath, 'utf8')).suites });
  const lines = ['# Gated spec verification', '', `Generated ${new Date().toISOString()}`, '',
    '| Spec | Result | First error line | What to check (from the spec) |', '|---|---|---|---|'];
  const counts = {};
  for (const spec of specs) {
    const id = spec.title.split(' | ')[0];
    counts[spec.status] = (counts[spec.status] ?? 0) + 1;
    const firstError = mask(spec.error).split('\n').find((l) => l.trim()) ?? '';
    lines.push(`| ${id} | ${spec.status} | ${firstError.replace(/\|/g, '/').slice(0, 140)} | ${unverifiedNote(spec.file).replace(/\|/g, '/').slice(0, 220)} |`);
  }
  lines.push('', `Totals: ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ')}`, '',
    'A spec that passes can lose its gate: delete the `test.skip(!NEW_AUTHED, ...)` line and the UNVERIFIED note.',
    'A spec that fails on a selector: fix the page object and re-run only that spec with `RUN_NEW_AUTHED=true npx playwright test <file>`.');
  writeFileSync(REPORT, lines.join('\n') + '\n');
  console.log(`\n${lines.slice(4, -4).join('\n')}\n\nReport: ${REPORT}`);
  return counts;
}

const reportOnly = args.indexOf('--report-only');
if (reportOnly >= 0) {
  buildReport(args[reportOnly + 1]);
  process.exit(0);
}

const booking = flag('--booking');
const needSetup = flag('--setup') || !existsSync('testdata/localite/created-localite.json') || !existsSync('testdata/traveler/created-traveler.json');
const plan = [
  'preflight: auth.csv complete, no placeholders',
  needSetup ? 'setup project: creates a localite, a traveler and an experience on dev' : 'setup: skipped (created-*.json found; use --setup to redo)',
  'gated logged-in specs: playwright --project=chromium --grep @authed-new with RUN_NEW_AUTHED=true',
  booking ? 'booking flow: playwright --project=booking-flow with RUN_NEW_AUTHED=true (BKG-001 pays once, then GA4-002, BKG-002)' : 'booking flow: skipped (add --booking)',
  `report: ${REPORT}`,
];
console.log(`Plan:\n${plan.map((p, i) => `  ${i + 1}. ${p}`).join('\n')}`);
if (flag('--dry-run')) process.exit(0);

if (!flag('--skip-preflight')) {
  const result = checkAuth();
  if (!result.ok) {
    console.error('\nPreflight failed. Run `node scripts/preflight-auth.mjs` for details, or pass --skip-preflight.');
    process.exit(1);
  }
}
if (needSetup && run('Setup', npx, ['playwright', 'test', '--project=setup']) !== 0) {
  console.error('\nSetup failed; the gated specs need its accounts. Fix that first (see the report above).');
  process.exit(1);
}
const env = { RUN_NEW_AUTHED: 'true', PLAYWRIGHT_JSON_OUTPUT_NAME: RESULTS };
const gated = run('Gated specs', npx, ['playwright', 'test', '--project=chromium', '--grep', '@authed-new', '--reporter=list,json'], env);
let finalStatus = gated;
if (booking) {
  finalStatus ||= run('Booking flow', npx, ['playwright', 'test', '--project=booking-flow', '--reporter=list,json'], { ...env, PLAYWRIGHT_JSON_OUTPUT_NAME: 'verify-new-booking.json' });
  if (existsSync('verify-new-booking.json')) console.log('\nBooking flow results: verify-new-booking.json (rebuild a report with --report-only)');
}
if (existsSync(RESULTS)) buildReport(RESULTS);
process.exit(finalStatus);
