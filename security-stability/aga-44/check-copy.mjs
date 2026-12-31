// Offline only. Nothing is written or uploaded. Use immutable, isolated source/restore exports.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, readFile, readdir, realpath } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { buckets, compareBucket, compareSnapshots } from './restore.mjs';

const identity = stat => stat.dev + ':' + stat.ino;

async function inspect(path, directory = false) {
  const info = await lstat(path, { bigint: true });
  if (directory ? !info.isDirectory() : !info.isFile()) throw new Error('invalid type');
  return info;
}

async function inventory(root, expected) {
  const files = new Map();
  async function walk(relative) {
    const dir = join(root, relative);
    await inspect(dir, true);
    for (const name of await readdir(dir)) {
      const item = join(relative, name);
      const path = join(root, item);
      const stat = await lstat(path, { bigint: true });
      if (stat.isDirectory()) {
        await walk(item);
        continue;
      }
      if (!stat.isFile() || stat.nlink !== 1n || files.size >= expected) throw new Error('unexpected file');
      const hash = createHash('sha256');
      let bytes = 0n;
      for await (const chunk of createReadStream(path)) {
        hash.update(chunk);
        bytes += BigInt(chunk.length);
      }
      const final = await inspect(path);
      if (identity(final) !== identity(stat) || final.mtimeNs !== stat.mtimeNs ||
          stat.size !== bytes || !bytes) throw new Error('file changed');
      files.set(item, { bytes, digest: hash.digest('hex'), identity: identity(stat) });
    }
  }
  await walk('');
  return files;
}

async function check([source, target, ...extra]) {
  if (!source || !target || extra.length) throw new Error('usage');
  const roots = await Promise.all([source, target].map(async path => {
    await inspect(path, true);
    return realpath(path);
  }));
  const [a, b] = roots;
  if (a === b || a.startsWith(b + sep) || b.startsWith(a + sep)) throw new Error('separate exports required');
  const ids = new Set();
  const reports = [];
  for (const root of roots) {
    const file = join(root, 'snapshot.json');
    const stat = await inspect(file);
    if (!stat.size || stat.size > 1048576n || ids.has(identity(stat))) throw new Error('invalid report');
    ids.add(identity(stat));
    reports.push(JSON.parse(await readFile(file, 'utf8')));
  }
  const errors = compareSnapshots(...reports);
  if (errors.length) {
    console.error('STOP', ...errors);
    return 1;
  }
  for (const bucket of buckets) {
    const expected = reports[0].buckets[bucket].files;
    const files = await inventory(join(a, bucket), expected);
    const copies = await inventory(join(b, bucket), expected);
    if (!compareBucket(expected, files, copies)) {
      console.error('STOP', bucket, 'bytes or inventory mismatch');
      return 1;
    }
    console.log(bucket, expected, 'files verified');
  }
  console.log('Selected restore checks passed. Release approval remains separate.');
  return 0;
}

try {
  process.exitCode = await check(process.argv.slice(2));
} catch {
  // File errors may contain customer paths. Never print them.
  console.error('STOP: require distinct static exports, valid snapshots and readable photo trees without links.');
  process.exitCode = 2;
}
