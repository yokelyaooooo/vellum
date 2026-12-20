"""Unit tests for OpenAICompatibleProvider retries, JSON parsing, and fallback."""

from __future__ import annotations

import json
import unittest
from pathlib import Path

from txact.core import ActionSpec, BackendConfig, MockBackend, ModelTier, StateSnapshot
from txact.providers import OpenAICompatibleProvider, RetryPolicy, extract_json_payload, load_provider_config


class TestProviders(unittest.TestCase):
    def test_extract_json_payload_handles_markdown_fences(self) -> None:
        raw = "Sure! Here is the patch:\n```json\n{\"label\": \"fix\", \"rationale\": \"ok\", \"patch\": {\"a.py\": \"x=1\"}}\n```"
        parsed = extract_json_payload(raw)
        self.assertEqual(parsed["label"], "fix")
        self.assertEqual(parsed["patch"]["a.py"], "x=1")

    def test_retry_then_succeed(self) -> None:
        calls = {"n": 0}

        def fake_sender(_req, _timeout):
            calls["n"] += 1
            if calls["n"] < 2:
                raise TimeoutError("transient timeout")
            return {
                "usage": {"prompt_tokens": 1000, "completion_tokens": 40, "prompt_tokens_details": {"cached_tokens": 900}},
                "choices": [{"message": {"content": json.dumps({"label": "ok_patch", "rationale": "done", "patch": {"a.py": "x=2"}})}}],
            }

        cfg = BackendConfig(tier=ModelTier.LOCAL_VLLM, base_url="http://127.0.0.1:8001/v1", model="deepseek-r1-14b")
        provider = OpenAICompatibleProvider(cfg, retry_policy=RetryPolicy(max_retries=2, base_delay_sec=0.001), http_sender=fake_sender)
        actions = provider.propose(StateSnapshot({"a.py": "x=1"}), "update x", n=1)
        self.assertEqual(len(actions), 1)
        self.assertEqual(actions[0].label, "ok_patch")
        self.assertEqual(provider.retries_used, 1)

    def test_exhausted_retries_trigger_fallback(self) -> None:
        def always_fail(_req, _timeout):
            raise ConnectionError("vllm down")

        fb_cfg = BackendConfig(tier=ModelTier.LOCAL_MOCK, base_url="offline://mock", model="mock")
        fb = MockBackend(fb_cfg, lambda _s, _t: [ActionSpec("fallback_ok", {"a.py": "x=3"}, "fb", "local_mock", 100, 10, 80, 0.0)])
        cfg = BackendConfig(tier=ModelTier.LOCAL_VLLM, base_url="http://127.0.0.1:8001/v1", model="deepseek-r1-14b")
        provider = OpenAICompatibleProvider(
            cfg,
            retry_policy=RetryPolicy(max_retries=1, base_delay_sec=0.001),
            fallback_backend=fb,
            http_sender=always_fail,
        )
        actions = provider.propose(StateSnapshot({"a.py": "x=1"}), "update x", n=1)
        self.assertEqual(actions[0].label, "fallback_ok")
        self.assertEqual(provider.fallbacks_triggered, 1)

    def test_4x4090_config_loads_cleanly(self) -> None:
        cfg_path = Path(__file__).resolve().parent.parent / "configs" / "4x4090_vllm.json"
        data = load_provider_config(str(cfg_path))
        self.assertEqual(data["draft_speculative_node"]["tensor_parallel_size"], 2)
        self.assertTrue(data["draft_speculative_node"]["enable_prefix_caching"])


if __name__ == "__main__":
    unittest.main()
