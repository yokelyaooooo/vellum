"""CLI integration tests for TxAct v0.2."""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class TestCLI(unittest.TestCase):
    def _run(self, *args: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [sys.executable, "-m", "txact", *args],
            capture_output=True,
            text=True,
            check=True,
        )

    def test_cli_demo_bench_tui_and_export(self) -> None:
        demo = json.loads(self._run("demo").stdout)
        self.assertEqual(demo["winner"]["label"], "branch_c_clean_fix")
        self.assertEqual(demo["contrastive_pairs_exported"], 2)

        tui_out = self._run("tui", "--headless").stdout
        self.assertIn("TxAct v0.2", tui_out)

        bench = json.loads(self._run("bench", "--iterations", "2").stdout)
        self.assertEqual(len(bench["rows"]), 2)

        with tempfile.TemporaryDirectory() as tmp:
            out_path = Path(tmp) / "out.jsonl"
            res = json.loads(self._run("export-dpo", "--out", str(out_path)).stdout)
            self.assertEqual(res["exported"], 2)
            self.assertTrue(out_path.exists())


if __name__ == "__main__":
    unittest.main()
