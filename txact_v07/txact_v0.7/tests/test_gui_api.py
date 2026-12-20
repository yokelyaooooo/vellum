"""Live HTTP integration tests for TxAct v0.5 Studio Web GUI REST/SSE server."""

from __future__ import annotations

import json
import threading
import unittest
import urllib.request

from txact.gui.server import create_server


class TestGuiApi(unittest.TestCase):
    def setUp(self) -> None:
        self.server = create_server(host="127.0.0.1", port=0)
        self.port = self.server.server_address[1]
        self.base = f"http://127.0.0.1:{self.port}"
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.server.shutdown()
        self.server.server_close()

    def _get(self, path: str) -> tuple[int, str]:
        with urllib.request.urlopen(self.base + path, timeout=5) as resp:
            return resp.status, resp.read().decode("utf-8")

    def _post(self, path: str, payload: dict) -> tuple[int, dict]:
        req = urllib.request.Request(
            self.base + path,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=5) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))

    def test_gui_html_and_full_api_lifecycle(self) -> None:
        status, html = self._get("/")
        self.assertEqual(status, 200)
        self.assertIn("Liquid Glass Studio", html)

        status, raw = self._get("/api/state")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(raw)["dag"]["head_id"], "tx_root")

        status, run_res = self._post("/api/run", {"branches": 3})
        self.assertEqual(status, 200)
        self.assertIsNotNone(run_res["last_winner"])

        status, slash_res = self._post("/api/slash", {"command": "/map"})
        self.assertEqual(status, 200)
        self.assertTrue(slash_res["slash_result"]["ok"])

        status, perm_res = self._post("/api/permission", {"mode": "ask"})
        self.assertEqual(status, 200)
        self.assertEqual(perm_res["permission_mode"], "ask")

        status, map_raw = self._get("/api/map")
        self.assertEqual(status, 200)
        self.assertIn("auth.py", json.loads(map_raw))

        status, diff_raw = self._get("/api/diff")
        self.assertEqual(status, 200)
        self.assertIn("auth.py", json.loads(diff_raw))

        status, bench_res = self._post("/api/bench", {"iterations": 1})
        self.assertEqual(status, 200)
        self.assertEqual(bench_res["last_bench"]["num_tasks"], 10)

        status, sse = self._get("/api/events")
        self.assertEqual(status, 200)
        self.assertTrue(sse.startswith("data: "))

        status, dpo = self._get("/api/export-dpo")
        self.assertEqual(status, 200)
        self.assertEqual(len(dpo.strip().splitlines()), 2)

        status, cfg_res = self._post("/api/config", {"tier": "local_vllm_4x4090", "model": "deepseek-r1-32b"})
        self.assertEqual(status, 200)
        self.assertEqual(cfg_res["router"]["local_backend"]["tier"], "local_vllm_4x4090")

        status, rb_res = self._post("/api/rollback", {"target_id": "tx_root"})
        self.assertEqual(status, 200)
        self.assertEqual(rb_res["dag"]["head_id"], "tx_root")

        status, rst_res = self._post("/api/reset", {})
        self.assertEqual(status, 200)
        self.assertEqual(len(rst_res["dag"]["nodes"]), 1)


if __name__ == "__main__":
    unittest.main()
