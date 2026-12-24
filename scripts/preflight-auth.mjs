// Checks testdata/common/auth.csv and the optional extra logins, WITHOUT printing any value.
// It answers one question before a long run: which of the new gated specs can run on this machine?
//
// Usage: node scripts/preflight-auth.mjs        (exit 1 when auth.csv is missing, incomplete or still has placeholders)
//        node scripts/preflight-auth.mjs --json (machine-readable result on stdout)
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const REQUIRED_FIELDS = [
  'Login Email', 'Login Password', 'Login First Name', 'Login Last Name', 'Login Bio',
  'Signup Full Name', 'Signup Traveler Email', 'Signup Phone', 'Signup Password', 'Signup OTP',
  'Traveler New Password', 'Localite New Password', 'Follower Email', 'Signup Localite Email',
  'Admin Email', 'Admin Password', 'Localite Profile Picture', 'Localite Bio',
  'Localite Experiences I Host', 'Localite Zipcode',
];
const PLACEHOLDER = /example\.invalid|\bMOCK\b|\bREPLACE\b|^<.*>$/i;

/** Parse the `Field,Value` rows; comment lines (#) and the header are skipped. */
export function readAuthCsv(path = join('testdata', 'common', 'auth.csv')) {
  const rows = new Map();
  if (!existsSync(path)) return null;
  for (const line of readFileSync(path, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const match = line.match(/^"?([^",]+)"?\s*,\s*"?(.*?)"?\s*$/);
    if (match && match[1] !== 'Field') rows.set(match[1].trim(), match[2]);
  }
  return rows;
}

/** Which gated specs each login unlocks. */
const NEEDS = [
  { id: 'Setup accounts (localite + traveler)', fields: ['Signup Traveler Email', 'Signup Phone', 'Signup Password', 'Signup OTP', 'Signup Localite Email', 'Admin Email', 'Admin Password'],
    unlocks: 'EXP-003/004/005, LOC-002, PRM-002, AUTH-007, BKG-003/004/005 (they sign in as the created localite or traveler)' },
  { id: 'Admin portal login', fields: ['Admin Email', 'Admin Password'], unlocks: 'ADM-001, ADM-002, ADM-003' },
  { id: 'Booking flow (traveler pays with the Stripe test card)', fields: ['Signup Traveler Email', 'Signup Password'], unlocks: 'BKG-002 and GA4-002 (run with --booking; pays once on dev)' },
  { id: 'Partner login', env: ['PARTNER_EMAIL', 'PARTNER_PASSWORD'], unlocks: 'PRT-002' },
  { id: 'Affiliate login', env: ['AFFILIATE_EMAIL', 'AFFILIATE_PASSWORD'], unlocks: 'AFF-001' },
];

export function checkAuth() {
  const rows = readAuthCsv();
  const result = { fileFound: rows !== null, missing: [], empty: [], placeholders: [], groups: [] };
  if (rows) {
    for (const field of REQUIRED_FIELDS) {
      if (!rows.has(field)) result.missing.push(field);
      else if (!rows.get(field).trim()) result.empty.push(field);
      else if (PLACEHOLDER.test(rows.get(field).trim())) result.placeholders.push(field);
    }
  }
  const bad = new Set([...result.missing, ...result.empty, ...result.placeholders]);
  for (const need of NEEDS) {
    const problems = [
      ...(need.fields ?? []).filter((f) => !rows || bad.has(f)),
      ...(need.env ?? []).filter((name) => !process.env[name]),
    ];
    result.groups.push({ id: need.id, ready: problems.length === 0, problems, unlocks: need.unlocks });
  }
  result.ok = result.fileFound && bad.size === 0;
  return result;
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('preflight-auth.mjs')) {
  const result = checkAuth();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`auth.csv: ${result.fileFound ? 'found' : 'MISSING (copy testdata/common/auth.csv.example and fill it in)'}`);
    if (result.missing.length) console.log(`  rows missing:      ${result.missing.join(', ')}`);
    if (result.empty.length) console.log(`  rows empty:        ${result.empty.join(', ')}`);
    if (result.placeholders.length) console.log(`  still placeholder: ${result.placeholders.join(', ')}`);
    console.log('');
    for (const group of result.groups) {
      console.log(`${group.ready ? 'READY  ' : 'BLOCKED'}  ${group.id}\n         unlocks: ${group.unlocks}`);
      if (!group.ready) console.log(`         needs:   ${group.problems.join(', ')}`);
    }
    console.log(result.ok ? '\nauth.csv is complete.' : '\nauth.csv is not ready: fix the rows above (values are never printed).');
  }
  process.exit(result.ok ? 0 : 1);
}
