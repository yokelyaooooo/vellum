const $ = selector => document.querySelector(selector);
const api = window.qijian;
let state = { projects: [], activeId: null }, selected = null, inspector = 'check', query = '', onlyIssues = false, working = false, toastTimer, modalSubmit, modalReturnFocus;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paths = {
  stack: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5 12 4 4L19 6"/>', circle: '<circle cx="12" cy="12" r="8"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  folder: '<path d="M3 7V5h7l2 3h9v12H3V7Z"/>', file: '<path d="M5 3h9l5 5v13H5V3Z"/><path d="M14 3v6h5M8 13h8M8 17h5"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>', down: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  history: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6M12 7v6l4 2"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3h.01"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>', refresh: '<path d="M20 9a8 8 0 0 0-14-4L3 8m0-5v5h5M4 15a8 8 0 0 0 14 4l3-3m0 5v-5h-5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>', edit: '<path d="m4 16-1 5 5-1L20 8l-4-4L4 16ZM14 6l4 4"/>',
  shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
  box: '<path d="m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 5 9-5M12 12v9M7 5l10 5"/>',
  book: '<path d="M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3V4Zm9 2v15"/>',
  briefcase: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12l9 4 9-4M12 13v5"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  alert: '<path d="m12 3 10 18H2L12 3Zm0 6v5m0 3h.01"/>', trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.file}</svg>`;
const size = n => n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(2)} GB` : n >= 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB` : n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`;
const date = s => new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
const project = () => state.projects.find(p => p.id === state.activeId) || state.projects[0];
const cmdKey = api?.platform === 'darwin' ? '⌘' : 'Ctrl';
const templates = {
  work: { name: '项目交接', requirements: ['最终成果', '源文件', '交接说明'], icon: 'briefcase', description: '成果、源文件和说明，一次交清楚。' },
  study: { name: '课程作业', requirements: ['作业正文', '附件材料', '参考资料'], icon: 'book', description: '按提交要求核对，少漏一份附件。' },
  expense: { name: '报销材料', requirements: ['费用明细', '发票', '付款凭证'], icon: 'file', description: '分散的票据，整理成一份交付。' }
};
function toast(message, error = false, undo = false) {
  clearTimeout(toastTimer);
  $('#notifications').innerHTML = `<div class="toast ${error ? 'error-toast' : ''}" role="${error ? 'alert' : 'status'}"><span>${esc(message)}</span>${undo ? '<button data-action="undo">撤销移除</button>' : ''}<button data-action="dismiss" aria-label="关闭提示">关闭</button></div>`;
  toastTimer = setTimeout(() => { $('#notifications').innerHTML = ''; }, error || undo ? 16000 : 7000);
}
async function run(action, args = {}, { silent = false } = {}) {
  if (working) return null;
  const focusId = document.activeElement?.id;
  working = true;
  $('#app').inert = true; $('#modal').inert = true;
  $('#busy').hidden = false; $('#busy-label').textContent = '正在处理…'; $('#progress').removeAttribute('value'); $('#cancel').hidden = action !== 'export'; $('#cancel').disabled = false;
  let result;
  try {
    result = await api.command(action, { projectId: project()?.id, ...args });
    if (result.state) { state = result.state; render(); }
    if (result.error) { if (!silent) toast(result.error, true); return result; }
    return result;
  } catch (e) { result = { error: e.message }; toast(e.message, true); return result; }
  finally {
    working = false; $('#app').inert = false; $('#modal').inert = false; $('#busy').hidden = true;
    if (focusId) document.getElementById(focusId)?.focus();
  }
}
function header() {
  return `<header class="app-header"><div class="brand"><div class="brand-mark">${icon('stack')}</div><div><div class="brand-name">齐件</div><div class="brand-en">QIJIAN</div></div></div><div class="header-divider"></div><span class="header-title">交付前的最后一站</span><div class="header-right"><span class="local"><i class="local-dot"></i>文件只留在本机</span><button class="button ghost" data-action="history">${icon('history')}导出记录</button><button class="icon-button" data-action="help" aria-label="使用帮助" title="使用帮助">${icon('help')}</button></div></header>`;
}
function render() {
  const p = project();
  if (selected && !p?.files.some(f => f.id === selected)) selected = null;
  $('#app').innerHTML = header() + (state.notice ? `<div class="notice" role="alert">${esc(state.notice)}</div>` : '') + (p ? workspace(p) : welcome());
}
function welcome() {
  return `<main class="welcome"><div class="welcome-hero"><div><div class="eyebrow">EVERY PIECE, IN PLACE.</div><h1>材料齐了，<br>交付就踏实了。</h1><p class="intro">把散落在各处的文件放到一起。检查有没有遗漏、重名或更新，再生成一份可以放心交出的文件包。</p><div class="welcome-actions"><button class="button" data-action="new">${icon('plus')}新建交付</button><button class="button secondary" data-action="demo">试用示例文件 ${icon('arrow')}</button></div></div><div class="paper-art" aria-hidden="true"><div class="paper">${icon('checkCircle')}<div class="paper-line"></div><div class="paper-line"></div><div class="paper-line short"></div></div><span class="paper-tag">每一份，都有着落</span></div></div><p class="template-heading">从一张常用清单开始</p><div class="templates">${Object.entries(templates).map(([key, t]) => `<button class="template" data-action="template" data-key="${key}">${icon(t.icon)}<h3>${t.name}</h3><p>${t.description}</p></button>`).join('')}</div><div class="welcome-footer"><span>${icon('shield')}原文件留在原处</span><span>${icon('lock')}无需账号，离线可用</span><span>${icon('box')}标准 ZIP，跨平台交付</span></div></main>`;
}
function workspace(p) {
  return `<nav class="project-nav" aria-label="交付清单"><div class="project-tabs">${state.projects.map(x => `<button class="project-tab ${p.id === x.id ? 'active' : ''}" data-action="select" data-id="${x.id}" aria-current="${p.id === x.id ? 'page' : 'false'}" title="${esc(x.name)}"><span class="tab-dot"></span>${esc(x.name)}</button>`).join('')}</div><button class="button ghost" data-action="new" title="新建交付">${icon('plus')}新建</button></nav><main class="workspace"><div class="page-heading"><div class="spread"><div><div class="eyebrow">DELIVERY DESK / 交付台</div><div class="heading-title"><h1>${esc(p.name)}</h1><button class="icon-button" data-action="renameProject" aria-label="重命名交付">${icon('edit')}</button></div><p>原文件留在原处，整理好的副本交给下一位。</p></div><button id="check-button" class="button secondary" data-action="check" ${!p.files.length ? 'disabled' : ''}>${icon('refresh')}检查原文件</button></div></div><div class="board"><section class="main-panel" aria-label="交付文件"><div class="list-toolbar"><h2>文件<span class="count">${p.files.length}</span></h2><span class="toolbar-spacer"></span><div class="search">${icon('search')}<input id="search" placeholder="搜索文件" aria-label="搜索文件" value="${esc(query)}"></div><button id="add-button" class="button secondary" data-action="add">${icon('plus')}添加文件</button></div><div class="filter"><button data-action="filterAll" aria-pressed="${!onlyIssues}">全部文件</button><button data-action="filterIssues" aria-pressed="${onlyIssues}">待处理${p.issues.length ? ` · ${new Set(p.issues.filter(i => i.fileId).map(i => i.fileId)).size}` : ''}</button></div><div class="row-labels" aria-hidden="true"><span>文件 / 来源</span><span>检查状态</span><span></span></div><div class="file-list" id="file-list">${fileRows(p)}</div><div id="dropzone" class="dropzone"><div class="flex">${icon('plus')}<strong>把文件拖到这里，逐份收齐</strong></div><p class="small">支持从不同文件夹添加 · 只收集引用，不移动原件</p></div><div class="panel-footer"><span>${p.files.length} 个文件 · ${size(p.size)}</span><span>本地自动保存</span></div></section><aside class="side" aria-label="交付检查与文件详情">${side(p)}</aside></div><footer class="app-foot"><span class="flex">${icon('shield')}移除或改名只影响交付清单，原文件保持不变。</span><span><button class="text-link" data-action="clone">复用这张清单</button> · <button class="text-link danger" data-action="deleteProject">移除交付</button><span class="keyboard">${cmdKey} + O</span> 添加</span></footer></main>`;
}
function fileRows(p) {
  if (!p.files.length) return `<div class="empty-list"><div class="empty-symbol">${icon('folder')}</div><h3>从第一份文件开始</h3><p>不必先复制到临时文件夹。<br>添加原文件，齐件会在导出时生成副本。</p></div>`;
  const files = p.files.filter(f => (!onlyIssues || f.issues.length) && `${f.outputName} ${f.path}`.toLowerCase().includes(query.toLowerCase()));
  if (!files.length) return '<div class="no-match">没有匹配的文件。试试其他关键词或查看全部文件。</div>';
  return files.map(f => {
    const extension = f.outputName.split('.').pop().slice(0, 5).toUpperCase();
    const type = /pdf/i.test(extension) ? 'pdf' : /csv|xls/i.test(extension) ? 'sheet' : /png|jpg|svg|jpeg/i.test(extension) ? 'image' : 'doc';
    const parent = f.path.split(/[\\/]/).slice(-2, -1)[0];
    const requirement = p.requirements.find(r => r.id === f.requirementId);
    let label = '已就绪', className = 'success', glyph = 'check';
    if (f.issues.length) { className = 'warning'; glyph = 'alert'; label = f.status === 'changed' ? '有更新' : f.status === 'missing' ? '已失联' : f.status === 'unchecked' ? '待检查' : f.status === 'error' ? '无法读取' : '名称冲突'; }
    return `<div class="file-row ${selected === f.id ? 'selected' : ''}" tabindex="0" role="button" aria-pressed="${selected === f.id}" aria-label="查看 ${esc(f.outputName)}，${label}" data-action="file" data-id="${f.id}"><div class="file-icon" data-type="${type}">${esc(extension)}</div><div><div class="file-name" title="${esc(f.outputName)}">${esc(f.outputName)}</div><div class="file-meta"><span>${size(f.size)}</span><span>·</span><span class="source" title="${esc(f.path)}">${esc(requirement?.label || parent)}</span></div></div><div class="file-state"><span class="pill ${className}">${icon(glyph)}${label}</span></div><span aria-hidden="true" class="muted">${icon('arrow')}</span></div>`;
  }).join('');
}
function side(p) {
  return `<div class="inspector-tabs" role="group" aria-label="检查与详情"><button data-action="inspectorCheck" aria-pressed="${inspector === 'check' || !selected}">交付检查</button><button data-action="inspectorFile" aria-pressed="${inspector === 'file' && !!selected}" ${!selected ? 'disabled' : ''}>文件详情</button></div>${inspector === 'file' && selected ? `<div id="detail-panel">${details(p)}</div><button class="button secondary" data-action="inspectorCheck">${icon('checkCircle')}返回交付检查 ${icon('arrow')}</button>` : `${receipt(p)}${!selected ? `<div id="detail-panel">${details(p)}</div>` : ''}`}`;
}
function receipt(p) {
  const complete = p.requirements.length - p.missing.length;
  const issueCount = p.issues.length + p.missing.length;
  return `<section class="receipt"><div class="receipt-head"><div class="receipt-kicker">PRE-FLIGHT CHECK / 交付检查</div><div class="receipt-heading"><span class="check-circle ${p.ready ? '' : 'warn'}">${icon(p.ready ? 'check' : 'box')}</span><h2>${p.ready ? '已齐备，可以交付' : p.files.length ? '再确认一下，就齐了' : '等你收齐每一份'}</h2></div><p>${p.ready ? '当前文件检查通过，导出前还会再核对一次。' : '把文件对应到材料项，帮你记住这次要交什么。'}</p></div><div class="receipt-body"><div class="spread"><span class="section-caption">必备材料 <span class="muted">${complete}/${p.requirements.length}</span></span><button class="text-link" data-action="requirements">编辑清单</button></div><div class="requirements">${p.requirements.length ? p.requirements.map(r => `<div class="requirement ${p.missing.some(m => m.id === r.id) ? 'pending' : ''}">${icon(p.missing.some(m => m.id === r.id) ? 'circle' : 'checkCircle')}<span>${esc(r.label)}</span></div>`).join('') : '<p class="mini-note">还没有必备项。可以直接收集文件，或添加一张防遗漏的清单。</p>'}</div><div class="receipt-stats"><span>交付文件</span><span>${p.files.length} 份 · ${size(p.size)}</span></div><button id="export-button" class="button export-button" data-action="export" ${!p.files.length ? 'disabled' : ''}>${icon('box')}${p.ready ? '生成交付包' : '检查并生成交付包'} ${icon('arrow')}</button><p class="receipt-bottom">ZIP 内含文件副本 + 交付清单</p>${issueCount && p.files.length ? `<div class="check-note">${p.missing.length ? `${p.missing.length} 项必备材料尚未齐备。` : ''}${p.issues.length ? `${p.issues.length} 处文件问题待处理。` : ''}${p.issues.filter(i => !i.fileId).map(i => `<br>${esc(i.message)}`).join('')}<br>选择左侧文件查看原因与处理方式。</div>` : ''}</div></section>`;
}
function details(p) {
  const f = p.files.find(f => f.id === selected);
  if (!f) return `<section class="detail"><div class="flex detail-title">${icon('file')}文件有归处，交付有依据</div><p class="hint">选择一份文件，可以修改包内名称、对应必备材料，或查看原文件位置。</p><p class="mini-note detail-hint">导出会核对文件内容；发现原稿更新时，请先确认要交付的版本。</p></section>`;
  return `<section class="detail"><div class="spread detail-title"><span>文件详情</span><button class="icon-button" data-action="deselect" aria-label="关闭文件详情">${icon('close')}</button></div><p class="detail-name">${esc(f.outputName)}</p><button class="text-link" data-action="renameFile" data-id="${f.id}">${icon('edit')} 修改包内名称</button><label for="requirement-select">对应必备材料</label><select id="requirement-select" data-id="${f.id}"><option value="">附加文件 · 不对应必备项</option>${p.requirements.map(r => `<option value="${r.id}" ${f.requirementId === r.id ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}</select><label>原文件位置</label><p class="path">${esc(f.path)}</p><label>已确认的版本</label><p class="mini-note">${size(f.size)} · ${date(f.mtimeMs)}</p>${f.issues.map(message => `<p class="issue">${esc(message)}</p>`).join('')}${f.status === 'changed' ? `<p class="mini-note">当前原稿：${size(f.current?.size || 0)} · ${date(f.current?.mtimeMs || Date.now())}</p><button class="button secondary" data-action="accept" data-id="${f.id}">确认使用更新版</button>` : ''}<div class="detail-actions"><button class="button secondary" data-action="reveal" data-id="${f.id}">${icon('folder')}定位原件</button><button class="button secondary" data-action="relink" data-id="${f.id}">重新关联</button><button class="button ghost danger" data-action="remove" data-id="${f.id}">${icon('trash')}移除引用</button></div></section>`;
}
function openModal(title, description, body, submitLabel, callback) {
  const modal = $('#modal');
  const focused = document.activeElement;
  modalReturnFocus = focused?.id ? `#${CSS.escape(focused.id)}` : focused?.dataset.action ? `[data-action="${CSS.escape(focused.dataset.action)}"]${focused.dataset.id ? `[data-id="${CSS.escape(focused.dataset.id)}"]` : ''}` : null;
  modalSubmit = callback;
  modal.innerHTML = `<form id="modal-form"><div class="modal-heading"><h2 id="modal-title">${esc(title)}</h2><button class="icon-button" type="button" data-action="closeModal" aria-label="关闭对话框">${icon('close')}</button></div>${description ? `<p class="modal-description">${esc(description)}</p>` : ''}${body}<p class="modal-error" id="modal-error" role="alert"></p>${submitLabel ? `<div class="modal-actions"><button class="button secondary" type="button" data-action="closeModal">取消</button><button class="button" type="submit">${esc(submitLabel)}</button></div>` : ''}</form>`;
  modal.setAttribute('aria-labelledby', 'modal-title'); modal.showModal();
  modal.querySelector('input,textarea')?.focus();
}
function newProject(template) {
  const t = template || { name: '', requirements: [] };
  openModal('新建交付', '先给这次交付起个名字。必备材料可选，每行一项。', `<div class="form-field"><label for="project-name">交付名称</label><input id="project-name" name="name" required maxlength="120" placeholder="例如：十月项目汇报" value="${esc(t.name)}"></div><div class="form-field"><label for="requirements-input">这次需要交什么？</label><textarea id="requirements-input" name="requirements" placeholder="汇报文件&#10;附件材料&#10;交接说明">${esc(t.requirements.join('\n'))}</textarea><p class="mini-note">每项至少对应一份可用文件，才算齐备。最多 30 项。</p></div>`, '创建交付', async form => {
    const labels = form.get('requirements').split('\n').map(s => s.trim()).filter(Boolean);
    if (labels.length > 30) return { error: '最多 30 项必备材料' };
    selected = null; query = ''; onlyIssues = false;
    return run('create', { name: form.get('name'), requirements: [...new Set(labels)] }, { silent: true });
  });
}
async function action(name, element) {
  const p = project(), fileId = element?.dataset.id;
  if (working) return;
  switch (name) {
    case 'new': return newProject();
    case 'template': return newProject(templates[element.dataset.key]);
    case 'clone': return newProject({ name: `${p.name} · 新一轮`, requirements: p.requirements.map(r => r.label) });
    case 'demo': { const r = await run('demo'); if (!r?.error) toast('已创建真实的本地示例文件，可以直接导出体验。'); return; }
    case 'select': selected = null; query = ''; onlyIssues = false; return run('select', { projectId: fileId });
    case 'file': selected = fileId; inspector = 'file'; $('#file-list').innerHTML = fileRows(p); $('.side').innerHTML = side(p); document.querySelector(`[data-action="file"][data-id="${fileId}"]`)?.focus({ preventScroll: true }); return;
    case 'deselect': inspector = 'check'; render(); return;
    case 'inspectorCheck': inspector = 'check'; render(); return;
    case 'inspectorFile': inspector = 'file'; render(); return;
    case 'filterAll': onlyIssues = false; render(); return;
    case 'filterIssues': onlyIssues = true; render(); return;
    case 'add': return addFiles();
    case 'check': { const r = await run('check'); if (!r?.error) toast(project().ready ? '检查完成，材料已齐备。' : '检查完成，请查看待处理文件和必备材料。'); return; }
    case 'export': {
      const r = await run('export');
      if (r?.blocked) { toast('尚有待处理项，请查看右侧交付检查。', true); return; }
      if (r?.exported) openModal('交付包已生成', '文件副本和交付清单已写入 ZIP。现在可以在邮件、聊天或提交系统中发送它。', `<div class="check-note success">${esc(r.exported.path)}</div><p class="mini-note">${r.exported.count} 份文件 · ${size(r.exported.size)}${r.warning ? `<br>${esc(r.warning)}` : ''}</p><div class="modal-actions"><button class="button secondary" type="button" data-action="closeModal">完成</button><button class="button" type="button" data-action="revealExport" data-export-id="${r.exported.id}" ${r.warning ? 'disabled' : ''}>${icon('folder')}在文件夹中显示</button></div>`, null);
      return;
    }
    case 'remove': { const r = await run('remove', { fileId }); if (!r?.error) toast('已移除引用，原文件仍在原处。', false, true); return; }
    case 'undo': { const r = await run('undo'); if (!r?.error) toast('引用已恢复，请重新检查原文件。'); return; }
    case 'accept': { const r = await run('accept', { fileId }); if (!r?.error) toast('已确认更新版，下次导出使用这份内容。'); return; }
    case 'reveal': case 'relink': return run(name, { fileId });
    case 'revealExport': return run('revealExport', { exportId: element.dataset.exportId, projectId: element.dataset.projectId || p.id });
    case 'renameProject': return openModal('修改交付名称', '', `<div class="form-field"><label for="rename-name">名称</label><input id="rename-name" name="name" value="${esc(p.name)}" required maxlength="120"></div>`, '保存', form => run('renameProject', { name: form.get('name') }, { silent: true }));
    case 'renameFile': {
      const f = p.files.find(f => f.id === fileId);
      return openModal('修改包内名称', '只改变导出副本的名称；原文件名称保持不变。请保留正确的扩展名。', `<div class="form-field"><label for="rename-name">包内文件名</label><input id="rename-name" name="name" value="${esc(f.outputName)}" required maxlength="180"></div>`, '保存名称', form => run('updateFile', { fileId, outputName: form.get('name') }, { silent: true }));
    }
    case 'requirements': return openModal('编辑必备材料', '每行一项。删除或改名后的材料项需要重新对应文件，已有文件会保留。', `<div class="form-field"><label for="requirements-input">材料清单</label><textarea id="requirements-input" name="requirements">${esc(p.requirements.map(r => r.label).join('\n'))}</textarea></div>`, '保存清单', form => run('requirements', { labels: form.get('requirements').split('\n') }, { silent: true }));
    case 'deleteProject': return openModal('移除这份交付？', `将移除「${p.name}」的本地清单和导出历史。原文件与已生成的 ZIP 都会保留，此操作不能撤销。`, '', '移除交付', () => run('deleteProject', {}, { silent: true }));
    case 'history': return openModal('导出记录', '最近生成的交付包。记录代表已导出，不代表已发送或对方已接收。', state.projects.flatMap(p => p.exports.map(e => ({ ...e, projectId: p.id, projectName: p.name }))).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(e => `<div class="history-entry"><div class="spread"><strong>${esc(e.projectName)}</strong><span class="small muted">${date(e.createdAt)}</span></div><p>${e.count} 个文件 · ${size(e.size)}</p><p>${esc(e.path)}</p><button class="button secondary" type="button" data-action="revealExport" data-export-id="${e.id}" data-project-id="${e.projectId}">${icon('folder')}在文件夹中显示</button></div>`).join('') || '<div class="empty-list"><div class="empty-symbol">'+icon('box')+'</div><h3>还没有导出记录</h3><p>生成第一份交付包后，会出现在这里。</p></div>', null);
    case 'help': return openModal('把每一份材料交清楚', '', `<div class="help-body"><h3>1. 收集，不搬家</h3><p>选择或拖入普通文件。最多 200 份，单份不超过 1 GB，总量不超过 2 GB。文件夹请先自行整理。</p><h3>2. 对应材料，确认版本</h3><p>选择文件后，对应右侧必备材料。重名只需修改包内名称；原稿更新后，检查并确认更新版。</p><h3>3. 导出一份可核对的 ZIP</h3><p>生成副本并附上文件名、大小与 SHA-256 校验清单，不携带本机路径。已有 ZIP 不会被覆盖。保存到本机 NTFS / APFS 磁盘；不支持硬链接的目标磁盘会报错，换到本机保存即可。</p><h3>快捷键与数据</h3><p><kbd>${cmdKey} + O</kbd> 添加文件 · <kbd>${cmdKey} + N</kbd> 新建交付 · <kbd>${cmdKey} + F</kbd> 搜索文件 · <kbd>Esc</kbd> 关闭对话框。数据保存在本机应用数据目录，不会上传。原件移动后可重新关联。导出中断不改动原件；强制结束进程可能留下 .qijian- 临时目录，可核实后手动移除。</p><p>齐件 0.1.0 · 本地文件交付工具</p></div>`, null);
    case 'closeModal': $('#modal').close(); return;
    case 'dismiss': $('#notifications').innerHTML = ''; return;
  }
}
async function addFiles(paths) {
  const r = await run('add', paths ? { paths } : {});
  if (r?.results) {
    const added = r.results.filter(x => x.added).length, skipped = r.results.filter(x => x.skipped).length, errors = r.results.filter(x => x.error);
    toast(`已添加 ${added} 份${skipped ? `，跳过 ${skipped} 份重复文件` : ''}${errors.length ? `。${errors.map(x => `${x.name}：${x.error}`).join('；')}` : ''}`, !!errors.length);
  }
}
document.addEventListener('click', event => { const target = event.target.closest('[data-action]'); if (target) action(target.dataset.action, target); });
document.addEventListener('keydown', event => {
  if (working) return;
  if ($('#modal').open) return;
  if ((event.ctrlKey || event.metaKey) && !event.altKey) {
    if (event.key.toLowerCase() === 'o' && project()) { event.preventDefault(); addFiles(); }
    if (event.key.toLowerCase() === 'n') { event.preventDefault(); newProject(); }
    if (event.key.toLowerCase() === 'f' && project()) { event.preventDefault(); $('#search').focus(); }
  }
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.file-row')) { event.preventDefault(); action('file', event.target); }
});
document.addEventListener('input', event => { if (event.target.id === 'search') { query = event.target.value; $('#file-list').innerHTML = fileRows(project()); } });
document.addEventListener('change', async event => { if (event.target.id === 'requirement-select') { const r = await run('updateFile', { fileId: event.target.dataset.id, requirementId: event.target.value || null }); if (!r?.error) toast('材料对应已保存'); } });
document.addEventListener('submit', async event => {
  if (event.target.id !== 'modal-form') return;
  event.preventDefault();
  if (!modalSubmit || working) return;
  const r = await modalSubmit(new FormData(event.target));
  if (r?.error) $('#modal-error').textContent = r.error;
  else $('#modal').close();
});
$('#modal').addEventListener('cancel', event => { if (working) event.preventDefault(); });
$('#modal').addEventListener('close', () => { const target = modalReturnFocus ? document.querySelector(modalReturnFocus) : null; (target || $('#add-button') || document.querySelector('[data-action="new"]'))?.focus({ preventScroll: true }); });
document.addEventListener('dragover', event => { event.preventDefault(); if (project() && !working) $('#dropzone')?.classList.add('dragover'); });
document.addEventListener('dragleave', event => { if (!event.relatedTarget) $('#dropzone')?.classList.remove('dragover'); });
document.addEventListener('drop', async event => {
  event.preventDefault(); $('#dropzone')?.classList.remove('dragover');
  if (!project() || working || $('#modal').open) return;
  const paths = api.paths(Array.from(event.dataTransfer.files));
  if (!paths.length) return toast('请从文件管理器拖入本机文件。', true);
  await addFiles(paths);
});
$('#cancel').addEventListener('click', () => { api.command('cancel'); $('#cancel').disabled = true; $('#busy-label').textContent = '正在取消并清理临时副本…'; });
api?.onProgress(data => { $('#busy-label').textContent = data.label; if (data.percent === null) $('#progress').removeAttribute('value'); else $('#progress').value = data.percent; });
async function init() {
  if (!api) { $('#app').innerHTML = '<main class="welcome"><h1>请在齐件桌面应用中打开</h1><p>此界面需要桌面文件访问能力。运行 npm start 启动。</p></main>'; return; }
  const r = await run('state');
  if (r?.error) return;
  if (project()?.files.length) await run('check');
}
init();


