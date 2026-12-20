# TxAct v0.6 Launch Kit (0 → 10,000 Stars Playbook)

Ready-to-publish copy for high-leverage developer channels. Attach `docs/assets/v06-architecture.png`, `docs/assets/gui-preview.png`, or `docs/assets/txact-demo.gif` directly to each post.

## 1. Show HN

**Title:** `Show HN: TxAct – Git Worktree MVCC transactions, Rust/Ratatui TUI & auto-DPO traces for LLM agents`

**Body:**
> Most coding agents (even great CLI tools) still mutate your workspace in an irreversible linear loop. One bad patch poisons the context window, thrashes prompt caching, and leaves half-broken files behind.
>
> I built **TxAct v0.6** (Apache-2.0, zero Python runtime dependencies, optional Rust/Ratatui workspace):
> - **Real Git Worktree MVCC (`txact/core/worktree.py`)**: Every speculative branch executes in an isolated `git worktree`, detects multi-branch conflicts, commits atomically on pass, or rolls back with zero residue (seamless CoW fallback in non-Git dirs).
> - **Event-driven ReAct-Tx Loop (`txact/core/agent_loop.py`)**: Unified tool runner (`read`/`write`/`patch`/`grep`/`glob`/`shell`/`git`/`repo_map`) gated by `ask`/`auto`/`deny` permissions, auto `/compact`, and live SSE EventBus.
> - **3-Tier Deterministic Contract Gates**: Syntax/AST, Runtime/Tests, and Policy/Security block hallucinations before they enter the committed prefix.
> - **Studio Web GUI + Rust/Ratatui TUI (`txact-rs/`)**: Dark/light 3-column workbench with `Cmd/Ctrl+K` palette, pulsing HEAD SVG DAG, 14 slash commands, and Tokyo Night terminal UI.
> - **Auto-DPO Distillation**: Every aborted branch vs. committed winner exports `(chosen, rejected)` JSONL pairs automatically.
>
> On our 10-task TxBench suite: **10/10** pass rate, **93.75%** prefix cache hit rate (vs. 63.75% linear), **0.0%** hallucination escape rate. All **26/26** Python unit & Git Worktree integration tests pass in 1.05s.
>
> Repo: https://github.com/yokelyaooooo/txact  
> Try in 10s: `bash scripts/install.sh && txact run --sample-fix && txact gui`

## 2. Reddit (`r/LocalLLaMA`)

**Title:** `TxAct v0.6: Race 3 local DeepSeek-R1/Qwen2.5-Coder branches inside real Git Worktrees, rollback failures automatically, and export DPO pairs (zero deps)`

**Body:**
> If you run local coding models on multi-GPU boxes (like 4×4090), one of the biggest wins is **speculative branching + strict prefix caching** instead of single-shot linear retries.
>
> TxAct v0.6 ships:
> - Real `git worktree` isolation + atomic commit/rollback (`txact run --sample-fix`).
> - Turnkey `configs/4x4090_vllm.json` + `scripts/launch_local_vllm.sh` (local draft model proposes 3 branches, strong model/API escalates only on gate failure).
> - Automatic **93.75%** prefix cache hit rate by keeping failed branches out of the committed context.
> - Zero-labeling DPO dataset export (`txact export-dpo --out traces.jsonl`).
> - Zero-dependency dark/light Web GUI Studio (`txact gui`) + optional Rust/Ratatui TUI (`txact-rs/`).
>
> Repo: https://github.com/yokelyaooooo/txact — feedback on extra TxBench repo tasks welcome!

## 3. Reddit (`r/rust`)

**Title:** `TxAct v0.6: Adding a Rust + Ratatui TUI & Arc<str> CoW MVCC core to an open-source transactional coding agent`

**Body:**
> I'm building **TxAct**, a transactional speculative execution runtime for LLM coding agents, and just added a Rust workspace (`txact-rs/`) alongside the zero-dep Python runtime:
> - `crates/txact-core`: `Arc<str>` Copy-on-Write snapshot graph, 3-way merge, 3-tier contract verifier, Rayon parallel branch evaluation, RepoMap, and permission sandbox.
> - `crates/txact-tui`: Ratatui + Crossterm Tokyo Night 3-pane workbench (File Tree / Repo Map, Diff & DAG, Gates & Cache telemetry, Command Palette).
> - Dual-stack GitHub Actions CI (`python-test` 3.10–3.12 matrix + `rust-check` `cargo check` / `cargo test`).
>
> Build locally: `cd txact-rs && cargo build --release && cargo run -p txact-tui`. Would love code review from the Rust community on the CoW graph and Ratatui layout!

## 4. X / Twitter Thread (5 tweets)

1. Most coding agents still run an irreversible linear loop. One bad edit pollutes the context window and thrashes prompt caching. Meet **TxAct v0.6** — Git Worktree MVCC transactions + speculative branching for LLM agents. 🧵
2. Every step runs in an isolated `git worktree` (or CoW fallback). 3 branches race in parallel against deterministic Syntax/AST, Test, and Security gates. Failed branches roll back with **zero residue** in your repo.
3. On our 10-task TxBench suite:
   - Pass rate: **10/10** (vs. 0/10 linear)
   - Prefix cache hit: **93.75%** (vs. 63.75%)
   - Hallucination escape: **0.0%**
   - Auto-exported **20 DPO training pairs** per run.
4. Ships with a zero-dependency dark/light Web GUI Studio (`Cmd/Ctrl+K`, live SSE EventBus, red/green Diff, pulsing HEAD SVG DAG), 14 slash commands, AND a `txact-rs/` Rust + Ratatui TUI workbench.
5. Apache-2.0, 26/26 tests passing in 1.05s:
   `git clone https://github.com/yokelyaooooo/txact && make test && make gui`
   Star if you want transactional reliability in your coding agent!

## 5. V2EX / 掘金 / 知乎（中文首发文案）

**标题：** `开源 TxAct v0.6：给 LLM Coding Agent 加上真实 Git Worktree 事务回滚、SSE 事件流、Studio GUI 与 Rust/Ratatui TUI`

**正文：**
> 用 Codex CLI / OpenCode / Aider 写代码时，最痛的点不是模型偶发犯错，而是**线性循环不可逆**——一次语法错误或脏补丁直接污染上下文、打爆 Prompt Cache，还把工作区改得一团糟。
>
> 我开源了 **TxAct v0.6**（Apache-2.0，Python 零运行时依赖 + 可选 Rust/Ratatui 工作区）：
> - **真实 Git Worktree MVCC 隔离**：每个推测分支在独立 `git worktree` 中并行运行，自动检测多分支冲突；通过三层契约门禁（Syntax/AST、Test、Policy/Security）才原子提交，失败零残留回滚（非 Git 目录自动退回内存 CoW）。
> - **事件驱动 ReAct-Tx 循环 + SSE 推流**：统一封装 `read/write/patch/grep/glob/shell/git/repo_map`，内置 `ask/auto/deny` 权限沙箱与 `/compact` 自动压缩，实时推送到 Web GUI 与 TUI。
> - **颜值拉满的双端工作台**：深浅色三栏 Web GUI Studio（支持 `Cmd/Ctrl+K`、红绿 Diff、SVG 因果 DAG、14 项 Slash 命令）+ `txact-rs/` Rust/Ratatui Tokyo Night 终端界面。
> - **零标注自动产出 DPO 数据集**：每次分支竞速自动导出 `(chosen, rejected)` JSONL 对比学习样本，方便配合本地 4×4090 / vLLM / DeepSeek 做 LoRA/DPO 微调。
>
> **实测数据**：10 任务 TxBench 成功率 **10/10**、Prefix Cache 命中率 **93.75%**（线性基线 63.75%）、幻觉逃逸率 **0.0%**；26/26 Python 单元与真实 Git 集成测试全部通过（1.05s）。
>
> 仓库地址：https://github.com/yokelyaooooo/txact  
> 一键体验：`bash scripts/install.sh && make run-sample && make gui`
