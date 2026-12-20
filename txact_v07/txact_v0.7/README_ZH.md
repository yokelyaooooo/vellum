<div align="center">

<img src="docs/assets/hero-banner.svg" alt="TxAct Banner" width="100%"/>

# TxAct v0.7 · Liquid Glass Edition — 面向 LLM Agent 的事务级推测执行运行时

**分支推测、三层契约门禁、原子提交或零残留回滚 —— 自动导出 DPO 对比样本。**

[![CI](https://github.com/yokelyaooooo/txact/actions/workflows/ci.yml/badge.svg)](https://github.com/yokelyaooooo/txact/actions/workflows/ci.yml)
[![Python 3.10+](https://img.shields.io/badge/python-3.10%20%7C%203.11%20%7C%203.12-blue.svg)](https://www.python.org/)
[![Rust Workspace](https://img.shields.io/badge/rust-txact--rs%20(ratatui)-orange.svg)](txact-rs/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-green.svg)](LICENSE)
[![Zero Runtime Deps](https://img.shields.io/badge/python%20deps-zero-brightgreen.svg)](pyproject.toml)

[English README](README.md) · [基准评测](docs/BENCHMARKS.md) · [首发文案包](docs/LAUNCH_KIT.md) · [更新日志](CHANGELOG.md)

</div>

<img src="docs/assets/v06-architecture.png" alt="TxAct v0.7 · Liquid Glass Edition Production Architecture" width="100%"/>

## v0.6 核心升级

- **真实 Git Worktree 隔离引擎（`txact/core/worktree.py`）**：按事务分支创建/复用轻量级 `git worktree`，支持多分支冲突检测、通过门禁原子提交、失败零残留回滚；非 Git 目录自动无缝退回内存 CoW 快照。
- **端到端 ReAct-Tx 事件循环（`txact/core/agent_loop.py`）**：统一集成 `read/write/patch/grep/glob/shell/git/repo_map` 工具、`ask/auto/deny` 权限沙箱、`/compact` 自动压缩与线程安全 `EventBus`（SSE 推流至 Web GUI 与 TUI）。
- **双栈 CI/CD 与一键安装**：`.github/workflows/ci.yml` 同时覆盖 Python `3.10–3.12` 矩阵与 Rust `txact-rs`（`cargo check`/`cargo test`），新增 `scripts/install.sh` 与 `Makefile`。
- **Rust + Ratatui 工作台（`txact-rs/`）**：`txact-core`（`Arc<str>` CoW MVCC + Rayon 并行推测）与 `txact-tui`（Tokyo Night 三栏终端界面 + Command Palette）。

## 快速开始

```bash
# 1. 一键安装与环境自检
bash scripts/install.sh

# 2. 运行真实 Git Worktree 端到端自动修复演示
txact run --sample-fix

# 3. 启动深浅色三栏 Web GUI Studio（Cmd/Ctrl+K 命令面板、SVG DAG、Diff 视图）
make gui

# 4. 运行全部 26 项单元与真实 Git 集成测试
make test

# 5. 可选：本地编译原生 Rust + Ratatui TUI
cd txact-rs && cargo build --release && cargo run -p txact-tui
```

## 界面预览

| 液态玻璃 · 浅色磨砂（默认） | 液态玻璃 · 深色曜石 |
| :---: | :---: |
| <img src="docs/assets/gui-liquid-glass-light.png" alt="TxAct 液态玻璃浅色" width="100%"/> | <img src="docs/assets/gui-liquid-glass-dark.png" alt="TxAct 液态玻璃深色" width="100%"/> |

## TxBench 10 任务实测对比

| 执行模式 | 成功率 | Prefix Cache 命中率 | 幻觉逃逸率 (HER) | 回滚成本 | DPO 对比样本 |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Linear ReAct（单分支） | `0.0%` (0/10) | `63.75%` | `100.0%` | `$0.0000` | `0` |
| **TxAct v0.7 · Liquid Glass Edition（3 分支 CoW）** | **`100.0%` (10/10)** | **`93.75%`** | **`0.0%`** | **`$0.0011`** | **`20`** |

## 常用开发指令（`Makefile`）

- `make test` — 运行全部 26 项 Python 单元与 Git Worktree 集成测试
- `make run-sample` — 运行内置临时 Git 仓库自动修复演示
- `make gui` — 启动本地 Studio Web GUI（`http://127.0.0.1:8765`）
- `make tui` — 启动 Python `curses` 终端界面
- `make bench` — 运行 10 任务 TxBench 基准测试
- `make rust` — 在 `txact-rs/` 执行 `cargo check` 与 `cargo test`
