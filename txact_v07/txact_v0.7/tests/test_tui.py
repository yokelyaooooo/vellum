"""Headless rendering tests for TxAct TUI."""

from __future__ import annotations

import unittest

from txact.demo_scenarios import create_demo_session
from txact.tui import render_dashboard_text


class TestTUI(unittest.TestCase):
    def test_headless_tui_renders_dag_and_metrics(self) -> None:
        task, runtime, contract, router, exporter = create_demo_session()
        cands = router.propose_local(runtime.graph.head.snapshot, task, n=3)
        winner, evaluated = runtime.race_branches(cands, contract)
        exporter.harvest_race(task, winner, evaluated)

        rendered = render_dashboard_text(task, runtime, router, exporter, width=78)
        self.assertIn("TxAct v0.2", rendered)
        self.assertIn("tx_root", rendered)
        self.assertIn("branch_c_clean_fix", rendered)
        self.assertIn("Cache Hit:", rendered)
        self.assertIn("COMMITTED", rendered)
        self.assertIn("ABORTED", rendered)


if __name__ == "__main__":
    unittest.main()
