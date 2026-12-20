# 齐件 Qijian

把散落的材料，整理成可以放心交付的一包。

齐件是一个离线桌面工具：按清单收集不同目录的文件，检查缺项、包内重名、原文件更新和失联，生成包含文件副本、交付清单与 SHA-256 摘要的标准 ZIP。原文件始终留在原处。

![齐件交付台](docs/screenshots/11-overview.png)

## 直接使用 Windows 版本

- [免安装版](release/Qijian-Portable-0.1.0-x64.exe)
- [安装版](release/Qijian-Setup-0.1.0-x64.exe)
- [解包后的程序](release/win-unpacked/Qijian.exe)

本轮产物为未签名内部试用版本。Windows 11 x64 已运行验证；macOS 需要在 Mac 上构建和验证，不能把本机 Windows 的测试当成双平台测试。

第一次打开可点“试用示例文件”，会生成真实、明确标注的本地材料，能够完整体验检查与导出。自己的材料可以从文件管理器拖入，或点“添加文件”。

## 开发运行

需要 Node.js 24 与 npm。依赖版本已锁定。

```sh
npm ci
npm start
npm test
npm run test:ui
```

`npm start` 启动真正的 Electron 桌面程序。直接在浏览器打开 HTML 不具备本机文件能力。启动脚本会移除开发宿主遗留的 `ELECTRON_RUN_AS_NODE` 环境变量。

## 构建

```sh
# Windows 主机
npm run dist:win

# macOS 主机：Intel 和 Apple Silicon 的 DMG / ZIP
npm run dist:mac

# macOS 主机：仅 ZIP
npm run dist:mac:zip
```

产物放在 `release`。构建缓存默认放在项目内 `.build-cache`，规避本机旧全局缓存跨盘重命名错误；也可设置 `ELECTRON_BUILDER_CACHE`。

`.github/workflows/build.yml` 提供 Windows / macOS 双系统构建，可在仓库中手动触发；本轮没有上传仓库或远程执行 workflow。默认 Mac CI 构建未签名，正式发布时请配置 Developer ID、签名和公证，以及 Windows 签名流程。Mac 构建命令在 Windows 上会被 electron-builder 明确拒绝。

对打包后 Windows 程序重复完整 UI 流程：

```powershell
$env:QIJIAN_EXECUTABLE = (Resolve-Path 'release\win-unpacked\Qijian.exe').Path
npm run test:ui
```

## 文件与数据行为

- 收集的是引用，导出时才创建副本；移除、包内改名都不改变源文件。
- 必备材料项要对应至少一份可用文件。额外附件可不对应必备项，但也必须通过检查。
- 更新检测按文件内容摘要，不猜测哪个文件是业务上的最终版本。失联可重新关联。
- 最多 200 份文件，单份 1 GiB，总量 2 GiB；不递归文件夹，不支持符号链接。
- ZIP 内有 `manifest.json` 和 `交付清单.txt`，不包含本机源路径；不会清除文档自身可能含有的作者等元数据。
- 导出不覆盖旧包。目标目录使用 NTFS / APFS 等支持硬链接的本机磁盘；FAT/exFAT 或权限不足时改到本机可写位置保存。
- 正常失败/取消会清理本次临时副本；强制结束可能留下目标目录中的 `.qijian-*`，请核实后手动删除。不自动扫描或删除残留。
- 所有记录在 Electron `userData/workspace`，保存 JSON 与上一份备份。无云同步、账号、遥测。原文件不包含在状态备份中。
- 可预先创建一个绝对路径文件夹并设置 `QIJIAN_DATA_DIR` 使用独立数据目录，适合测试或便携使用。免安装版默认仍使用系统应用数据目录。

## 交付文档

- [调研证据与待验证假设](research.md)
- [四个候选及选择理由](ideas.md)
- [开发 PRD 与安全语义](PRD.md)
- [设计方向](docs/DESIGN-BRIEF.md)、[UI 规格与截图](docs/UI-SPEC.md)
- [测试、构建与剩余限制](docs/validation.md)

生产代码为 `electron` 和 `src`；`tests` 使用临时文件夹，验证文件内容与界面行为。原始产品假设仍需真实用户试用，不以测试通过宣称市场验证完成。
