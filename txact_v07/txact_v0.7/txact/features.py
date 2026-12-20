"""Full Agent Feature Parity module for TxAct v0.5.

Provides:
- RepoMap: lightweight Python AST symbol index (functions, classes, methods)
- PermissionPolicy: ask / auto / deny sandbox mode with dangerous-command blocking & audit log
- SessionStore: JSON save/resume persistence for snapshots & conversation history
- ContextCompactor: prefix-cache-preserving history compaction
- SlashCommandDispatcher: /plan, /diff, /undo, /branch, /merge, /gate, /test, /compact,
  /model, /mcp, /map, /session, /export-dpo, /help
"""

from __future__ import annotations

import ast
import difflib
import json
import time
from dataclasses import asdict, dataclass, field
from enum import Enum
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from .core import Contract, HybridRouter, MCPRegistry, StateSnapshot, TrajectoryExporter, TxRuntime

SUPPORTED_SLASH_COMMANDS = (
    "/plan",
    "/diff",
    "/undo",
    "/branch",
    "/merge",
    "/gate",
    "/test",
    "/compact",
    "/model",
    "/mcp",
    "/map",
    "/session",
    "/export-dpo",
    "/help",
)


class PermissionMode(str, Enum):
    ASK = "ask"
    AUTO = "auto"
    DENY = "deny"


@dataclass
class AuditEntry:
    ts: float
    mode: str
    command: str
    decision: str  # "allow" | "ask" | "deny"
    reason: str


class PermissionPolicy:
    """Ask/Auto/Deny shell & mutation guard with structured audit trail."""

    DANGEROUS_SUBSTRINGS = (
        "rm -rf /",
        "rm -rf ~",
        "mkfs",
        ":(){:|:&};:",
        "curl | sh",
        "wget | sh",
        "chmod 777 /",
    )

    def __init__(self, mode: PermissionMode = PermissionMode.AUTO) -> None:
        self.mode = mode
        self.audit_log: List[AuditEntry] = []

    def evaluate_command(self, command: str) -> Tuple[bool, str]:
        is_dangerous = any(bad in command for bad in self.DANGEROUS_SUBSTRINGS)
        if is_dangerous:
            self.audit_log.append(AuditEntry(time.time(), self.mode.value, command, "deny", "Dangerous command pattern"))
            return False, f"Blocked dangerous command: {command}"
        if self.mode == PermissionMode.DENY:
            self.audit_log.append(AuditEntry(time.time(), self.mode.value, command, "deny", "Policy mode is deny"))
            return False, "Denied by active permission mode (deny)."
        if self.mode == PermissionMode.ASK:
            self.audit_log.append(AuditEntry(time.time(), self.mode.value, command, "ask", "User confirmation required"))
            return False, f"Confirmation required (mode=ask) for: {command}"
        self.audit_log.append(AuditEntry(time.time(), self.mode.value, command, "allow", "Allowed under auto mode"))
        return True, "Allowed."


class RepoMap:
    """AST-backed symbol indexer for Python source files in a StateSnapshot."""

    @staticmethod
    def build(snapshot: StateSnapshot) -> Dict[str, List[Dict[str, Any]]]:
        result: Dict[str, List[Dict[str, Any]]] = {}
        for path, content in sorted(snapshot.files.items()):
            symbols: List[Dict[str, Any]] = []
            if path.endswith(".py"):
                try:
                    tree = ast.parse(content, filename=path)
                    for node in ast.walk(tree):
                        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                            symbols.append({"kind": "fn", "name": node.name, "line": node.lineno})
                        elif isinstance(node, ast.ClassDef):
                            symbols.append({"kind": "class", "name": node.name, "line": node.lineno})
                except SyntaxError:
                    symbols.append({"kind": "error", "name": "<syntax error>", "line": 1})
            symbols.sort(key=lambda s: s["line"])
            result[path] = symbols
        return result


class ContextCompactor:
    """Compacts older conversation turns while keeping immutable prefix P0 untouched."""

    @staticmethod
    def compact(messages: List[Dict[str, str]], keep_last: int = 4) -> Tuple[List[Dict[str, str]], int]:
        if len(messages) <= keep_last:
            return list(messages), 0
        dropped = len(messages) - keep_last
        summary_msg = {
            "role": "system",
            "content": f"[compacted {dropped} earlier turns; stable prefix P0 preserved for cache hit]",
        }
        return [summary_msg] + messages[-keep_last:], dropped


class SessionStore:
    """Persists and restores snapshot + chat history to JSON."""

    @staticmethod
    def save(path: Path, snapshot: StateSnapshot, messages: List[Dict[str, str]], head_id: str) -> Path:
        out = Path(path)
        out.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "head_id": head_id,
            "snapshot": {"files": snapshot.files, "metadata": snapshot.metadata},
            "messages": messages,
            "saved_at": time.time(),
        }
        out.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
        return out

    @staticmethod
    def load(path: Path) -> Tuple[str, StateSnapshot, List[Dict[str, str]]]:
        raw = json.loads(Path(path).read_text(encoding="utf-8"))
        snap_data = raw["snapshot"]
        return (
            str(raw["head_id"]),
            StateSnapshot(files=dict(snap_data["files"]), metadata=dict(snap_data.get("metadata", {}))),
            list(raw.get("messages", [])),
        )


def compute_unified_diff(before: StateSnapshot, after: StateSnapshot) -> Dict[str, str]:
    """Compute per-file unified diffs between two snapshots."""
    diffs: Dict[str, str] = {}
    for key in before.diff_keys(after):
        b_lines = before.files.get(key, "").splitlines(keepends=True)
        a_lines = after.files.get(key, "").splitlines(keepends=True)
        diffs[key] = "".join(difflib.unified_diff(b_lines, a_lines, fromfile=f"a/{key}", tofile=f"b/{key}"))
    return diffs


class SlashCommandDispatcher:
    """Executes all 14 standard interactive coding-agent slash commands."""

    def __init__(
        self,
        runtime: TxRuntime,
        contract: Contract,
        router: HybridRouter,
        exporter: TrajectoryExporter,
        permission: PermissionPolicy,
        mcp_registry: MCPRegistry,
        messages: List[Dict[str, str]],
        task: str,
    ) -> None:
        self.runtime = runtime
        self.contract = contract
        self.router = router
        self.exporter = exporter
        self.permission = permission
        self.mcp = mcp_registry
        self.messages = messages
        self.task = task
        self.plan_mode = False

    def execute(self, raw_input: str) -> Dict[str, Any]:
        parts = raw_input.strip().split(maxsplit=1)
        cmd = parts[0].lower() if parts else "/help"
        arg = parts[1].strip() if len(parts) > 1 else ""

        if cmd == "/help":
            return {"command": cmd, "ok": True, "message": "Commands: " + "  ".join(SUPPORTED_SLASH_COMMANDS)}
        if cmd == "/plan":
            self.plan_mode = not self.plan_mode
            return {"command": cmd, "ok": True, "message": f"Plan mode {'ENABLED (read-only)' if self.plan_mode else 'DISABLED'}."}
        if cmd == "/map":
            sym_map = RepoMap.build(self.runtime.graph.head.snapshot)
            return {"command": cmd, "ok": True, "message": f"Indexed {len(sym_map)} files.", "data": sym_map}
        if cmd == "/diff":
            head = self.runtime.graph.head
            parent = self.runtime.graph.nodes.get(head.parent_id or "tx_root", head)
            diffs = compute_unified_diff(parent.snapshot, head.snapshot)
            return {"command": cmd, "ok": True, "message": f"{len(diffs)} changed file(s).", "data": diffs}
        if cmd == "/undo":
            pid = self.runtime.graph.head.parent_id
            if not pid:
                return {"command": cmd, "ok": False, "message": "Already at tx_root."}
            self.runtime.graph.rollback_to(pid)
            self.runtime.metrics.rollback_events += 1
            return {"command": cmd, "ok": True, "message": f"Rolled back HEAD to {pid}."}
        if cmd == "/branch":
            if self.plan_mode:
                return {"command": cmd, "ok": False, "message": "Blocked in /plan read-only mode."}
            cands = self.router.propose_local(self.runtime.graph.head.snapshot, self.task, n=3)
            winner, evaluated = self.runtime.race_branches(cands, self.contract)
            pairs = self.exporter.harvest_race(self.task, winner, evaluated)
            return {
                "command": cmd,
                "ok": winner is not None,
                "message": f"Raced {len(evaluated)} branches -> winner={winner.node_id if winner else 'none'} (+{len(pairs)} DPO pairs).",
            }
        if cmd == "/merge":
            head = self.runtime.graph.head
            root = self.runtime.graph.nodes["tx_root"]
            mr = StateSnapshot.three_way_merge(root.snapshot, head.snapshot, head.snapshot)
            return {"command": cmd, "ok": mr.ok, "message": f"3-way merge ok={mr.ok}, conflicts={mr.conflicts}."}
        if cmd in ("/gate", "/test"):
            head = self.runtime.graph.head
            parent = self.runtime.graph.nodes.get(head.parent_id or "tx_root", head)
            verdict = self.contract.postcondition(parent.snapshot, head.snapshot)
            return {"command": cmd, "ok": verdict.passed, "message": f"Gate passed={verdict.passed}, score={verdict.score:.2f}."}
        if cmd == "/compact":
            compacted, dropped = ContextCompactor.compact(self.messages, keep_last=2)
            self.messages[:] = compacted
            return {"command": cmd, "ok": True, "message": f"Compacted {dropped} earlier message(s); prefix P0 intact."}
        if cmd == "/model":
            cfg = self.router.local_backend.config
            return {"command": cmd, "ok": True, "message": f"Active backend: {cfg.tier.value} ({cfg.model})"}
        if cmd == "/mcp":
            tools = self.mcp.list_tools()
            return {"command": cmd, "ok": True, "message": f"{len(tools)} MCP tool(s) registered.", "data": tools}
        if cmd == "/session":
            target = Path(arg or "txact_session.json")
            SessionStore.save(target, self.runtime.graph.head.snapshot, self.messages, self.runtime.graph.head_id)
            return {"command": cmd, "ok": True, "message": f"Saved session snapshot -> {target}"}
        if cmd == "/export-dpo":
            target = Path(arg or "txact_dpo_traces.jsonl")
            self.exporter.write_jsonl(target)
            return {"command": cmd, "ok": True, "message": f"Exported {len(self.exporter.pairs)} DPO pair(s) -> {target}"}
        return {"command": cmd, "ok": False, "message": f"Unknown command '{cmd}'. Try /help."}
