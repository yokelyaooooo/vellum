const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');
const { Store, createProject, exportBundle, friendly, cleanLabel, nameError, id } = require('./core.cjs');

let window, store, busy = false, controller;
const pageURL = pathToFileURL(path.join(__dirname, '../src/index.html')).href;
if (process.env.QIJIAN_DATA_DIR && path.isAbsolute(process.env.QIJIAN_DATA_DIR)) app.setPath('userData', process.env.QIJIAN_DATA_DIR);
const locked = app.requestSingleInstanceLock();
if (!locked) app.quit();
app.on('second-instance', () => { if (window) { if (window.isMinimized()) window.restore(); window.show(); window.focus(); } });
const progress = value => { if (window && !window.isDestroyed()) window.webContents.send('progress', value); };
function validSender(event) { if (event.sender !== window?.webContents || event.senderFrame?.url !== pageURL) throw new Error('无效的窗口请求'); }
function fileFor(projectId, fileId) { const f = store.project(projectId).files.find(f => f.id === fileId); if (!f) throw new Error('文件不存在'); return f; }

async function command(action, args = {}) {
  const projectId = args.projectId;
  switch (action) {
    case 'state': return { state: store.view() };
    case 'create': {
      if (store.state.projects.length >= 100) throw new Error('最多保留 100 份交付，请先移除旧清单');
      const p = createProject(args.name, Array.isArray(args.requirements) ? args.requirements : []);
      await store.transact(() => { store.state.projects.push(p); store.state.activeId = p.id; }); break;
    }
    case 'select': await store.transact(() => { store.project(projectId); store.state.activeId = projectId; }); break;
    case 'renameProject': await store.transact(() => { store.project(projectId).name = cleanLabel(args.name, '未命名交付'); }); break;
    case 'deleteProject': await store.transact(() => { store.project(projectId); store.state.projects = store.state.projects.filter(p => p.id !== projectId); store.state.activeId = store.state.projects[0]?.id || null; }); break;
    case 'requirements': await store.transact(() => {
      const p = store.project(projectId);
      if (!Array.isArray(args.labels) || args.labels.length > 30) throw new Error('最多 30 项必备材料');
      const unique = [...new Set(args.labels.map(v => cleanLabel(v)).filter(Boolean))];
      p.requirements = unique.map(label => p.requirements.find(r => r.label === label) || { id: id(), label });
      for (const f of p.files) if (!p.requirements.some(r => r.id === f.requirementId)) f.requirementId = null;
    }); break;
    case 'add': {
      let paths = args.paths;
      if (!paths) {
        const selected = await dialog.showOpenDialog(window, { title: '添加交付文件', properties: ['openFile', 'multiSelections', 'dontAddToRecent'] });
        if (selected.canceled) return { canceled: true, state: store.view() };
        paths = selected.filePaths;
      }
      const results = await store.transact(() => store.addFiles(projectId, paths, progress));
      return { state: store.view(), results };
    }
    case 'check': await store.transact(() => store.check(projectId, progress)); break;
    case 'accept': await store.transact(() => store.accept(projectId, args.fileId)); break;
    case 'updateFile': await store.transact(() => {
      const f = fileFor(projectId, args.fileId), p = store.project(projectId);
      if (args.outputName !== undefined) { const err = nameError(args.outputName); if (err) throw new Error(err); f.outputName = args.outputName.normalize('NFC'); }
      if (args.requirementId !== undefined) { if (args.requirementId !== null && !p.requirements.some(r => r.id === args.requirementId)) throw new Error('材料项不存在'); f.requirementId = args.requirementId; }
    }); break;
    case 'relink': {
      const f = fileFor(projectId, args.fileId);
      const selected = await dialog.showOpenDialog(window, { title: `重新关联：${f.outputName}`, properties: ['openFile', 'dontAddToRecent'] });
      if (selected.canceled) return { canceled: true, state: store.view() };
      await store.transact(async () => {
        const { fingerprint } = require('./core.cjs');
        const location = selected.filePaths[0];
        if (store.project(projectId).files.some(other => other.id !== f.id && (process.platform === 'win32' ? other.path.toLowerCase() === location.toLowerCase() : other.path === location))) throw new Error('此文件已在清单中');
        const current = await fingerprint(location);
        f.path = location; f.current = current; f.status = current.sha256 === f.sha256 ? 'ready' : 'changed'; delete f.error;
      }); break;
    }
    case 'remove': {
      const p = store.project(projectId), removed = structuredClone(fileFor(projectId, args.fileId));
      await store.transact(() => { p.files = p.files.filter(f => f.id !== args.fileId); });
      // Undo data stays in main memory; renderer never supplies arbitrary records.
      store.undo = { projectId, file: removed };
      return { state: store.view(), undo: true };
    }
    case 'undo': {
      if (!store.undo) throw new Error('没有可撤销的移除');
      const { projectId: undoProject, file } = store.undo;
      await store.transact(() => { const p = store.project(undoProject); if (p.files.length >= 200 || p.files.some(f => f.path === file.path)) throw new Error('文件已重新加入或清单已满'); p.files.push({ ...file, status: 'unchecked' }); });
      store.undo = null; break;
    }
    case 'reveal': {
      const f = fileFor(projectId, args.fileId); await fs.access(f.path); shell.showItemInFolder(f.path); break;
    }
    case 'revealExport': {
      const record = store.project(projectId).exports.find(e => e.id === args.exportId);
      if (!record) throw new Error('导出记录不存在'); await fs.access(record.path); shell.showItemInFolder(record.path); break;
    }
    case 'export': {
      const p = store.project(projectId);
      controller = new AbortController();
      await store.transact(() => store.check(projectId, progress, controller.signal));
      if (!store.view().projects.find(x => x.id === projectId).ready) return { state: store.view(), blocked: true };
      const suggested = p.name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').replace(/[. ]+$/, '').slice(0, 60) || '交付';
      const chosen = await dialog.showSaveDialog(window, { title: '生成交付包', defaultPath: `${suggested}-${new Date().toISOString().slice(0, 10)}.zip`, filters: [{ name: 'ZIP 交付包', extensions: ['zip'] }] });
      if (chosen.canceled) return { canceled: true, state: store.view() };
      const result = await exportBundle(p, chosen.filePath, { signal: controller.signal, progress });
      let warning;
      try { await store.transact(() => { p.exports.unshift(result); p.exports = p.exports.slice(0, 20); }); }
      catch { warning = `交付包已生成于 ${result.path}，但本地历史记录保存失败。请在文件管理器核实，不要重复导出。`; }
      return { state: store.view(), exported: result, warning };
    }
    case 'demo': {
      if (store.state.projects.length >= 100) throw new Error('清单已满');
      const dir = await fs.mkdtemp(path.join(store.directory, 'example-'));
      const names = ['项目说明.txt', '费用明细.csv', '交接说明.md'];
      await fs.writeFile(path.join(dir, names[0]), '齐件示例材料\n这是真实的本地示例文件，可以安全地尝试检查与导出。\n');
      await fs.writeFile(path.join(dir, names[1]), '\uFEFF项目,金额,说明\n打印,48,课程汇报\n材料,120,模型制作\n');
      await fs.writeFile(path.join(dir, names[2]), '# 交接说明\n\n1. 查看项目说明\n2. 核对费用明细\n3. 保留交付包\n');
      await store.transact(async () => {
        const p = createProject('课程汇报 · 示例', ['项目说明', '费用明细', '交接说明']);
        store.state.projects.push(p); store.state.activeId = p.id;
        await store.addFiles(p.id, names.map(n => path.join(dir, n)), progress);
        p.files.forEach((f, i) => { f.requirementId = p.requirements[i].id; });
      }); break;
    }
    default: throw new Error('不支持的操作');
  }
  return { state: store.view() };
}

ipcMain.handle('command', async (event, action, args) => {
  try {
    validSender(event);
    if (action === 'cancel') { controller?.abort(); return { canceled: true }; }
    if (busy) return { error: '正在处理上一项操作，请稍候' };
    busy = true;
    try { return await command(action, args); } finally { busy = false; controller = null; }
  } catch (e) { return { error: friendly(e), state: store?.view() }; }
});

async function createWindow() {
  window = new BrowserWindow({ width: 1260, height: 850, minWidth: 920, minHeight: 650, show: false, title: '齐件 · 交付台', backgroundColor: '#f7f8f5', icon: path.join(__dirname, '../assets/icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.webContents.session.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  window.on('close', event => { if (busy) { event.preventDefault(); progress({ label: '操作尚未完成，请等待；导出可点击取消', percent: null }); } });
  window.on('closed', () => { window = null; });
  await window.loadFile(path.join(__dirname, '../src/index.html'));
  window.show();
}
app.whenReady().then(async () => {
  if (!locked) return;
  store = await new Store(path.join(app.getPath('userData'), 'workspace')).load();
  const template = [
    ...(process.platform === 'darwin' ? [{ label: '齐件', submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'quit' }] }] : []),
    { label: '编辑', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: '视图', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }] }
  ];
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate(template) : null);
  await createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
}).catch(error => { dialog.showErrorBox('齐件无法启动', friendly(error)); app.quit(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
