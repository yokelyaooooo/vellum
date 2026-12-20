# VelvetNote

**在线演示（Live Demo）：https://yokelyaooooo.github.io/velvetnote/**

一款极致克制、本地优先的 **Notion × ChatGPT** 静谧写作空间与块级画布。打开即写 —— 无需注册、无广告与追踪、零运行时依赖，数据 100% 实时保存在浏览器本地。

![VelvetNote 浅色主界面](assets/hero-light.png)

## 核心亮点

- **Notion × ChatGPT 静谧奢感设计** —— 纯白纸感画布（`#ffffff`）搭配暖雾灰侧边栏（`#f7f7f5`）、极细发丝线边框、磨砂半透明顶栏，以及丝滑切换的曜石深色模式（`#181818` / `#1f1f1f`）。
- **流畅块级编辑器** —— 支持 `H1–H3` 标题、待办清单、无序列表、提示框（Callout）、折叠面板（Toggle）、引用、带复制按钮的代码块、分割线、可编辑表格，以及**内嵌交互式迷你看板（Mini Kanban）**。
- **斜杠命令菜单（`/`）** —— 在任意空白行输入 `/` 即可用键盘搜索并插入各类内容块。
- **全能拖拽排序** —— 悬停块左侧拖拽手柄（`⋮⋮`）重排文档结构；看板卡片支持跨 *To Do / In Progress / Done* 三列拖拽，也支持按钮一键左右移动。
- **ChatGPT 风格底部悬浮速记栏** —— 随手记录想法，或输入 `/todo`、`/callout`、`/code js`、`/quote`、`/table`、`/kanban` 回车即可丝滑追加为当前页的内容块。
- **`Cmd/Ctrl + K` 聚光灯命令面板** —— 一键跳转页面、新建笔记、切换深色模式、切换单页字体（**Sans / Serif / Mono**）、切换全宽排版与导入导出。
- **双向链接（`[[页面标题]]`）与反向链接面板** —— 输入 `[[页面标题]]` 自动生成可点击跳转胶囊，并在目标页面底部汇总引用上下文。
- **安全可移植** —— 一键导出纯净 `.md`、防 XSS 的独立 `.html` 与打印级 PDF（`@media print`），并支持导入本地 `.md` 文件。

## 动态演示

![VelvetNote 操作演示](assets/demo.gif)

| 迷你看板与斜杠命令菜单 | 曜石深色模式与 `Cmd+K` 面板 |
| :---: | :---: |
| ![Q1 Launch 看板与斜杠菜单](assets/kanban-slash.png) | ![深色模式与聚光灯面板](assets/dark-palette.png) |

## 常用快捷键

| 快捷键 | 功能 |
| --- | --- |
| `Cmd/Ctrl + K` | 打开聚光灯命令面板 |
| `/`（在块内输入） | 唤出斜杠插入菜单 |
| `Cmd/Ctrl + \` | 展开 / 收起侧边栏 |
| `Cmd/Ctrl + Z` | 撤销 |
| `Cmd/Ctrl + Shift + Z` | 重做 |
| `Enter`（底部速记栏） | 将内容作为新块追加到当前页 |

## 本地运行与测试

纯原生 ES Modules，无需任何打包步骤：

```bash
git clone https://github.com/yokelyaooooo/velvetnote.git
cd velvetnote
npm test

# 启动本地静态服务器
python3 -m http.server 8000
```

浏览器访问 `http://localhost:8000` 即可体验。

## 开源协议

[MIT](LICENSE)
