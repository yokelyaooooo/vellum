"""Zero-dependency HTTP REST + SSE backend for TxAct v0.6 Studio Web GUI."""

from __future__ import annotations

import json
import threading
import time
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List

from ..bench import run_benchmark
from ..core import BackendConfig, EventBus, MCPRegistry, MCPTool, ModelTier, ReActTxLoop, TxPlugin
from ..demo_scenarios import create_demo_session
from ..features import (
    PermissionMode,
    PermissionPolicy,
    RepoMap,
    SlashCommandDispatcher,
    compute_unified_diff,
)

STATIC_INDEX = Path(__file__).parent / "static" / "index.html"


class GuiState:
    """Thread-safe state backing TxAct v0.6 Studio Web GUI."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.bus = EventBus()
        self.events: List[Dict[str, Any]] = []
        self.last_bench: Dict[str, Any] | None = None
        self.reset()

    def reset(self) -> Dict[str, Any]:
        with self._lock:
            self.task, self.runtime, self.contract, self.router, self.exporter = create_demo_session()
            self.permission = PermissionPolicy(PermissionMode.AUTO)
            self.mcp = MCPRegistry()
            self.mcp.register_plugin(
                TxPlugin(
                    name="txact-builtin",
                    version="0.6.0",
                    tools=[
                        MCPTool("repo_map", "AST symbol lookup", {"type": "object"}, lambda _a: RepoMap.build(self.runtime.graph.head.snapshot)),
                        MCPTool("run_gate", "3-tier contract verifier", {"type": "object"}, lambda _a: {"head": self.runtime.graph.head_id}),
                    ],
                )
            )
            self.messages: List[Dict[str, str]] = [
                {"role": "system", "content": "TxAct v0.6 Studio ready. Type /help for 14 slash commands."}
            ]
            self.dispatcher = SlashCommandDispatcher(
                self.runtime, self.contract, self.router, self.exporter, self.permission, self.mcp, self.messages, self.task
            )
            ev = self.bus.emit("reset", {"head_id": self.runtime.graph.head_id})
            self.events.append({"type": "reset", "ts": time.time(), "head_id": self.runtime.graph.head_id, "seq": ev.seq})
            return self._snapshot_unlocked()

    def _snapshot_unlocked(self) -> Dict[str, Any]:
        head = self.runtime.graph.head
        parent = self.runtime.graph.nodes.get(head.parent_id or "tx_root", head)
        return {
            "version": "0.6.0",
            "task": self.task,
            "dag": self.runtime.graph.to_dag_payload(),
            "metrics": self.runtime.metrics.to_dict(),
            "router": self.router.stats(),
            "traces": self.exporter.to_records(),
            "head_files": head.snapshot.files,
            "diffs": compute_unified_diff(parent.snapshot, head.snapshot),
            "repo_map": RepoMap.build(head.snapshot),
            "permission_mode": self.permission.mode.value,
            "audit_count": len(self.permission.audit_log),
            "messages": self.messages,
            "mcp_tools": self.mcp.list_tools(),
            "last_bench": self.last_bench,
            "event_count": len(self.bus.history()),
        }

    def snapshot(self) -> Dict[str, Any]:
        with self._lock:
            return self._snapshot_unlocked()

    def run_race(self, branches: int = 3) -> Dict[str, Any]:
        with self._lock:
            n = max(1, min(3, int(branches)))
            cands = self.router.propose_local(self.runtime.graph.head.snapshot, self.task, n=n)
            winner, evaluated = self.runtime.race_branches(cands, self.contract)
            pairs = self.exporter.harvest_race(self.task, winner, evaluated)
            self.bus.emit(
                "race_completed",
                {"branches": len(evaluated), "winner": winner.node_id if winner else None, "dpo_pairs": len(pairs)},
            )
            self.messages.append({
                "role": "assistant",
                "content": f"Raced {len(evaluated)} branches -> committed {winner.node_id if winner else 'none'} (+{len(pairs)} DPO pairs).",
            })
            payload = self._snapshot_unlocked()
            payload["last_winner"] = winner.node_id if winner else None
            return payload

    def run_task(self, task_text: str | None = None, branches: int = 3) -> Dict[str, Any]:
        with self._lock:
            task = (task_text or self.task).strip()
            loop = ReActTxLoop(permission_mode=self.permission.mode, bus=self.bus)
            result = loop.run_task(
                task=task,
                runtime=self.runtime,
                contract=self.contract,
                router=self.router,
                exporter=self.exporter,
                branches=max(1, min(3, int(branches))),
            )
            self.messages.append({"role": "user", "content": task})
            self.messages.append({
                "role": "assistant",
                "content": f"ReAct-Tx loop done: committed={result['worktree']['committed']}, +{result['contrastive_pairs']} DPO pairs.",
            })
            payload = self._snapshot_unlocked()
            payload["loop_result"] = result
            return payload

    def run_slash(self, command_text: str) -> Dict[str, Any]:
        with self._lock:
            self.messages.append({"role": "user", "content": command_text})
            res = self.dispatcher.execute(command_text)
            self.bus.emit("slash_executed", {"command": command_text})
            self.messages.append({"role": "assistant", "content": res["message"]})
            payload = self._snapshot_unlocked()
            payload["slash_result"] = res
            return payload

    def set_permission(self, mode_str: str) -> Dict[str, Any]:
        with self._lock:
            try:
                self.permission.mode = PermissionMode(mode_str)
            except ValueError:
                pass
            self.bus.emit("permission_changed", {"mode": self.permission.mode.value})
            return self._snapshot_unlocked()

    def run_bench(self, iterations: int = 1) -> Dict[str, Any]:
        with self._lock:
            self.last_bench = run_benchmark(iterations=max(1, min(10, int(iterations))))
            self.bus.emit("bench_completed", {"iterations": iterations})
            return self._snapshot_unlocked()

    def rollback(self, target_id: str | None = None) -> Dict[str, Any]:
        with self._lock:
            tid = target_id or self.runtime.graph.head.parent_id or "tx_root"
            self.runtime.graph.rollback_to(tid)
            self.runtime.metrics.rollback_events += 1
            self.bus.emit("rollback", {"target_id": tid})
            self.messages.append({"role": "assistant", "content": f"O(1) rollback HEAD -> {tid}"})
            return self._snapshot_unlocked()

    def update_config(self, body: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            tier_str = body.get("tier", self.router.local_backend.config.tier.value)
            try:
                tier = ModelTier(tier_str)
            except ValueError:
                tier = self.router.local_backend.config.tier
            self.router.local_backend.config = BackendConfig(
                tier=tier,
                base_url=str(body.get("base_url", self.router.local_backend.config.base_url)),
                model=str(body.get("model", self.router.local_backend.config.model)),
                api_key_env=str(body.get("api_key_env", self.router.local_backend.config.api_key_env)),
            )
            return self._snapshot_unlocked()


def _make_handler(state: GuiState):
    class TxActHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return

        def _send_json(self, code: int, payload: Dict[str, Any]) -> None:
            raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def _read_json(self) -> Dict[str, Any]:
            length = int(self.headers.get("Content-Length", "0") or 0)
            if length == 0:
                return {}
            return json.loads(self.rfile.read(length).decode("utf-8"))

        def do_GET(self) -> None:  # noqa: N802
            if self.path in ("/", "/index.html"):
                html = STATIC_INDEX.read_bytes()
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(html)))
                self.end_headers()
                self.wfile.write(html)
                return
            if self.path == "/api/state":
                self._send_json(HTTPStatus.OK, state.snapshot())
                return
            if self.path == "/api/bench":
                self._send_json(HTTPStatus.OK, run_benchmark(iterations=1))
                return
            if self.path == "/api/map":
                self._send_json(HTTPStatus.OK, state.snapshot()["repo_map"])
                return
            if self.path == "/api/diff":
                self._send_json(HTTPStatus.OK, state.snapshot()["diffs"])
                return
            if self.path == "/api/events":
                snap = state.snapshot()
                chunks = [f"data: {json.dumps(snap, ensure_ascii=False)}\n\n"]
                for ev in state.bus.history()[-20:]:
                    chunks.append(ev.to_sse())
                data = "".join(chunks).encode("utf-8")
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
            if self.path == "/api/export-dpo":
                jsonl = "\n".join(json.dumps(r, ensure_ascii=False) for r in state.snapshot()["traces"])
                raw = (jsonl + ("\n" if jsonl else "")).encode("utf-8")
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
                self.send_header("Content-Disposition", 'attachment; filename="txact_dpo_traces.jsonl"')
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
                return
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "not_found"})

        def do_POST(self) -> None:  # noqa: N802
            try:
                body = self._read_json()
            except Exception as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"invalid json: {exc}"})
                return

            if self.path == "/api/run":
                self._send_json(HTTPStatus.OK, state.run_race(branches=body.get("branches", 3)))
                return
            if self.path == "/api/run-task":
                self._send_json(HTTPStatus.OK, state.run_task(body.get("task"), branches=body.get("branches", 3)))
                return
            if self.path == "/api/slash":
                self._send_json(HTTPStatus.OK, state.run_slash(str(body.get("command", "/help"))))
                return
            if self.path == "/api/permission":
                self._send_json(HTTPStatus.OK, state.set_permission(str(body.get("mode", "auto"))))
                return
            if self.path == "/api/bench":
                self._send_json(HTTPStatus.OK, state.run_bench(iterations=body.get("iterations", 1)))
                return
            if self.path == "/api/rollback":
                try:
                    self._send_json(HTTPStatus.OK, state.rollback(body.get("target_id")))
                except KeyError as exc:
                    self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
                return
            if self.path == "/api/reset":
                self._send_json(HTTPStatus.OK, state.reset())
                return
            if self.path == "/api/config":
                self._send_json(HTTPStatus.OK, state.update_config(body))
                return
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "not_found"})

    return TxActHandler


def create_server(host: str = "127.0.0.1", port: int = 8765) -> ThreadingHTTPServer:
    state = GuiState()
    server = ThreadingHTTPServer((host, port), _make_handler(state))
    server.txact_state = state  # type: ignore[attr-defined]
    return server


def serve_gui(host: str = "127.0.0.1", port: int = 8765) -> None:
    server = create_server(host, port)
    print(f"TxAct v0.7 Liquid Glass Studio running at http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
