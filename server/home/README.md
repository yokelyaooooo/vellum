# Yokel · 星落

[yokel.pro](https://yokel.pro/) 的单页互动短片。桌面可滚动或按方向键，手机可上下滑动。点击天空落星，点羊或猫点亮星座。声音默认关闭；“关于我”中可切换减少动态效果。

离线预览：用浏览器直接打开本目录的 `Yokel.html`，无需启动服务。`npm run build` 同时生成这个文件和线上使用的 `dist/`。

## 开发与验证

在 `home` 目录使用 Node.js 22.12+ 或 24，以及安装了 Playwright 和 Chromium 的 Python 3：

```powershell
npm ci
npm run dev
```

```powershell
python -m pip install playwright
python -m playwright install chromium
npm run build
npm test
```

浏览器测试默认在回环地址上临时启动静态服务，读取 `dist/`。设置 `HOME_URL=https://yokel.pro/` 可测试部署版本。测试会实际播放 24 秒。

- 署名与自我介绍：`index.html`。字幕、时长和镜头曲线：`src/sequence.js`。
- `src/scene.js` 负责镜头，`src/sky.frag` 负责天光，`src/lights.js` 负责流星和萤火，`src/sound.js` 负责合成声音。无 WebGL 时回退到同一组图片。
- `art/` 是原始绘制脚本。成品已在 `public/_yokel/`，正常开发和发布不需要重新绘制。若修改图层，先安装 `numpy`、`opencv-python`、`Pillow`，再执行 `npm run art`。

## 发布

在本机完成构建和测试后，PowerShell 执行 `.\deploy\publish.ps1`。依赖已配置的 `yokel-pro` SSH 别名、服务器 Docker Compose、`sdnet`、`jq` 和现有 APISIX 配置。

站点位于服务器 `/opt/yokel-home`。容器 `yokel-home` 只在 Docker 网络内监听 8080，没有 `ports`。`deploy/route.json` 仅在初次发布时注册 `yokel.pro` 的 `/` 和 `/_yokel/*`，其余服务路径保持独立。不要给主页设置 `/*`。

后续发布会切换 `www/current`，旧版本保留在 `www/releases`，上一个版本由 `www/previous` 指向。若要回退静态文件，在服务器上确认 `previous` 对应目标版本后执行：

```bash
cd /opt/yokel-home/www
test -s previous/index.html && sudo ln -s "$(readlink previous)" .rollback && sudo mv -Tf .rollback current
```

此操作只切回页面资源，不改变网关、镜像或 Nginx 配置。
