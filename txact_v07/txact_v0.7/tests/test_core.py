"""Core unit tests for TxAct v0.2."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from txact.core import (
    ActionSpec,
    BranchStatus,
    GateCheck,
    StateSnapshot,
    TrajectoryExporter,
    TxRuntime,
    build_three_tier_contract,
    check_policy_tier,
)


class TestTxActCoreV02(unittest.TestCase):
    def test_three_way_merge_clean_and_conflict(self) -> None:
        base = StateSnapshot(files={"a.py": "x = 1\n", "b.py": "y = 1\n"})
        ours = base.apply_patch({"a.py": "x = 2\n"})
        theirs = base.apply_patch({"b.py": "y = 3\n"})
        res_ok = StateSnapshot.three_way_merge(base, ours, theirs)
        self.assertTrue(res_ok.ok)
        self.assertEqual(res_ok.merged.files["a.py"], "x = 2\n")
        self.assertEqual(res_ok.merged.files["b.py"], "y = 3\n")

        theirs_conflict = base.apply_patch({"a.py": "x = 999\n"})
        res_bad = StateSnapshot.three_way_merge(base, ours, theirs_conflict)
        self.assertFalse(res_bad.ok)
        self.assertEqual(res_bad.conflicts, ["a.py"])
        self.assertIn("<<<<<<< OURS", res_bad.merged.files["a.py"])

    def test_policy_gate_detects_secret_and_dangerous_calls(self) -> None:
        snap = StateSnapshot(files={"bad.py": "SECRET_KEY = 'abc1234567'\neval('1+1')\n"})
        checks = check_policy_tier(snap)
        self.assertFalse(all(c.passed for c in checks))
        names = {c.name: c.passed for c in checks}
        self.assertFalse(names["no_secret:bad.py"])
        self.assertFalse(names["safe_calls:bad.py"])

    def test_three_tier_contract_and_rollback_cost(self) -> None:
        init = StateSnapshot(files={"app.py": "def f():\n    return 1\n"})
        contract = build_three_tier_contract(
            "c",
            ["app.py"],
            lambda s: [GateCheck("test", "has_return_2", "return 2" in s.files["app.py"])],
            rollback_unit_cost_usd=0.0002,
        )
        rt = TxRuntime(init, "SYSTEM: immutable prefix")
        bad = ActionSpec("bad", {"app.py": "def f():\n    return 9\n"}, "wrong", "local", 500, 30, 450, 0.0001)
        node = rt.execute_transaction(bad, contract)
        self.assertEqual(node.status, BranchStatus.ABORTED)
        self.assertGreater(node.verification.estimated_rollback_cost_usd, 0.0)
        self.assertEqual(rt.graph.head_id, "tx_root")

    def test_prefix_context_excludes_aborted_branches(self) -> None:
        init = StateSnapshot(files={"app.py": "x = 1\n"})
        contract = build_three_tier_contract("c", ["app.py"], lambda s: [GateCheck("test", "ok", "x = 2" in s.files["app.py"])])
        rt = TxRuntime(init, "SYSTEM: stable prefix")
        rt.execute_transaction(ActionSpec("poison", {"app.py": "x = 9"}, "DO_NOT_LEAK", "local", 200, 20, 180, 0.0001), contract)
        prompt, _p, delta_tok = rt.graph.build_prefix_context("SYSTEM: stable prefix", rt.graph.head_id)
        self.assertNotIn("DO_NOT_LEAK", prompt)
        self.assertEqual(delta_tok, 0)

    def test_speculative_race_and_contrastive_export(self) -> None:
        init = StateSnapshot(files={"app.py": "x = 1\n"})
        contract = build_three_tier_contract("c", ["app.py"], lambda s: [GateCheck("test", "ok", "x = 2" in s.files["app.py"])])
        rt = TxRuntime(init, "SYSTEM: stable")
        exp = TrajectoryExporter()
        cands = [
            ActionSpec("fail_syntax", {"app.py": "def broken(:\n"}, "err", "local", 400, 20, 360, 0.0001),
            ActionSpec("win_cheap", {"app.py": "x = 2\n"}, "ok", "local", 400, 20, 360, 0.0001),
            ActionSpec("win_expensive", {"app.py": "x = 2\n"}, "ok2", "cloud", 400, 20, 360, 0.01),
        ]
        winner, evaluated = rt.race_branches(cands, contract)
        self.assertIsNotNone(winner)
        self.assertEqual(winner.action.label, "win_cheap")
        pairs = exp.harvest_race("set x=2", winner, evaluated)
        self.assertEqual(len(pairs), 2)
        with tempfile.TemporaryDirectory() as tmp:
            out = exp.write_jsonl(Path(tmp) / "dpo.jsonl")
            self.assertEqual(len(out.read_text(encoding="utf-8").strip().splitlines()), 2)


if __name__ == "__main__":
    unittest.main()
