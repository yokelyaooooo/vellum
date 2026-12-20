# Changelog

## v0.6.0 — 2026-12-20

### Added
- `txact/core/worktree.py`: Production `WorktreeEngine` for real `git worktree` isolation, parallel branch conflict detection, atomic commit on gate pass, clean zero-residue rollback on gate fail, and automatic in-memory CoW fallback for non-Git directories.
- `txact/core/agent_loop.py`: Event-driven `ReActTxLoop`, thread-safe `EventBus` with SSE streaming (`to_sse()`), permission-gated `ToolExecutor` (`read`, `write`, `patch`, `grep`, `glob`, `shell`, `git`, `repo_map`), automatic context compaction, and built-in `run_sample_fix_demo()`.
- CLI `txact run --task "..." [--repo .] [--branches 3] [--sample-fix]`.
- Web GUI `/api/run-task` endpoint and live `EventBus` event replay in `/api/events`.
- Dual-stack `.github/workflows/ci.yml` running Python `3.10–3.12` matrix + Rust `txact-rs` (`cargo check` / `cargo test`).
- `scripts/install.sh` one-command installer/self-check and `Makefile` (`test`, `gui`, `tui`, `bench`, `run-sample`, `rust`, `clean`).
- Integration test suites `tests/test_worktree.py` and `tests/test_agent_loop.py` (**26/26** tests passing).
- Refreshed `docs/assets/v06-architecture.png`, `docs/LAUNCH_KIT.md`, `README.md`, and `README_ZH.md`.

## v0.5.0 — 2026-12-20

### Added
- `txact-rs/` Rust Workspace (`crates/txact-core` + `crates/txact-tui` Ratatui Tokyo Night 3-pane workbench; zero-TODO source ready for `cargo build --release`).
- `txact/features.py`: AST `RepoMap`, `PermissionPolicy` (`ask`/`auto`/`deny` + audit log), `SessionStore` JSON persistence, `ContextCompactor`, unified diff helper, and 14 Slash commands.
- Beautified 3-column dark/light Web GUI Studio (`txact/gui/`) with `Cmd/Ctrl+K` Command Palette, pulsing HEAD SVG DAG, and red/green code Diff viewer.
- Rendered UI previews `docs/assets/gui-preview.png` and `docs/assets/tui-preview.png`.

## v0.4.0 — 2026-12-20

### Added
- `txact/providers/openai_compat.py`: Production-grade `OpenAICompatibleProvider` with exponential backoff retries, markdown-fence JSON extraction, and fallback chaining across vLLM, Ollama, SGLang, DeepSeek API, and OpenAI endpoints.
- `configs/4x4090_vllm.json` & `scripts/launch_local_vllm.sh`: Turnkey dual-node local `4×RTX 4090` config.
- `txact/bench/`: Expanded **TxBench** with **10 reproducible multi-scenario tasks**.
- `docs/BENCHMARKS.md`, `docs/LAUNCH_KIT.md`, and `.github/workflows/release.yml`.

## v0.3.0 — 2026-12-20
- Added `docs/assets/` (`hero-banner.svg`, `architecture.svg`, `benchmark.png`, `txact-demo.gif`, `txact-demo.mp4`) and bilingual `README.md` / `README_ZH.md`.

## v0.2.0 — 2026-12-20
- Added multi-file CoW 3-way merge, `GitWorktreeAdapter`, 3-tier contract gates, MCP reversible plugin registry, `curses` TUI, REST/SSE Web GUI, and unified CLI.

## v0.1.0 — 2026-12-20
- Initial minimal MVCC CausalGraph, Contract verification, and contrastive JSONL exporter.
