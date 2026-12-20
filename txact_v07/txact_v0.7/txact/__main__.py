"""Unified CLI entrypoint for TxAct v0.6: demo, run, tui, gui, bench, export-dpo."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import List, Optional

from .bench import run_benchmark
from .core import ReActTxLoop, run_sample_fix_demo
from .demo_scenarios import create_demo_session
from .gui.server import serve_gui
from .tui import run_tui


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        prog="txact",
        description="TxAct v0.6 — Transactional Speculative Execution Runtime for LLM Agents",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_demo = sub.add_parser("demo", help="Run offline 3-branch speculative auth-fix demo")
    p_demo.add_argument("--json", action="store_true", help="Output JSON telemetry")

    p_run = sub.add_parser("run", help="Run end-to-end ReAct-Tx loop with Git Worktree isolation")
    p_run.add_argument("--task", default="", help="Task description to run")
    p_run.add_argument("--repo", default=".", help="Target repository directory")
    p_run.add_argument("--branches", type=int, default=3, help="Speculative branch count")
    p_run.add_argument("--sample-fix", action="store_true", help="Run built-in temporary Git repo bug-fix demo")

    p_tui = sub.add_parser("tui", help="Launch interactive terminal UI")
    p_tui.add_argument("--headless", action="store_true", help="Print static snapshot and exit")

    p_gui = sub.add_parser("gui", help="Start local web GUI server")
    p_gui.add_argument("--host", default="127.0.0.1")
    p_gui.add_argument("--port", type=int, default=8765)

    p_bench = sub.add_parser("bench", help="Run reproducible TxBench comparison")
    p_bench.add_argument("--iterations", type=int, default=5)
    p_bench.add_argument("--json", action="store_true")

    p_exp = sub.add_parser("export-dpo", help="Run demo race and export contrastive JSONL")
    p_exp.add_argument("--out", default="txact_dpo_traces.jsonl")

    args = parser.parse_args(argv)

    if args.command == "demo":
        task, runtime, contract, router, exporter = create_demo_session()
        cands = router.propose_local(runtime.graph.head.snapshot, task, n=3)
        winner, evaluated = runtime.race_branches(cands, contract)
        pairs = exporter.harvest_race(task, winner, evaluated)
        payload = {
            "task": task,
            "winner": winner.to_record() if winner else None,
            "all_branches": [n.to_record() for n in evaluated],
            "metrics": runtime.metrics.to_dict(),
            "router": router.stats(),
            "contrastive_pairs_exported": len(pairs),
        }
        print(json.dumps(payload, indent=2, ensure_ascii=False))
        return 0

    if args.command == "run":
        if args.sample_fix or not args.task:
            res = run_sample_fix_demo()
            print(json.dumps(res, indent=2, ensure_ascii=False))
            return 0
        _, runtime, contract, router, exporter = create_demo_session()
        loop = ReActTxLoop(repo_root=Path(args.repo))
        res = loop.run_task(
            task=args.task,
            runtime=runtime,
            contract=contract,
            router=router,
            exporter=exporter,
            branches=max(1, args.branches),
        )
        print(json.dumps(res, indent=2, ensure_ascii=False))
        return 0

    if args.command == "tui":
        run_tui(headless=args.headless)
        return 0

    if args.command == "gui":
        serve_gui(host=args.host, port=args.port)
        return 0

    if args.command == "bench":
        res = run_benchmark(iterations=max(1, args.iterations))
        print(json.dumps(res, indent=2, ensure_ascii=False))
        return 0

    if args.command == "export-dpo":
        task, runtime, contract, router, exporter = create_demo_session()
        cands = router.propose_local(runtime.graph.head.snapshot, task, n=3)
        winner, evaluated = runtime.race_branches(cands, contract)
        exporter.harvest_race(task, winner, evaluated)
        out = exporter.write_jsonl(Path(args.out))
        print(json.dumps({"exported": len(exporter.pairs), "path": str(out)}, ensure_ascii=False))
        return 0

    return 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
