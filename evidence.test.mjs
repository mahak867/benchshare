import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, verifyInventory } from './verify-evidence.mjs';

test('Git blob SHA matches the canonical empty blob; sha256 matches the empty file', () => {
  assert.equal(digest(Buffer.alloc(0), 'git-blob'), 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391');
  assert.equal(digest(Buffer.alloc(0), 'sha256'), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
});

test('evidence inventory reports good, missing, mismatched and extra files without contents', t => {
  const root = mkdtempSync(join(tmpdir(), 'benchshare-evidence-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const content = Buffer.from('fictional proof fixture\r\n');
  const expected = { 'SKILL.md': digest(content, 'git-blob'), 'references/demo.md': digest(content, 'git-blob') };
  mkdirSync(join(root, 'references'));
  writeFileSync(join(root, 'SKILL.md'), content);
  writeFileSync(join(root, 'references', 'demo.md'), content);
  assert.deepEqual(verifyInventory(root, expected, 'git-blob'), {
    expected: 2, matched: 2, rootPresent: true, missing: [], mismatched: [], unexpected: [], pass: true,
  });
  rmSync(join(root, 'SKILL.md'));
  writeFileSync(join(root, 'references', 'demo.md'), 'changed');
  writeFileSync(join(root, 'unexpected.txt'), 'extra');
  const report = verifyInventory(root, expected, 'git-blob');
  assert.equal(report.pass, false);
  assert.deepEqual(report.missing, ['SKILL.md']);
  assert.deepEqual(report.mismatched, ['references/demo.md']);
  assert.deepEqual(report.unexpected, ['unexpected.txt']);
  assert.equal(report.matched, 0);
});

test('verification rejects a malicious path and reports an absent installation as missing', () => {
  const expected = { 'SKILL.md': digest(Buffer.alloc(0), 'git-blob') };
  assert.throws(() => verifyInventory('.', {'../outside': expected['SKILL.md']}, 'git-blob'), /Invalid inventory entry/);
  const result = verifyInventory(join(tmpdir(), 'benchshare-never-installed-fixture-2a8d733f'), expected, 'git-blob');
  assert.equal(result.pass, false);
  assert.equal(result.rootPresent, false);
  assert.deepEqual(result.missing, ['SKILL.md']);
});

// The archived production bytes must remain reproducible even after candidate source changes.
test('production v7 snapshot and candidate inventory stay distinct and the archived files match all four hashes', () => {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const production = JSON.parse(readFileSync(join(root, 'RELEASE-EVIDENCE.json'), 'utf8'));
  const candidate = JSON.parse(readFileSync(join(root, 'CANDIDATE-EVIDENCE.json'), 'utf8'));
  assert.equal(production.release, 'v7');
  assert.equal(candidate.release, 'v8-candidate');
  assert.equal(candidate.deploymentId, null);
  assert.notEqual(candidate.filesSha256['desk.js'], production.filesSha256['desk.js']);
  assert.equal(candidate.filesSha256['match.js'], production.filesSha256['match.js']);
  assert.equal(verifyInventory(join(root, 'releases', 'v7'), production.filesSha256, 'sha256').pass, true);
});

// Retain the original installation scope instead of silently replacing historical evidence.
test('pinned full toolkit manifest is a strict superset of all historically verified blob IDs', () => {
  const doc = JSON.parse(readFileSync(new URL('./SKILL-EVIDENCE.json', import.meta.url), 'utf8'));
  assert.match(doc.verifiedUpstreamCommit, /^[a-f0-9]{40}$/);
  assert.equal(Object.keys(doc.gitBlobs).length, 87);
  assert.equal(Object.keys(doc.fullGitBlobs).length, 101);
  for (const [name, digest] of Object.entries(doc.gitBlobs)) assert.equal(doc.fullGitBlobs[name], digest);
});
