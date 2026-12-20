const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const crypto = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const yazl = require('yazl');

const MAX_FILES = 200, MAX_FILE_SIZE = 1024 ** 3, MAX_TOTAL = 2 * 1024 ** 3;
const id = () => crypto.randomUUID();
const clone = value => structuredClone(value);
const canonical = value => value.normalize('NFC').toLowerCase();
const pathKey = value => process.platform === 'win32' ? value.toLowerCase() : value;
function cleanLabel(value, fallback = '') { return String(value ?? '').trim().slice(0, 120) || fallback; }
function nameError(name) {
  if (typeof name !== 'string' || !name.trim()) return '请填写包内文件名';
  if (name !== name.trim() || /[<>:"/\\|?*\x00-\x1f\x7f]/.test(name) || /[. ]$/.test(name)) return '名称含有 Windows / macOS 不支持的字符';
  if (/^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i.test(name)) return '这是系统保留名称';
  if (Buffer.byteLength(name, 'utf8') > 180) return '名称过长，请缩短到 180 UTF-8 字节以内';
  if (canonical(name) === 'manifest.json' || canonical(name) === '交付清单.txt') return '此名称保留给交付清单';
  return '';
}
function friendly(error) {
  const messages = { ENOENT: '原文件找不到，请重新关联', EACCES: '没有读取或写入权限', EPERM: '文件被占用或没有访问权限', ENOSPC: '磁盘空间不足', EEXIST: '目标已存在，请换一个名称；已有文件未覆盖', EXDEV: '目标磁盘不支持安全提交，请保存到本机磁盘', ENOTSUP: '目标磁盘不支持安全提交，请保存到本机磁盘', ABORT_ERR: '操作已取消' };
  return messages[error.code] || error.message || '操作失败，请重试';
}
async function fingerprint(filename, signal) {
  signal?.throwIfAborted();
  const before = await fsp.lstat(filename);
  if (!before.isFile() || before.isSymbolicLink()) throw new Error('只接收普通文件；文件夹和符号链接请先整理为文件');
  if (before.size > MAX_FILE_SIZE) throw new Error('单个文件不能超过 1 GB');
  const hash = crypto.createHash('sha256');
  const input = fs.createReadStream(filename, { signal });
  for await (const chunk of input) hash.update(chunk);
  const after = await fsp.lstat(filename);
  if (before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.ctimeMs !== after.ctimeMs || before.ino !== after.ino) throw new Error('读取时原文件发生变化，请保存完成后再试');
  return { size: after.size, mtimeMs: after.mtimeMs, sha256: hash.digest('hex') };
}
function createProject(name, requirements = []) {
  return { id: id(), name: cleanLabel(name, '未命名交付'), createdAt: new Date().toISOString(), requirements: requirements.slice(0, 30).map(label => ({ id: id(), label: cleanLabel(label) })).filter(r => r.label), files: [], exports: [] };
}
function analyze(project) {
  const names = new Map();
  for (const file of project.files) { const key = canonical(file.outputName); names.set(key, (names.get(key) || 0) + 1); }
  const issues = [];
  const files = project.files.map(file => {
    const errors = [];
    const invalid = nameError(file.outputName);
    if (invalid) errors.push(invalid);
    if (names.get(canonical(file.outputName)) > 1) errors.push('包内文件名重复');
    if (file.status === 'changed') errors.push('原文件有更新，等待确认');
    if (file.status === 'missing' || file.status === 'error') errors.push(file.error || '原文件不可读');
    if (file.status === 'unchecked') errors.push('需要重新检查原文件');
    for (const message of errors) issues.push({ fileId: file.id, message });
    return { ...file, issues: errors };
  });
  const missing = project.requirements.filter(r => !files.some(f => f.requirementId === r.id && !f.issues.length));
  const size = files.reduce((sum, file) => sum + file.size, 0);
  if (size > MAX_TOTAL) issues.push({ message: '交付包原始文件总量不能超过 2 GB' });
  return { ...clone(project), files, missing, issues, size, ready: files.length > 0 && !issues.length && !missing.length };
}

class Store {
  constructor(directory) { this.directory = directory; this.filename = path.join(directory, 'state.json'); this.state = { version: 1, projects: [], activeId: null }; this.notice = ''; }
  async load() {
    await fsp.mkdir(this.directory, { recursive: true });
    let raw;
    try { raw = await fsp.readFile(this.filename, 'utf8'); }
    catch (e) { if (e.code === 'ENOENT') return this; throw e; }
    const parse = text => {
      const s = JSON.parse(text);
      if (s.version !== 1 || !Array.isArray(s.projects) || s.projects.length > 100) throw new Error('不支持的数据格式');
      for (const p of s.projects) {
        if (typeof p.id !== 'string' || typeof p.name !== 'string' || !Array.isArray(p.files) || p.files.length > MAX_FILES || !Array.isArray(p.requirements) || !Array.isArray(p.exports)) throw new Error('数据结构损坏');
        for (const f of p.files) if (typeof f.path !== 'string' || typeof f.outputName !== 'string' || typeof f.sha256 !== 'string') throw new Error('文件记录损坏');
      }
      return s;
    };
    try { this.state = parse(raw); }
    catch {
      await fsp.copyFile(this.filename, `${this.filename}.corrupt-${Date.now()}`);
      try { this.state = parse(await fsp.readFile(`${this.filename}.bak`, 'utf8')); this.recovered = true; this.notice = '上次数据异常，已恢复上一份备份；损坏文件已保留。'; }
      catch { throw new Error(`本地记录损坏，已保留原始数据。请备份并检查 ${this.directory}`); }
    }
    for (const p of this.state.projects) for (const f of p.files) f.status = 'unchecked';
    return this;
  }
  view() { return { ...clone(this.state), projects: this.state.projects.map(analyze), notice: this.notice }; }
  project(projectId) { const p = this.state.projects.find(p => p.id === projectId); if (!p) throw new Error('交付清单不存在'); return p; }
  async save() {
    const tmp = `${this.filename}.${id()}.tmp`;
    try {
      const handle = await fsp.open(tmp, 'wx', 0o600);
      try { await handle.writeFile(JSON.stringify(this.state, null, 2)); await handle.sync(); } finally { await handle.close(); }
      // Back up the last committed version. The canonical file is replaced only after a complete write.
      if (!this.recovered) { try { await fsp.copyFile(this.filename, `${this.filename}.bak`); } catch (e) { if (e.code !== 'ENOENT') throw e; } }
      await fsp.rename(tmp, this.filename);
      this.recovered = false;
    } finally { await fsp.rm(tmp, { force: true }).catch(() => {}); }
  }
  async transact(fn) {
    const old = clone(this.state);
    try { const result = await fn(); await this.save(); return result; }
    catch (e) { this.state = old; throw e; }
  }
  async addFiles(projectId, paths, progress = () => {}) {
    const p = this.project(projectId), results = [];
    if (!Array.isArray(paths) || paths.length > MAX_FILES) throw new Error('一次最多添加 200 个文件');
    for (let i = 0; i < paths.length; i++) {
      const filename = paths[i];
      progress({ label: `读取文件 ${i + 1} / ${paths.length}`, percent: Math.round(i / paths.length * 100) });
      try {
        if (typeof filename !== 'string' || !path.isAbsolute(filename)) throw new Error('无效的文件路径');
        const absolute = path.resolve(filename);
        if (p.files.some(f => pathKey(f.path) === pathKey(absolute))) { results.push({ name: path.basename(filename), skipped: true }); continue; }
        if (p.files.length >= MAX_FILES) throw new Error('每份交付最多 200 个文件');
        const stat = await fingerprint(absolute);
        if (p.files.reduce((n, f) => n + f.size, 0) + stat.size > MAX_TOTAL) throw new Error('总量不能超过 2 GB');
        p.files.push({ id: id(), path: absolute, outputName: path.basename(absolute).normalize('NFC'), ...stat, status: 'ready', requirementId: null, addedAt: new Date().toISOString() });
        results.push({ name: path.basename(filename), added: true });
      } catch (e) { results.push({ name: path.basename(String(filename)), error: friendly(e) }); }
    }
    return results;
  }
  async check(projectId, progress = () => {}, signal) {
    const p = this.project(projectId);
    for (let i = 0; i < p.files.length; i++) {
      const f = p.files[i];
      progress({ label: `检查原文件 ${i + 1} / ${p.files.length}`, percent: Math.round(i / p.files.length * 100) });
      try {
        const current = await fingerprint(f.path, signal);
        f.status = current.sha256 === f.sha256 ? 'ready' : 'changed'; f.current = current; delete f.error;
      } catch (e) { if (signal?.aborted) throw e; f.status = e.code === 'ENOENT' ? 'missing' : 'error'; f.error = friendly(e); delete f.current; }
    }
    return analyze(p);
  }
  async accept(projectId, fileId) {
    const f = this.project(projectId).files.find(f => f.id === fileId);
    if (!f) throw new Error('文件不存在');
    const current = await fingerprint(f.path);
    if (!f.current || current.sha256 !== f.current.sha256) throw new Error('原文件再次变化，请重新检查后确认');
    Object.assign(f, current, { status: 'ready' }); delete f.current; delete f.error;
  }
}

async function exportBundle(project, target, { signal, progress = () => {} } = {}) {
  const summary = analyze(project);
  if (!summary.ready) throw new Error('请先处理待检查项，并补齐必备材料');
  if (!path.isAbsolute(target) || path.extname(target).toLowerCase() !== '.zip') throw new Error('请选择 .zip 文件路径');
  const parent = path.dirname(target);
  // The only recursive cleanup target is our own mkdtemp result, never a source or user-selected directory.
  const staging = await fsp.mkdtemp(path.join(parent, '.qijian-'));
  const zipPath = path.join(staging, 'bundle.zip');
  const entries = [];
  try {
    for (let i = 0; i < project.files.length; i++) {
      signal?.throwIfAborted();
      const f = project.files[i], snapshot = path.join(staging, `${i}.snapshot`);
      progress({ label: `制作副本 ${i + 1} / ${project.files.length}`, percent: Math.round(i / project.files.length * 70) });
      const current = await fingerprint(f.path, signal);
      if (current.sha256 !== f.sha256) throw new Error(`${f.outputName} 已更新，请重新检查并确认版本`);
      await pipeline(fs.createReadStream(f.path), fs.createWriteStream(snapshot, { flags: 'wx', mode: 0o600 }), { signal });
      const copied = await fingerprint(snapshot, signal);
      if (copied.sha256 !== f.sha256) throw new Error(`${f.outputName} 在复制期间发生变化，请重试`);
      entries.push({ file: f, snapshot, sha256: copied.sha256, size: copied.size });
    }
    signal?.throwIfAborted();
    const createdAt = new Date().toISOString();
    const manifest = { format: 'qijian/1', name: project.name, createdAt, files: entries.map(e => ({ name: e.file.outputName, size: e.size, sha256: e.sha256, requirement: project.requirements.find(r => r.id === e.file.requirementId)?.label || null })) };
    const receipt = [`齐件 · ${project.name}`, `生成时间：${createdAt}`, `文件：${entries.length} 份`, '', ...manifest.files.map((f, i) => `${i + 1}. ${f.name}${f.requirement ? `  [${f.requirement}]` : ''}\n   ${f.size} bytes · SHA-256 ${f.sha256}`), '', '仅包含本次确认的文件副本。此清单不代表已经发送或被接收。', 'manifest.json 可用于核对文件内容；不包含原文件的本机路径。'].join('\r\n');
    const zip = new yazl.ZipFile();
    const onAbort = () => zip.outputStream.destroy(new Error('操作已取消'));
    signal?.addEventListener('abort', onAbort, { once: true });
    zip.on('error', e => zip.outputStream.destroy(e));
    try {
      progress({ label: '压缩并写入交付清单', percent: 80 });
      const written = pipeline(zip.outputStream, fs.createWriteStream(zipPath, { flags: 'wx', mode: 0o600 }), { signal });
      for (const e of entries) zip.addFile(e.snapshot, e.file.outputName, { mtime: new Date(e.file.mtimeMs), mode: 0o100644 });
      zip.addBuffer(Buffer.from(JSON.stringify(manifest, null, 2)), 'manifest.json');
      zip.addBuffer(Buffer.from(receipt), '交付清单.txt');
      zip.end();
      await written;
    } finally { signal?.removeEventListener('abort', onAbort); }
    signal?.throwIfAborted();
    const handle = await fsp.open(zipPath, 'r+'); try { await handle.sync(); } finally { await handle.close(); }
    // Hard-link publishes the finished archive atomically and fails if a destination already exists.
    try { await fsp.link(zipPath, target); }
    catch (e) { if (['EPERM', 'EXDEV', 'ENOTSUP', 'EOPNOTSUPP'].includes(e.code)) throw new Error('目标磁盘不支持安全提交或没有写入权限，请换到本机可写的 NTFS / APFS 文件夹'); throw e; }
    progress({ label: '交付包已生成', percent: 100 });
    return { id: id(), path: target, createdAt, count: entries.length, size: (await fsp.stat(zipPath)).size, manifest };
  } finally { await fsp.rm(staging, { recursive: true, force: true }).catch(() => {}); }
}

module.exports = { Store, createProject, analyze, fingerprint, exportBundle, nameError, friendly, cleanLabel, id, MAX_FILES };
