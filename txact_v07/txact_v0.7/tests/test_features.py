"""Unit tests for TxAct v0.5 full Agent feature parity."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from txact.core import MCPRegistry, MCPTool, StateSnapshot, TxPlugin
from txact.demo_scenarios import create_demo_session
from txact.features import (
    SUPPORTED_SLASH_COMMANDS,
    ContextCompactor,
    PermissionMode,
    PermissionPolicy,
    RepoMap,
    SessionStore,
    SlashCommandDispatcher,
    compute_unified_diff,
)


class TestAgentFeaturesV05(unittest.TestCase):
    def test_repo_map_indexes_functions_and_classes(self) -> None:
        snap = StateSnapshot(files={"mod.py": "class Auth:\n    def check(self):\n        pass\ndef helper():\n    return 1\n"})
        rmap = RepoMap.build(snap)
        names = [s["name"] for s in rmap["mod.py"]]
        self.assertIn("Auth", names)
        self.assertIn("check", names)
        self.assertIn("helper", names)

    def test_permission_policy_modes_and_dangerous_blocking(self) -> None:
        auto = PermissionPolicy(PermissionMode.AUTO)
        self.assertTrue(auto.evaluate_command("pytest -q")[0])
        self.assertFalse(auto.evaluate_command("rm -rf /")[0])

        ask = PermissionPolicy(PermissionMode.ASK)
        self.assertFalse(ask.evaluate_command("pytest -q")[0])

        deny = PermissionPolicy(PermissionMode.DENY)
        self.assertFalse(deny.evaluate_command("ls")[0])
        self.assertGreaterEqual(len(auto.audit_log), 2)

    def test_session_save_and_resume(self) -> None:
        snap = StateSnapshot(files={"a.py": "x = 1\n"})
        msgs = [{"role": "user", "content": "hi"}]
        with tempfile.TemporaryDirectory() as tmp:
            p = SessionStore.save(Path(tmp) / "sess.json", snap, msgs, "tx_root")
            head, loaded_snap, loaded_msgs = SessionStore.load(p)
            self.assertEqual(head, "tx_root")
            self.assertEqual(loaded_snap.files["a.py"], "x = 1\n")
            self.assertEqual(len(loaded_msgs), 1)

    def test_context_compactor_preserves_tail(self) -> None:
        msgs = [{"role": "user", "content": f"m{i}"} for i in range(6)]
        comp, dropped = ContextCompactor.compact(msgs, keep_last=2)
        self.assertEqual(dropped, 4)
        self.assertEqual(len(comp), 3)
        self.assertIn("compacted 4", comp[0]["content"])

    def test_all_14_slash_commands_and_diff(self) -> None:
        task, rt, contract, router, exporter = create_demo_session()
        perm = PermissionPolicy(PermissionMode.AUTO)
        mcp = MCPRegistry()
        mcp.register_plugin(TxPlugin("p", "1.0", [MCPTool("t", "d", {}, lambda _a: {})]))
        msgs = [{"role": "user", "content": f"m{i}"} for i in range(5)]
        disp = SlashCommandDispatcher(rt, contract, router, exporter, perm, mcp, msgs, task)

        with tempfile.TemporaryDirectory() as tmp:
            for cmd in SUPPORTED_SLASH_COMMANDS:
                if cmd == "/session":
                    res = disp.execute(f"/session {tmp}/s.json")
                elif cmd == "/export-dpo":
                    res = disp.execute(f"/export-dpo {tmp}/d.jsonl")
                elif cmd == "/undo":
                    # Run branch first so /undo has a parent
                    disp.execute("/branch")
                    res = disp.execute("/undo")
                else:
                    res = disp.execute(cmd)
                self.assertIn("message", res, f"Slash command {cmd} returned malformed result")

        d = compute_unified_diff(
            StateSnapshot({"a.py": "x = 1\n"}),
            StateSnapshot({"a.py": "x = 2\n"}),
        )
        self.assertIn("-x = 1", d["a.py"])
        self.assertIn("+x = 2", d["a.py"])


if __name__ == "__main__":
    unittest.main()
