<div align="center">

# hushspace

**离线优先的 Apple iOS 26 / macOS Tahoe Liquid Glass 空间专注与程序化声景工作室。**

免注册 · 零外部 MP3 · 零构建步骤 · 100% Web Audio API 实时合成

[**在线体验 → https://yokelyaooooo.github.io/hushspace/**](https://yokelyaooooo.github.io/hushspace/)

[English README](README.md) · [![CI](https://github.com/yokelyaooooo/hushspace/actions/workflows/ci.yml/badge.svg)](https://github.com/yokelyaooooo/hushspace/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-5cebd2.svg)](LICENSE)

<img src="assets/demo.gif" alt="hushspace 动态演示：切换五种氛围场景、专注光环与液态玻璃混音器" width="100%" />

</div>

---

## 视觉预览

### Coastal Aurora（极光海岸）· 专注光环与液态玻璃混音台
流动的海玻璃青色极光幕布倒映在峡湾水面之上，搭配多层高光边缘的 **Liquid Glass** 悬浮面板与 8 路实时程序化声景。

<img src="assets/hero-aurora.png" alt="Coastal Aurora 场景与液态玻璃混音器" width="100%" />

### Rainy Tokyo Window（雨夜东京窗景）· 动态滑落雨滴与暖色散景
柔和的琥珀与玫瑰红街景散景透过蒙雾玻璃泛着暖光，雨滴沿窗面自然滑落并留下渐隐水痕。

<img src="assets/scene-rain.png" alt="Rainy Tokyo Window 雨夜东京窗景" width="100%" />

### Sunlit Morning Forest（晨光森林）· 明亮浅色玻璃模式与 4-7-8 呼吸光球
柔和鼠尾草绿、斜射金色光束与漂浮花粉，自动搭配通透的珍珠白 **Light Glass** 浅色玻璃与柔缓律动的 **4-7-8 呼吸光球**。

<img src="assets/scene-forest.png" alt="Sunlit Morning Forest 浅色玻璃模式与呼吸光球" width="100%" />

<div align="center">
  <img src="assets/mobile-ios.png" alt="hushspace iOS 26 移动端布局 390x844" width="320" />
  <br />
  <sub><em>iOS 26 移动端布局（390×844），支持底部滑出式液态玻璃混音抽屉与悬浮胶囊 Dock</em></sub>
</div>

---

## 核心特性

- **5 套 60fps 动态程序化氛围场景**（支持 DPR 高清缩放、平滑淡入切换及 `prefers-reduced-motion` 无障碍模式）：
  1. **Coastal Aurora（极光海岸）**：多层正弦极光幕布、峡湾轮廓、星光闪烁与水面波光倒影
  2. **Rainy Tokyo Window（雨夜东京窗景）**：城市轮廓、暖琥珀/玫瑰/青色散景、窗面水珠与真实滑落雨痕
  3. **Sunlit Morning Forest（晨光森林）**：柔和鼠尾草雾气、体积光束、树冠散景与花粉微粒（默认 **Light Glass**）
  4. **Midnight Hearth（午夜壁炉）**：呼吸式暖橙余烬光晕与缓缓升腾的火星微粒
  5. **Alpine Dusk（高山暮色）**：灵感源自 macOS Sequoia/Tahoe 的桃粉薰衣草地平线与 5 层远山剪影
- **8 路纯 Web Audio API 实时合成声景**（零外部音频文件、无爆音平滑增益过渡、主输出限幅保护）：
  - **Soft Rain（轻雨）**：Paul Kellet 粉噪过滤 + 随机声像雨滴泛音
  - **Distant Thunder（远雷）**：低频棕噪底床 + 随机滚雷包络起伏
  - **Café Murmur（咖啡馆低语）**：三段 LFO 共振峰滤波 + 极轻柔瓷杯轻碰声
  - **Fireplace Crackle（壁炉噼啪）**：暖色余烬低频 + 随机木柴爆裂微瞬态
  - **Ocean Surf（海浪）**：约 9 秒不对称 LFO 潮汐起伏滤波
  - **Forest Wind（林风）**：双失谐带通滤波器模拟树冠微风穿行
  - **Vinyl Crackle（黑胶底噪）**：温暖模拟嘶声 + 细腻灰尘轻响
  - **Binaural Focus（双耳节拍）**：纯正弦双耳立体声，支持 **Alpha（10 Hz 专注）** 与 **Theta（6 Hz 放松）** 切换
- **四大空间模式**：**Focus（25:00）** / **Flow（50:00）** / **Breathe（4-7-8 呼吸）** / **Clock（实时氛围时钟）**
- **四大场景预设**：*Deep Work*、*Rainy Café*、*Midnight Reading*、*Power Nap*
- **可分享氛围房间链接**：全部状态安全序列化至 URL `#hash`（严格数值夹取与枚举白名单过滤，杜绝 XSS）
- **浅色 / 深色玻璃切换 & 全屏沉浸模式**：随时切换通透玻璃材质或隐藏混音台进入 Zen 专注状态

## 快捷键

| 按键 | 功能 |
| --- | --- |
| `Space` | 开始 / 暂停专注计时、呼吸引导或声景 |
| `1` – `5` | 快速切换 5 种氛围场景 |
| `M` | 主音量静音 / 取消静音 |
| `G` | 切换浅色 / 深色 Liquid Glass 玻璃质感 |
| `F` | 全屏 Zen 沉浸模式 |
| `Esc` | 关闭移动端混音抽屉 |

## 本地运行与测试

无需打包工具、零构建步骤、零运行时依赖。

```bash
git clone https://github.com/yokelyaooooo/hushspace.git
cd hushspace

# 启动本地静态服务（ES Modules 需通过 HTTP 打开）
python -m http.server 4173
# 浏览器访问 http://localhost:4173

# 运行语法检查与单元测试（Node.js >= 20）
npm run check
```

## 开源协议

MIT © 2026 [YokelYao](LICENSE)
