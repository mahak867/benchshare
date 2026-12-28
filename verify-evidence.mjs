import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

export function digest(bytes, mode) {
  if (mode === 'git-blob') {
    return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
  }
  if (mode === 'sha256') return createHash('sha256').update(bytes).digest('hex');
  throw new Error('Unknown digest format');
}

// Never follow symlinks or derive filesystem paths from arbitrary manifest input.
// The inventory provides path-only diagnostics; it never prints file contents.
export function verifyInventory(directory, expected, mode) {
  const pattern = mode === 'git-blob' ? /^[a-f0-9]{40}$/ : mode === 'sha256' ? /^[a-f0-9]{64}$/ : null;
  if (!pattern || !expected || typeof expected !== 'object' || Array.isArray(expected) || !Object.keys(expected).length) {
    throw new Error('Invalid inventory');
  }
  for (const [name, hash] of Object.entries(expected)) {
    if (!name.split('/').every(part => /^[A-Za-z0-9_.-]+$/.test(part) && part !== '.' && part !== '..') || !pattern.test(hash)) {
      throw new Error('Invalid inventory entry');
    }
  }
  const actual = new Map();
  function walk(path, prefix = '') {
    const stat = lstatSync(path);
    if (!stat.isDirectory() || stat.isSymbolicLink()) return false;
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const name = prefix + entry.name;
      const target = join(path, entry.name);
      if (entry.isDirectory() && !entry.isSymbolicLink()) {
        if (!walk(target, name + '/')) actual.set(name, null);
      } else {
        actual.set(name, entry.isFile() && !entry.isSymbolicLink() ? digest(readFileSync(target), mode) : null);
      }
    }
    return true;
  }
  let rootPresent = true;
  try { rootPresent = walk(directory); }
  catch (error) { if (error.code === 'ENOENT' && !actual.size) rootPresent = false; else throw error; }
  const names = Object.keys(expected).sort();
  const missing = names.filter(name => !actual.has(name));
  const mismatched = names.filter(name => actual.has(name) && actual.get(name) !== expected[name]);
  const unexpected = [...actual.keys()].filter(name => !Object.hasOwn(expected, name)).sort();
  return {
    expected: names.length, matched: names.length - missing.length - mismatched.length,
    rootPresent, missing, mismatched, unexpected,
    pass: rootPresent && !missing.length && !mismatched.length && !unexpected.length,
  };
}

function json(name) { return JSON.parse(readFileSync(join(root, name), 'utf8')); }
function main() {
  const op = process.argv[2];
  if (!['toolkit', 'release', 'candidate', 'candidate-v9', 'candidate-v10', 'candidate-v11', 'candidate-v12', 'production-snapshot'].includes(op)) throw new Error('Use node verify-evidence.mjs toolkit|release|candidate|candidate-v9|candidate-v10|candidate-v11|candidate-v12|production-snapshot');
  const report = op === 'toolkit'
    ? verifyInventory(join(root, '.agents', 'skills', 'aws-amplify'), json('SKILL-EVIDENCE.json').fullGitBlobs, 'git-blob')
    : verifyInventory(op === 'production-snapshot' ? join(root, 'releases', 'v7') : join(root, 'dist'), json(op === 'candidate-v12' ? 'V12-CANDIDATE-EVIDENCE.json' : op === 'candidate-v11' ? 'V11-CANDIDATE-EVIDENCE.json' : op === 'candidate-v10' ? 'V10-CANDIDATE-EVIDENCE.json' : op === 'candidate-v9' ? 'V9-CANDIDATE-EVIDENCE.json' : op === 'candidate' ? 'CANDIDATE-EVIDENCE.json' : 'RELEASE-EVIDENCE.json').filesSha256, 'sha256');
  console.log(JSON.stringify({ check: op, ...report }, null, 2));
  process.exitCode = report.pass ? 0 : 1;
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { main(); }
  catch (error) { console.error('Evidence verification failed:', error.code ?? error.message); process.exitCode = 1; }
}
