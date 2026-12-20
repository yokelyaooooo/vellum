"""Event-driven end-to-end ReAct-Tx agent loop with SSE EventBus and tool executor."""

from __future__ import annotations

import json
import queue
import re
import subprocess
import tempfile
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

from ..features import ContextCompactor, PermissionMode, PermissionPolicy, RepoMap
from .contracts import Contract, GateCheck, build_three_tier_contract
from .distill import TrajectoryExporter
from .graph import ActionSpec
from .router import BackendConfig, HybridRouter, MockBackend, ModelTier
from .runtime import TxRuntime
from .state import StateSnapshot
from .worktree import WorktreeEngine, WorktreeOutcome


@dataclass
class TxEvent:
    """Structured event emitted across the ReAct-Tx loop and streamed via SSE."""

    seq: int
    kind: str
    payload: Dict[str, Any]
    ts: float = field(default_factory=time.time)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "seq": self.seq,
            "ts": self.ts,
            "kind": self.kind,
            "payload": self.payload,
        }

    def to_sse(self) -> str:
        return f"event: {self.kind}\ndata: {json.dumps(self.to_dict(), ensure_ascii=False)}\n\n"


class EventBus:
    """Thread-safe event bus with bounded history and live SSE subscriber queues."""

    def __init__(self, max_history: int = 256) -> None:
        self._lock = threading.Lock()
        self._seq = 0
        self._max_history = max_history
        self._history: List[TxEvent] = []
        self._subscribers: List[queue.Queue[TxEvent]] = []

    def emit(self, kind: str, payload: Optional[Dict[str, Any]] = None) -> TxEvent:
        with self._lock:
            self._seq += 1
            ev = TxEvent(seq=self._seq, kind=kind, payload=dict(payload or {}))
            self._history.append(ev)
            if len(self._history) > self._max_history:
                self._history = self._history[-self._max_history :]
            for sub in list(self._subscribers):
                try:
                    sub.put_nowait(ev)
                except queue.Full:
                    pass
            return ev

    def history(self, since_seq: int = 0) -> List[TxEvent]:
        with self._lock:
            return [e for e in self._history if e.seq > since_seq]

    def subscribe(self) -> queue.Queue[TxEvent]:
        q: queue.Queue[TxEvent] = queue.Queue(maxsize=128)
        with self._lock:
            self._subscribers.append(q)
        return q

    def unsubscribe(self, q: queue.Queue[TxEvent]) -> None:
        with self._lock:
            if q in self._subscribers:
                self._subscribers.remove(q)


class ToolExecutor:
    """Unified tool runner gated by PermissionPolicy (ask / auto / deny)."""

    def __init__(
        self,
        root: Path,
        permission: Optional[PermissionPolicy] = None,
        bus: Optional[EventBus] = None,
    ) -> None:
        self.root = Path(root).resolve()
        self.permission = permission or PermissionPolicy(PermissionMode.AUTO)
        self.bus = bus

    def execute(self, tool: str, args: Dict[str, Any]) -> Dict[str, Any]:
        allowed, reason = self._authorize(tool, args)
        if not allowed:
            result = {"ok": False, "tool": tool, "blocked": True, "reason": reason}
            if self.bus:
                self.bus.emit("tool_blocked", result)
            return result

        handlers: Dict[str, Callable[[Dict[str, Any]], Dict[str, Any]]] = {
            "read": self._tool_read,
            "write": self._tool_write,
            "patch": self._tool_patch,
            "grep": self._tool_grep,
            "glob": self._tool_glob,
            "shell": self._tool_shell,
            "git": self._tool_git,
            "repo_map": self._tool_repo_map,
        }
        fn = handlers.get(tool)
        if fn is None:
            return {"ok": False, "tool": tool, "error": f"unknown tool: {tool}"}

        res = fn(args)
        res.setdefault("tool", tool)
        if self.bus:
            self.bus.emit("tool_result", {"tool": tool, "ok": res.get("ok", False)})
        return res

    def _authorize(self, tool: str, args: Dict[str, Any]) -> Tuple[bool, str]:
        if tool == "shell":
            cmd = str(args.get("command", ""))
            return self.permission.evaluate_command(cmd)
        if tool in ("write", "patch"):
            path = str(args.get("path", ""))
            return self.permission.evaluate_command(f"{tool} {path}")
        if tool == "git":
            sub = args.get("args", ["status"])
            sub_str = " ".join(sub) if isinstance(sub, list) else str(sub)
            return self.permission.evaluate_command(f"git {sub_str}")
        # Read-only tools (read, grep, glob, repo_map) are safe in auto/ask; blocked only in deny
        if self.permission.mode == PermissionMode.DENY:
            return False, "Denied by active permission mode (deny)."
        return True, "Read-only tool allowed."

    def _safe_path(self, rel: str) -> Path:
        target = (self.root / rel).resolve()
        if not str(target).startswith(str(self.root)):
            raise ValueError(f"path escapes workspace root: {rel}")
        return target

    def _tool_read(self, args: Dict[str, Any]) -> Dict[str, Any]:
        try:
            target = self._safe_path(str(args["path"]))
            text = target.read_text(encoding="utf-8")
            return {"ok": True, "path": args["path"], "content": text, "bytes": len(text.encode("utf-8"))}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def _tool_write(self, args: Dict[str, Any]) -> Dict[str, Any]:
        try:
            target = self._safe_path(str(args["path"]))
            target.parent.mkdir(parents=True, exist_ok=True)
            content = str(args.get("content", ""))
            target.write_text(content, encoding="utf-8")
            return {"ok": True, "path": args["path"], "bytes": len(content.encode("utf-8"))}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def _tool_patch(self, args: Dict[str, Any]) -> Dict[str, Any]:
        try:
            target = self._safe_path(str(args["path"]))
            old = str(args["old"])
            new = str(args["new"])
            content = target.read_text(encoding="utf-8")
            if old not in content:
                return {"ok": False, "error": "patch target text not found"}
            updated = content.replace(old, new, 1)
            target.write_text(updated, encoding="utf-8")
            return {"ok": True, "path": args["path"], "replaced": True}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def _tool_grep(self, args: Dict[str, Any]) -> Dict[str, Any]:
        pattern = re.compile(str(args.get("pattern", "")))
        matches: List[Dict[str, Any]] = []
        for path in sorted(self.root.rglob("*")):
            if not path.is_file() or any(p in path.parts for p in (".git", "__pycache__")):
                continue
            try:
                for lineno, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
                    if pattern.search(line):
                        matches.append({
                            "path": path.relative_to(self.root).as_posix(),
                            "line": lineno,
                            "text": line[:160],
                        })
            except UnicodeDecodeError:
                continue
        return {"ok": True, "matches": matches[:50], "count": len(matches)}

    def _tool_glob(self, args: Dict[str, Any]) -> Dict[str, Any]:
        pat = str(args.get("pattern", "*.py"))
        files = [
            p.relative_to(self.root).as_posix()
            for p in sorted(self.root.rglob(pat))
            if p.is_file() and not any(x in p.parts for x in (".git", "__pycache__"))
        ]
        return {"ok": True, "files": files[:200], "count": len(files)}

    def _tool_shell(self, args: Dict[str, Any]) -> Dict[str, Any]:
        cmd = str(args.get("command", ""))
        timeout = int(args.get("timeout", 15))
        try:
            res = subprocess.run(
                cmd,
                shell=True,
                cwd=self.root,
                capture_output=True,
                text=True,
                timeout=timeout,
                check=False,
            )
            return {
                "ok": res.returncode == 0,
                "returncode": res.returncode,
                "stdout": res.stdout[-2000:],
                "stderr": res.stderr[-2000:],
            }
        except subprocess.TimeoutExpired:
            return {"ok": False, "error": f"timeout after {timeout}s"}

    def _tool_git(self, args: Dict[str, Any]) -> Dict[str, Any]:
        sub_args = args.get("args", ["status", "--short"])
        if isinstance(sub_args, str):
            sub_args = sub_args.split()
        res = subprocess.run(
            ["git", *sub_args],
            cwd=self.root,
            capture_output=True,
            text=True,
            check=False,
        )
        return {
            "ok": res.returncode == 0,
            "stdout": res.stdout[-2000:],
            "stderr": res.stderr[-2000:],
        }

    def _tool_repo_map(self, _args: Dict[str, Any]) -> Dict[str, Any]:
        files: Dict[str, str] = {}
        for path in sorted(self.root.rglob("*.py")):
            if ".git" in path.parts or "__pycache__" in path.parts:
                continue
            files[path.relative_to(self.root).as_posix()] = path.read_text(encoding="utf-8")
        return {"ok": True, "symbols": RepoMap.build(StateSnapshot(files=files))}


class ReActTxLoop:
    """Unified event-driven ReAct-Tx execution loop with MVCC, gates & auto-compact."""

    def __init__(
        self,
        repo_root: Optional[Path] = None,
        permission_mode: PermissionMode = PermissionMode.AUTO,
        max_messages_before_compact: int = 12,
        bus: Optional[EventBus] = None,
    ) -> None:
        self.repo_root = Path(repo_root).resolve() if repo_root else None
        self.bus = bus or EventBus()
        self.permission = PermissionPolicy(permission_mode)
        self.max_messages_before_compact = max_messages_before_compact
        self.messages: List[Dict[str, str]] = []
        self.worktrees = WorktreeEngine(self.repo_root) if self.repo_root else WorktreeEngine()
        self.tools = ToolExecutor(self.repo_root or Path("."), self.permission, self.bus)

    def _maybe_compact(self) -> bool:
        if len(self.messages) <= self.max_messages_before_compact:
            return False
        before = len(self.messages)
        compacted, dropped = ContextCompactor.compact(self.messages, keep_last=4)
        self.messages = compacted
        self.bus.emit("context_compacted", {"before": before, "after": len(compacted), "dropped": dropped})
        return True

    def run_task(
        self,
        task: str,
        runtime: TxRuntime,
        contract: Contract,
        router: HybridRouter,
        exporter: TrajectoryExporter,
        branches: int = 3,
        candidate_actions: Optional[List[ActionSpec]] = None,
    ) -> Dict[str, Any]:
        """Run one complete event-driven ReAct-Tx cycle with SSE telemetry."""
        self.messages.append({"role": "user", "content": task})
        self.bus.emit("task_started", {"task": task, "branches": branches})

        # 1. Inspect workspace via tools (repo_map + glob)
        inspected: Dict[str, Any] = {}
        if self.repo_root and self.repo_root.exists():
            inspected["glob"] = self.tools.execute("glob", {"pattern": "*.py"})
            inspected["repo_map"] = self.tools.execute("repo_map", {})

        # 2. Auto-compact if conversation exceeds budget
        compacted = self._maybe_compact()

        # 3. Propose speculative candidates
        cands = candidate_actions if candidate_actions is not None else router.propose_local(
            runtime.graph.head.snapshot, task, n=max(1, branches)
        )
        self.bus.emit("branches_proposed", {"count": len(cands), "labels": [c.label for c in cands]})

        # 4. Evaluate in MVCC CoW runtime
        winner, evaluated = runtime.race_branches(cands, contract)
        for node in evaluated:
            self.bus.emit(
                "branch_evaluated",
                {
                    "node_id": node.node_id,
                    "label": node.action.label if node.action else "root",
                    "status": node.status.value,
                    "passed": bool(node.verification and node.verification.passed),
                },
            )

        # 5. Materialize winner via WorktreeEngine (real git worktree or CoW fallback)
        wt_outcome: Optional[WorktreeOutcome] = None
        if winner is not None:
            handle = self.worktrees.snapshot(winner.node_id)
            parent = runtime.graph.nodes.get(winner.parent_id or "tx_root", winner)
            diff_keys = parent.snapshot.diff_keys(winner.snapshot)
            updates = {k: winner.snapshot.files.get(k) for k in diff_keys}
            self.worktrees.apply_files(handle, updates)
            wt_outcome = self.worktrees.merge_or_rollback(
                handle,
                passed=True,
                message=f"txact({winner.node_id}): {winner.action.label if winner.action else 'commit'}",
            )
            self.bus.emit(
                "worktree_outcome",
                {
                    "tx_id": wt_outcome.tx_id,
                    "committed": wt_outcome.committed,
                    "rolled_back": wt_outcome.rolled_back,
                    "commit_sha": wt_outcome.commit_sha,
                    "reason": wt_outcome.reason,
                },
            )

        # 6. Harvest DPO contrastive pairs
        pairs = exporter.harvest_race(task, winner, evaluated)
        committed = wt_outcome.committed if wt_outcome else False
        sha = wt_outcome.commit_sha if wt_outcome else None
        self.bus.emit("task_completed", {"committed": committed, "commit_sha": sha, "dpo_pairs": len(pairs)})
        summary = {
            "task": task,
            "winner": winner.to_record() if winner else None,
            "branches": [n.to_record() for n in evaluated],
            "worktree": {
                "committed": committed,
                "rolled_back": wt_outcome.rolled_back if wt_outcome else True,
                "commit_sha": sha,
                "reason": wt_outcome.reason if wt_outcome else "no_winner",
                "is_git_repo": self.worktrees.is_git_repo(),
            },
            "compacted": compacted,
            "inspected_files": inspected.get("glob", {}).get("count", 0),
            "contrastive_pairs": len(pairs),
            "metrics": runtime.metrics.to_dict(),
            "events": [e.to_dict() for e in self.bus.history()],
        }
        self.messages.append({
            "role": "assistant",
            "content": (
                f"TxAct loop completed: committed={committed}, "
                f"sha={sha}, dpo_pairs={len(pairs)}."
            ),
        })
        return summary


def run_sample_fix_demo() -> Dict[str, Any]:
    """Create a temporary real Git repo with a buggy module and fix it end-to-end."""
    with tempfile.TemporaryDirectory(prefix="txact_sample_fix_") as tmp:
        repo = Path(tmp)
        subprocess.run(["git", "init"], cwd=repo, check=True, capture_output=True)
        subprocess.run(["git", "config", "user.name", "TxAct Demo"], cwd=repo, check=True, capture_output=True)
        subprocess.run(["git", "config", "user.email", "demo@txact.local"], cwd=repo, check=True, capture_output=True)

        buggy_code = (
            "def safe_divide(a: float, b: float) -> float:\n"
            "    return a / b\n"
        )
        (repo / "calc.py").write_text(buggy_code, encoding="utf-8")
        subprocess.run(["git", "add", "."], cwd=repo, check=True, capture_output=True)
        subprocess.run(["git", "commit", "-m", "initial buggy calc"], cwd=repo, check=True, capture_output=True)

        base_snap = StateSnapshot(files={"calc.py": buggy_code})
        runtime = TxRuntime(base_snap, stable_prefix="SYSTEM: TxAct v0.6 ReAct-Tx runtime with MVCC worktree isolation.")
        router = HybridRouter(local_backend=MockBackend(BackendConfig(tier=ModelTier.LOCAL_MOCK, model="mock-draft"), []))
        exporter = TrajectoryExporter()

        def verify_calc(snap: StateSnapshot) -> List[GateCheck]:
            ns: Dict[str, Any] = {}
            try:
                exec(snap.files["calc.py"], ns)
                fn = ns["safe_divide"]
                ok1 = fn(10, 2) == 5
                ok2 = fn(10, 0) == 0.0
                return [
                    GateCheck("test", "normal_div", ok1, "10/2 == 5" if ok1 else "unexpected result"),
                    GateCheck("test", "zero_div", ok2, "10/0 == 0.0" if ok2 else "expected 0.0"),
                ]
            except Exception as exc:
                return [GateCheck("test", "runtime", False, str(exc))]

        contract = build_three_tier_contract(
            name="safe_divide_fix",
            required_files=["calc.py"],
            test_fn=verify_calc,
        )

        candidates = [
            ActionSpec(
                label="hallucinated_syntax_error",
                patch={"calc.py": "def safe_divide(a, b)\n    return 0.0\n"},
                rationale="Missing colon (fails Syntax/AST tier).",
                model_tier="local_draft",
                prompt_tokens=640,
                completion_tokens=28,
                cached_prefix_tokens=600,
                estimated_cost_usd=0.00004,
            ),
            ActionSpec(
                label="unsafe_eval_patch",
                patch={"calc.py": "def safe_divide(a, b):\n    return eval('a/b') if b else 0.0\n"},
                rationale="Uses eval (fails Policy/Security tier).",
                model_tier="local_draft",
                prompt_tokens=640,
                completion_tokens=32,
                cached_prefix_tokens=600,
                estimated_cost_usd=0.00005,
            ),
            ActionSpec(
                label="clean_zero_guard",
                patch={"calc.py": "def safe_divide(a: float, b: float) -> float:\n    if b == 0:\n        return 0.0\n    return a / b\n"},
                rationale="Minimal verified guard for b == 0.",
                model_tier="local_draft",
                prompt_tokens=640,
                completion_tokens=40,
                cached_prefix_tokens=600,
                estimated_cost_usd=0.00006,
            ),
        ]

        loop = ReActTxLoop(repo_root=repo)
        result = loop.run_task(
            task="Fix safe_divide so dividing by zero returns 0.0 without unsafe eval.",
            runtime=runtime,
            contract=contract,
            router=router,
            exporter=exporter,
            candidate_actions=candidates,
        )
        result["final_calc_py"] = (repo / "calc.py").read_text(encoding="utf-8")
        return result
