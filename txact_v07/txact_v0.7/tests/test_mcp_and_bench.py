"""Tests for MCP reversible plugin registry and 10-task TxBench v0.4."""

from __future__ import annotations

import unittest

from txact.bench import run_benchmark
from txact.core import MCPRegistry, MCPTool, TxPlugin


class TestMCPAndBench(unittest.TestCase):
    def test_mcp_register_call_and_unload(self) -> None:
        reg = MCPRegistry()
        plugin = TxPlugin(
            name="fs_tools",
            version="0.1.0",
            tools=[
                MCPTool(
                    name="echo",
                    description="Echo input payload",
                    input_schema={"type": "object"},
                    handler=lambda args: {"echoed": args.get("msg", "")},
                )
            ],
        )
        reg.register_plugin(plugin)
        self.assertEqual(len(reg.list_tools()), 1)
        self.assertEqual(reg.call_tool("echo", {"msg": "hi"})["echoed"], "hi")
        self.assertTrue(reg.unload_plugin("fs_tools"))
        self.assertEqual(len(reg.list_tools()), 0)

    def test_txbench_10_tasks_runs_and_compares_modes(self) -> None:
        res = run_benchmark(iterations=1)
        self.assertEqual(res["num_tasks"], 10)
        self.assertEqual(len(res["scenarios"]), 10)
        linear, tx = res["rows"][0], res["rows"][1]
        self.assertEqual(linear["success_rate"], 0.0)
        self.assertEqual(tx["success_rate"], 1.0)
        self.assertEqual(tx["hallucination_escape_rate"], 0.0)
        self.assertEqual(tx["contrastive_pairs"], 20)


if __name__ == "__main__":
    unittest.main()
