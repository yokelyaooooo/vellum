"""Tests for EventBus, ToolExecutor, ReActTxLoop, and sample-fix CLI demo."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from txact.__main__ import main as cli_main
from txact.core import EventBus, ReActTxLoop, ToolExecutor, run_sample_fix_demo
from txact.features import PermissionMode, PermissionPolicy


class TestAgentLoop(unittest.TestCase):
    def test_event_bus_sse_and_subscribers(self) -> None:
        bus = EventBus()
        q = bus.subscribe()
        ev = bus.emit("branch_evaluated", {"node_id": "tx_1", "passed": True})
        self.assertEqual(ev.seq, 1)
        got = q.get_nowait()
        self.assertEqual(got.kind, "branch_evaluated")
        sse = got.to_sse()
        self.assertIn("event: branch_evaluated", sse)
        self.assertIn('"tx_1"', sse)
        bus.unsubscribe(q)

    def test_tool_executor_and_permissions(self) -> None:
        with tempfile.TemporaryDirectory(prefix="txact_tools_") as tmp:
            root = Path(tmp)
            exe = ToolExecutor(root, PermissionPolicy(PermissionMode.AUTO))
            self.assertTrue(exe.execute("write", {"path": "a.py", "content": "def foo():\n    return 1\n"})["ok"])
            self.assertIn("def foo", exe.execute("read", {"path": "a.py"})["content"])
            self.assertTrue(exe.execute("patch", {"path": "a.py", "old": "return 1", "new": "return 2"})["ok"])
            self.assertEqual(exe.execute("grep", {"pattern": "return 2"})["count"], 1)
            self.assertEqual(exe.execute("glob", {"pattern": "*.py"})["count"], 1)
            self.assertTrue(exe.execute("repo_map", {})["ok"])
            self.assertTrue(exe.execute("shell", {"command": "echo ok"})["ok"])
            self.assertTrue(exe.execute("shell", {"command": "rm -rf /"}).get("blocked"))

            deny_exe = ToolExecutor(root, PermissionPolicy(PermissionMode.DENY))
            self.assertTrue(deny_exe.execute("read", {"path": "a.py"}).get("blocked"))

    def test_context_auto_compaction_in_loop(self) -> None:
        loop = ReActTxLoop(max_messages_before_compact=4)
        for i in range(6):
            loop.messages.append({"role": "user", "content": f"msg {i}"})
        self.assertTrue(loop._maybe_compact())
        self.assertLessEqual(len(loop.messages), 5)

    def test_sample_fix_demo_end_to_end(self) -> None:
        res = run_sample_fix_demo()
        self.assertTrue(res["worktree"]["committed"])
        self.assertTrue(res["worktree"]["is_git_repo"])
        self.assertIsNotNone(res["worktree"]["commit_sha"])
        self.assertIn("if b == 0:", res["final_calc_py"])
        self.assertEqual(res["contrastive_pairs"], 2)
        kinds = [e["kind"] for e in res["events"]]
        self.assertIn("task_started", kinds)
        self.assertIn("branches_proposed", kinds)
        self.assertIn("worktree_outcome", kinds)
        self.assertIn("task_completed", kinds)

    def test_cli_run_sample_fix(self) -> None:
        import io
        from contextlib import redirect_stdout

        buf = io.StringIO()
        with redirect_stdout(buf):
            rc = cli_main(["run", "--sample-fix"])
        self.assertEqual(rc, 0)
        data = json.loads(buf.getvalue())
        self.assertTrue(data["worktree"]["committed"])


if __name__ == "__main__":
    unittest.main()
