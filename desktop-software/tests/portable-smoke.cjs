const { chromium } = require('playwright');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const net = require('node:net');
const assert = require('node:assert/strict');

(async () => {
  const probe = net.createServer();
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port; await new Promise(resolve => probe.close(resolve));
  const data = await fs.mkdtemp(path.resolve('.test-output/portable-'));
  const env = { ...process.env, QIJIAN_DATA_DIR: data }; delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(path.resolve('release/Qijian-Portable-0.1.0-x64.exe'), [`--remote-debugging-port=${port}`], { env, windowsHide: true, stdio: 'ignore' });
  let exited = false; const finished = new Promise(resolve => child.on('exit', code => { exited = true; resolve(code); }));
  let browser;
  try {
    let endpoint;
    for (let i = 0; i < 90; i++) {
      if (exited) throw new Error('Portable launcher exited before application startup');
      try { endpoint = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break; } catch { await new Promise(r => setTimeout(r, 500)); }
    }
    if (!endpoint) throw new Error('Portable application startup timed out');
    browser = await chromium.connectOverCDP(endpoint.webSocketDebuggerUrl);
    const page = browser.contexts()[0].pages()[0];
    await page.waitForSelector('.welcome');
    await page.getByRole('button', { name: '试用示例文件' }).click();
    await page.locator('#busy').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('.file-row').count(), 3);
    const state = JSON.parse(await fs.readFile(path.join(data, 'workspace/state.json'), 'utf8'));
    assert.equal(state.projects.length, 1);
    for (const f of state.projects[0].files) await fs.access(f.path);
    const session = await browser.newBrowserCDPSession();
    const closed = Promise.race([finished, new Promise(resolve => setTimeout(() => resolve('timeout'), 10000))]);
    session.send('Browser.close').catch(() => {});
    const code = await closed;
    assert.equal(code, 0);
    const report = { launcher: 'Qijian-Portable-0.1.0-x64.exe', startup: 'passed', sampleFiles: 3, persisted: true, cleanExitCode: code, method: 'Real portable self-extraction and child app startup; isolated data directory; UI and on-disk state checked' };
    await fs.writeFile('docs/portable-test-report.json', JSON.stringify(report, null, 2));
    console.log(report);
  } finally {
    await browser?.close().catch(() => {});
    if (!exited) { try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); } catch {} }
  }
})().catch(error => { console.error(error); process.exit(1); });
