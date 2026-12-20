"""Heterogeneous model router: Local 4x4090 (vLLM/Ollama) + Cloud API + Offline Mock."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from dataclasses import dataclass
from enum import Enum
from typing import Any, Callable, Dict, List, Optional

from .graph import ActionSpec
from .state import StateSnapshot


class ModelTier(str, Enum):
    LOCAL_MOCK = "local_mock"
    LOCAL_OLLAMA = "local_ollama"
    LOCAL_VLLM = "local_vllm_4x4090"
    CLOUD_OPENAI = "cloud_openai_compat"


@dataclass
class BackendConfig:
    tier: ModelTier
    base_url: str = "http://127.0.0.1:11434/v1"
    model: str = "deepseek-r1-distill-qwen-14b"
    api_key_env: str = "OPENAI_API_KEY"
    cost_per_1k_prompt: float = 0.0001
    cost_per_1k_cached: float = 0.00001
    cost_per_1k_completion: float = 0.0002
    timeout_sec: float = 15.0

    def to_dict(self) -> Dict[str, Any]:
        return {
            "tier": self.tier.value,
            "base_url": self.base_url,
            "model": self.model,
            "api_key_env": self.api_key_env,
            "cost_per_1k_prompt": self.cost_per_1k_prompt,
            "cost_per_1k_cached": self.cost_per_1k_cached,
            "cost_per_1k_completion": self.cost_per_1k_completion,
            "has_api_key": bool(os.environ.get(self.api_key_env, "")),
        }


class ModelBackend:
    """Base adapter interface for proposing speculative ActionSpec candidates."""

    def __init__(self, config: BackendConfig):
        self.config = config

    def estimate_cost(self, prompt_tokens: int, cached_tokens: int, completion_tokens: int) -> float:
        uncached = max(0, prompt_tokens - cached_tokens)
        return (
            (uncached / 1000.0) * self.config.cost_per_1k_prompt
            + (cached_tokens / 1000.0) * self.config.cost_per_1k_cached
            + (completion_tokens / 1000.0) * self.config.cost_per_1k_completion
        )

    def propose(self, snapshot: StateSnapshot, task_prompt: str, n: int = 3) -> List[ActionSpec]:
        raise NotImplementedError


class MockBackend(ModelBackend):
    """Offline deterministic backend for zero-GPU demos and CI."""

    def __init__(
        self,
        config: BackendConfig,
        proposer: Callable[[StateSnapshot, str], List[ActionSpec]],
    ):
        super().__init__(config)
        self._proposer = proposer

    def propose(self, snapshot: StateSnapshot, task_prompt: str, n: int = 3) -> List[ActionSpec]:
        return self._proposer(snapshot, task_prompt)[:n]


class OpenAICompatBackend(ModelBackend):
    """Zero-dependency HTTP adapter for vLLM, Ollama, DeepSeek, or OpenAI endpoints."""

    def propose(self, snapshot: StateSnapshot, task_prompt: str, n: int = 1) -> List[ActionSpec]:
        url = self.config.base_url.rstrip("/") + "/chat/completions"
        api_key = os.environ.get(self.config.api_key_env, "EMPTY")
        payload = {
            "model": self.config.model,
            "n": n,
            "temperature": 0.4,
            "messages": [
                {
                    "role": "system",
                    "content": "Return JSON with keys: label, rationale, patch (dict of filename->content).",
                },
                {
                    "role": "user",
                    "content": f"Task: {task_prompt}\nFiles:\n{json.dumps(snapshot.files, ensure_ascii=False)}",
                },
            ],
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=self.config.timeout_sec) as resp:
            body = json.loads(resp.read().decode("utf-8"))

        usage = body.get("usage", {})
        pt = int(usage.get("prompt_tokens", 1024))
        ct = int(usage.get("completion_tokens", 128))
        cached = int(usage.get("prompt_tokens_details", {}).get("cached_tokens", int(pt * 0.85)))
        actions: List[ActionSpec] = []
        for idx, choice in enumerate(body.get("choices", [])):
            raw = choice.get("message", {}).get("content", "{}")
            try:
                parsed = json.loads(raw)
            except json.JSONDecodeError:
                parsed = {"label": f"raw_candidate_{idx}", "rationale": raw[:120], "patch": {}}
            actions.append(
                ActionSpec(
                    label=str(parsed.get("label", f"candidate_{idx}")),
                    patch=dict(parsed.get("patch", {})),
                    rationale=str(parsed.get("rationale", "")),
                    model_tier=self.config.tier.value,
                    prompt_tokens=pt,
                    completion_tokens=ct,
                    cached_prefix_tokens=cached,
                    estimated_cost_usd=self.estimate_cost(pt, cached, ct),
                )
            )
        return actions


class HybridRouter:
    """Routes first attempts to local GPU models; escalates to cloud on gate failure."""

    def __init__(
        self,
        local_backend: ModelBackend,
        cloud_backend: Optional[ModelBackend] = None,
        confidence_threshold: float = 0.72,
    ):
        self.local_backend = local_backend
        self.cloud_backend = cloud_backend
        self.confidence_threshold = confidence_threshold
        self.local_attempts = 0
        self.cloud_escalations = 0
        self.fallback_events = 0

    def propose_local(self, snapshot: StateSnapshot, task_prompt: str, n: int = 3) -> List[ActionSpec]:
        self.local_attempts += 1
        return self.local_backend.propose(snapshot, task_prompt, n=n)

    def escalate_cloud(self, snapshot: StateSnapshot, task_prompt: str, n: int = 1) -> List[ActionSpec]:
        if self.cloud_backend is None:
            return []
        self.cloud_escalations += 1
        return self.cloud_backend.propose(snapshot, task_prompt, n=n)

    @property
    def local_routing_ratio(self) -> float:
        total = self.local_attempts + self.cloud_escalations
        return (self.local_attempts / total) if total else 0.0

    def stats(self) -> Dict[str, Any]:
        return {
            "local_attempts": self.local_attempts,
            "cloud_escalations": self.cloud_escalations,
            "fallback_events": self.fallback_events,
            "local_routing_ratio": round(self.local_routing_ratio, 4),
            "local_backend": self.local_backend.config.to_dict(),
            "cloud_backend": self.cloud_backend.config.to_dict() if self.cloud_backend else None,
        }
