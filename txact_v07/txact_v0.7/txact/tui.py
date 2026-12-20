"""Zero-dependency Terminal UI (TUI) for TxAct v0.2.

Provides:
- render_dashboard_text(): deterministic text snapshot (used for --headless / CI / tests)
- run_tui(): interactive curses terminal UI with fallback to static dashboard if non-TTY
"""

from __future__ import annotations

import curses
import sys
from pathlib import Path
from typing import Optional

from .core import BranchStatus, HybridRouter, TrajectoryExporter, TxRuntime
from .demo_scenarios import create_demo_session


def render_dashboard_text(
    task: str,
    runtime: TxRuntime,
    router: HybridRouter,
    exporter: TrajectoryExporter,
    width: int = 78,
) -> str:
    """Render a clean split-panel ASCII/Unicode dashboard without external dependencies."""
    line = "─" * width
    m = runtime.metrics
    lines = [
        f"┌{line}┐",
        f"│ {'TxAct v0.2  ·  Transactional Speculative Execution TUI':<{width - 2}} │",
        f"├{line}┤",
        f"│ Task: {task[:width - 9]:<{width - 8}} │",
        f"│ HEAD: {runtime.graph.head_id:<14} Hash: {runtime.graph.head.state_hash:<14} Local Ratio: {router.local_routing_ratio*100:5.1f}% {'':<{max(0, width - 61)}}│",
        f"├{line}┤",
        f"│ {'DAG Nodes (Causal Transaction Graph)':<{width - 2}} │",
    ]
    for node in runtime.graph.nodes.values():
        marker = "●" if node.node_id == runtime.graph.head_id else "○"
        status_tag = node.status.value.upper()
        label = node.action.label if node.action else "root"
        score = f"{node.verification.score:.2f}" if node.verification else " -- "
        row = f"{marker} {node.node_id:<12} {status_tag:<9} score={score}  {label}"
        lines.append(f"│ {row[:width - 2]:<{width - 2}} │")

    lines.extend(
        [
            f"├{line}┤",
            f"│ {'Metrics & Prefix Cache Telemetry':<{width - 2}} │",
            f"│ Committed: {m.committed_tx:<3}  Aborted: {m.aborted_tx:<3}  Rollbacks: {m.rollback_events:<3}  Pairs: {len(exporter.pairs):<3} {'':<{max(0, width - 55)}}│",
            f"│ Cache Hit: {m.prefix_cache_hit_ratio*100:5.1f}%   HER: {m.hallucination_escape_rate*100:4.1f}%   Cost: ${m.total_cost_usd:.5f}   Elapsed: {m.total_elapsed_ms:.2f}ms {'':<{max(0, width - 68)}}│",
            f"├{line}┤",
            f"│ {'Keys: [r] Race 3 Branches   [u] Rollback HEAD   [e] Export DPO   [q] Quit':<{width - 2}} │",
            f"└{line}┘",
        ]
    )
    return "\n".join(lines)


def _curses_main(stdscr: curses.window) -> None:
    curses.curs_set(0)
    task, runtime, contract, router, exporter = create_demo_session()
    msg = "Ready. Press [r] to run speculative 3-branch race."

    while True:
        stdscr.clear()
        max_y, max_x = stdscr.getmaxyx()
        width = max(50, min(90, max_x - 2))
        text = render_dashboard_text(task, runtime, router, exporter, width=width)
        for idx, row in enumerate(text.splitlines()):
            if idx < max_y - 2:
                stdscr.addstr(idx, 0, row[: max_x - 1])
        if max_y >= 2:
            stdscr.addstr(min(max_y - 1, len(text.splitlines())), 0, f"Status: {msg}"[: max_x - 1])
        stdscr.refresh()

        ch = stdscr.getch()
        if ch in (ord("q"), ord("Q")):
            break
        if ch in (ord("r"), ord("R")):
            cands = router.propose_local(runtime.graph.head.snapshot, task, n=3)
            winner, evaluated = runtime.race_branches(cands, contract)
            pairs = exporter.harvest_race(task, winner, evaluated)
            if winner:
                msg = f"Committed {winner.node_id} (score={winner.verification.score:.2f}); exported {len(pairs)} pairs."
            else:
                msg = "All branches aborted; rolled back atomically."
        elif ch in (ord("u"), ord("U")):
            parent = runtime.graph.head.parent_id
            if parent:
                runtime.graph.rollback_to(parent)
                msg = f"Rolled back HEAD to {parent}."
            else:
                msg = "Already at tx_root."
        elif ch in (ord("e"), ord("E")):
            out = exporter.write_jsonl(Path("txact_dpo_traces.jsonl"))
            msg = f"Exported {len(exporter.pairs)} pairs -> {out}"


def run_tui(headless: bool = False) -> str:
    """Launch interactive curses TUI, or print static snapshot when headless/non-TTY."""
    if headless or not sys.stdout.isatty():
        task, runtime, contract, router, exporter = create_demo_session()
        cands = router.propose_local(runtime.graph.head.snapshot, task, n=3)
        winner, evaluated = runtime.race_branches(cands, contract)
        exporter.harvest_race(task, winner, evaluated)
        out = render_dashboard_text(task, runtime, router, exporter)
        print(out)
        return out

    curses.wrapper(_curses_main)
    return ""
