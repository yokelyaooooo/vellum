const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const yauzl = require('yauzl');
const { Store, createProject, analyze, exportBundle, nameError, fingerprint } = require('../electron/core.cjs');

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'qijian-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const store = await new Store(path.join(root, 'data')).load();
  const project = createProject('中文交付', ['正文']);
  store.state.projects.push(project); store.state.activeId = project.id;
  const source = path.join(root, '报告.txt');
  await fs.writeFile(source, '文件原始内容\nA safe delivery.');
  await store.transact(() => store.addFiles(project.id, [source]));
  project.files[0].requirementId = project.requirements[0].id;
  await store.save();
  return { root, store, project, source, target: path.join(root, '交付.zip') };
}
async function unzip(filename) {
  return new Promise((resolve, reject) => {
    yauzl.open(filename, { lazyEntries: true }, (error, zip) => {
      if (error) return reject(error);
      const contents = {};
      zip.on('error', reject); zip.on('end', () => resolve(contents));
      zip.on('entry', entry => zip.openReadStream(entry, (error, stream) => {
        if (error) return reject(error);
        const chunks = []; stream.on('data', x => chunks.push(x)); stream.on('error', reject);
        stream.on('end', () => { contents[entry.fileName] = Buffer.concat(chunks); zip.readEntry(); });
      })); zip.readEntry();
    });
  });
}
test('T01: ZIP entries, hashes, requirements and privacy match real source bytes', async t => {
  const { project, source, target } = await fixture(t);
  const before = await fs.readFile(source);
  const result = await exportBundle(project, target);
  const entries = await unzip(target);
  assert.deepEqual(Object.keys(entries).sort(), ['manifest.json', '交付清单.txt', '报告.txt'].sort());
  assert.deepEqual(entries['报告.txt'], before);
  const manifest = JSON.parse(entries['manifest.json']);
  assert.equal(manifest.files[0].sha256, crypto.createHash('sha256').update(before).digest('hex'));
  assert.equal(manifest.files[0].requirement, '正文');
  assert.ok(!entries['manifest.json'].toString().includes(source));
  assert.equal(result.count, 1); assert.deepEqual(await fs.readFile(source), before);
});
test('T02: duplicate path skipped; case and Unicode normalized output collisions block export', async t => {
  const { root, store, project, source, target } = await fixture(t);
  const skipped = await store.addFiles(project.id, [source]); assert.equal(skipped[0].skipped, true);
  const other = path.join(root, 'other.txt'); await fs.writeFile(other, 'other');
  await store.addFiles(project.id, [other]);
  project.files[0].outputName = 'Résumé.TXT'; project.files[1].outputName = 'Re\u0301sume\u0301.txt';
  assert.equal(analyze(project).ready, false);
  await assert.rejects(exportBundle(project, target), /处理/);
  await assert.rejects(fs.access(target));
});
test('T03: changed source requires explicit approval and a second change cannot be silently accepted', async t => {
  const { store, project, source, target } = await fixture(t);
  await fs.writeFile(source, '新版'); await store.check(project.id);
  assert.equal(project.files[0].status, 'changed'); await assert.rejects(exportBundle(project, target));
  await fs.writeFile(source, '又一个新版'); await assert.rejects(store.accept(project.id, project.files[0].id), /再次变化/);
  await store.check(project.id); await store.accept(project.id, project.files[0].id);
  await exportBundle(project, target); assert.equal((await unzip(target))['报告.txt'].toString(), '又一个新版');
});
test('T04: missing source is preserved as an actionable reference and blocks the bundle', async t => {
  const { store, project, source, target } = await fixture(t);
  await fs.unlink(source); await store.check(project.id);
  assert.equal(project.files[0].status, 'missing'); assert.equal(project.files.length, 1);
  await assert.rejects(exportBundle(project, target));
});
test('T05: existing destination is never overwritten; failed export cleans only its own staging', async t => {
  const { project, root, target } = await fixture(t);
  await fs.writeFile(target, 'keep me'); const marker = path.join(root, '.qijian-user-data'); await fs.mkdir(marker);
  await assert.rejects(exportBundle(project, target), { code: 'EEXIST' });
  assert.equal(await fs.readFile(target, 'utf8'), 'keep me');
  assert.deepEqual((await fs.readdir(root)).filter(n => n.startsWith('.qijian-')), ['.qijian-user-data']);
});
test('T06: cancel during snapshot leaves source untouched and no final/temporary archive', async t => {
  const { project, root, source, target } = await fixture(t); const before = await fs.readFile(source);
  const controller = new AbortController();
  await assert.rejects(exportBundle(project, target, { signal: controller.signal, progress: () => controller.abort() }));
  await assert.rejects(fs.access(target)); assert.deepEqual(await fs.readFile(source), before);
  assert.equal((await fs.readdir(root)).filter(n => n.startsWith('.qijian-')).length, 0);
});
test('T07: files changed between check and export are rejected without publishing output', async t => {
  const { project, source, target } = await fixture(t);
  await fs.writeFile(source, 'updated after check');
  await assert.rejects(exportBundle(project, target), /已更新/); await assert.rejects(fs.access(target));
});
test('T08: restart marks sources unchecked, preserves assignments, and recheck restores readiness', async t => {
  const { store, project } = await fixture(t);
  const loaded = await new Store(store.directory).load();
  assert.equal(loaded.project(project.id).files[0].status, 'unchecked');
  assert.equal(loaded.project(project.id).files[0].requirementId, project.requirements[0].id);
  await loaded.check(project.id); assert.equal(loaded.view().projects[0].ready, true);
});
test('T09: corrupt primary recovers backup without deleting corrupt evidence', async t => {
  const { store } = await fixture(t);
  await store.save(); await fs.writeFile(store.filename, '{broken');
  const restored = await new Store(store.directory).load(); assert.equal(restored.state.projects.length, 1);
  assert.match(restored.notice, /恢复/); assert.ok((await fs.readdir(store.directory)).some(n => n.includes('.corrupt-')));
});
test('T10: save failure rolls back in-memory mutation', async t => {
  const { store } = await fixture(t); const before = structuredClone(store.state);
  store.save = async () => { throw Object.assign(new Error('disk full'), { code: 'ENOSPC' }); };
  await assert.rejects(store.transact(() => { store.state.projects = []; }), /disk full/);
  assert.deepEqual(store.state, before);
});
test('T11: unsafe / reserved names rejected; standard Chinese names accepted', () => {
  for (const name of ['../a', 'a/b', 'a\\b', 'NUL.txt', 'CON', 'com1.doc', 'LPT².txt', 'a.', ' a', 'manifest.json', '交付清单.txt', 'x'.repeat(181)]) assert.ok(nameError(name), name);
  assert.equal(nameError('第一章（修订版）.pdf'), '');
});
test('T12: partial import reports failures and retains valid files without reading directories', async t => {
  const { root, store, project } = await fixture(t);
  const valid = path.join(root, '新材料.csv'); await fs.writeFile(valid, 'a,b');
  const results = await store.addFiles(project.id, [root, path.join(root, 'absent.txt'), valid]);
  assert.equal(results.filter(x => x.error).length, 2); assert.equal(results.filter(x => x.added).length, 1); assert.equal(project.files.length, 2);
});
test('T13: unfilled requirement blocks and removed reference never deletes a source', async t => {
  const { store, project, source, target } = await fixture(t);
  project.files[0].requirementId = null;
  assert.equal(analyze(project).missing.length, 1); await assert.rejects(exportBundle(project, target));
  await store.transact(() => { project.files = []; }); assert.ok((await fs.stat(source)).isFile());
});
test('T14: oversized sparse files are rejected before hashing', async t => {
  const { root } = await fixture(t); const large = path.join(root, 'large.bin');
  const handle = await fs.open(large, 'w'); await handle.truncate(1024 ** 3 + 1); await handle.close();
  await assert.rejects(fingerprint(large), /1 GB/);
});
module.exports = { unzip };
