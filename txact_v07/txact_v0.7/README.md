<div align="center">

<img src="docs/assets/hero-banner.svg" alt="TxAct Banner" width="100%"/>

# TxAct v0.7 · Liquid Glass Edition — Transactional Speculative Execution Runtime for LLM Agents

**Branch, Verify, Commit or Rollback with Zero Residue — plus Auto-DPO Distillation.**

[![CI](https://github.com/yokelyaooooo/txact/actions/workflows/ci.yml/badge.svg)](https://github.com/yokelyaooooo/txact/actions/workflows/ci.yml)
[![Python 3.10+](https://img.shields.io/badge/python-3.10%20%7C%203.11%20%7C%203.12-blue.svg)](https://www.python.org/)
[![Rust Workspace](https://img.shields.io/badge/rust-txact--rs%20(ratatui)-orange.svg)](txact-rs/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-green.svg)](LICENSE)
[![Zero Runtime Deps](https://img.shields.io/badge/python%20deps-zero-brightgreen.svg)](pyproject.toml)

[中文文档 (README_ZH.md)](README_ZH.md) · [Benchmarks](docs/BENCHMARKS.md) · [Launch Kit](docs/LAUNCH_KIT.md) · [Changelog](CHANGELOG.md)

</div>

<img src="docs/assets/v06-architecture.png" alt="TxAct v0.7 · Liquid Glass Edition Production Architecture" width="100%"/>

## What's New in v0.6

- **Real Git Worktree MVCC (`txact/core/worktree.py`)**: Isolated per-branch `git worktree` snapshots with parallel conflict detection, atomic commit on gate pass, zero-residue rollback on gate fail, and automatic in-memory Copy-on-Write fallback in non-Git directories.
- **Event-Driven ReAct-Tx Loop (`txact/core/agent_loop.py`)**: Unified tool runner (`read`, `write`, `patch`, `grep`, `glob`, `shell`, `git`, `repo_map`), `ask`/`auto`/`deny` permission sandbox, auto `/compact`, and thread-safe `EventBus` streaming SSE events to Web GUI & TUI.
- **Dual-Stack CI & One-Command Setup**: Python `3.10–3.12` matrix + Rust `txact-rs` (`cargo check` / `cargo test`), `scripts/install.sh`, and `Makefile`.
- **Rust + Ratatui Workbench (`txact-rs/`)**: `txact-core` (`Arc<str>` CoW MVCC, Rayon parallel branches) + `txact-tui` (Tokyo Night 3-pane workbench with Command Palette).

## Quickstart

```bash
# 1. One-command install & self-check
bash scripts/install.sh

# 2. Run real Git Worktree end-to-end sample fix demo
txact run --sample-fix

# 3. Launch dark/light Web GUI Studio (Cmd/Ctrl+K palette, SVG DAG, Diff viewer)
make gui

# 4. Run all 26 unit & Git integration tests
make test

# 5. Optional: Build native Rust + Ratatui TUI
cd txact-rs && cargo build --release && cargo run -p txact-tui
```

## Studio Web GUI & TUI Previews

| Liquid Glass · Light Frosted (Default) | Liquid Glass · Dark Obsidian |
| :---: | :---: |
| <img src="docs/assets/gui-liquid-glass-light.png" alt="TxAct Liquid Glass Light" width="100%"/> | <img src="docs/assets/gui-liquid-glass-dark.png" alt="TxAct Liquid Glass Dark" width="100%"/> |

## TxBench (10 Reproducible Tasks)

| Execution Mode | Success Rate | Prefix Cache Hit | Hallucination Escape Rate | Rollback Cost | DPO Pairs |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Linear ReAct (1-branch) | `0.0%` (0/10) | `63.75%` | `100.0%` | `$0.0000` | `0` |
| **TxAct v0.7 · Liquid Glass Edition (3-branch CoW)** | **`100.0%` (10/10)** | **`93.75%`** | **`0.0%`** | **`$0.0011`** | **`20`** |

## Key Commands (`Makefile`)

- `make test` — Run all 26 Python unit & Git Worktree integration tests
- `make run-sample` — Run built-in end-to-end temporary Git repo bug-fix demo
- `make gui` — Launch local Studio Web GUI (`http://127.0.0.1:8765`)
- `make tui` — Launch Python `curses` terminal UI
- `make bench` — Run 10-task TxBench suite
- `make rust` — Run `cargo check` and `cargo test` inside `txact-rs/`
