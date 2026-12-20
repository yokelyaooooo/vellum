"""Production-grade OpenAI-compatible provider with retries, JSON parsing, and fallback."""

from __future__ import annotations

import json
import os
import re
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional

from ..core.graph import ActionSpec
from ..core.router import BackendConfig, ModelBackend, ModelTier
from ..core.state import StateSnapshot

_FENCE_RE = re.compile(r"```(?:json)?\s*([\s\S]*?)```", re.IGNORECASE)


def extract_json_payload(raw: str) -> Dict[str, Any]:
    """Extract JSON object robustly from plain text or markdown-fenced model output."""
    text = raw.strip()
    m = _FENCE_RE.search(text)
    if m:
        text = m.group(1).strip()
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else {"value": parsed}
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end > start:
            try:
                parsed = json.loads(text[start : end + 1])
                if isinstance(parsed, dict):
                    return parsed
            except json.JSONDecodeError:
                pass
    return {"label": "unparsed_output", "rationale": raw[:160], "patch": {}}


@dataclass
class RetryPolicy:
    max_retries: int = 2
    base_delay_sec: float = 0.05
    backoff_factor: float = 2.0


class OpenAICompatibleProvider(ModelBackend):
    """Robust adapter for vLLM, Ollama, SGLang, DeepSeek API, and OpenAI endpoints."""

    def __init__(
        self,
        config: BackendConfig,
        retry_policy: Optional[RetryPolicy] = None,
        fallback_backend: Optional[ModelBackend] = None,
        http_sender: Optional[Callable[[urllib.request.Request, float], Dict[str, Any]]] = None,
    ):
        super().__init__(config)
        self.retry_policy = retry_policy or RetryPolicy()
        self.fallback_backend = fallback_backend
        self._http_sender = http_sender or self._default_sender
        self.retries_used = 0
        self.fallbacks_triggered = 0

    @staticmethod
    def _default_sender(req: urllib.request.Request, timeout_sec: float) -> Dict[str, Any]:
        with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def _build_request(self, snapshot: StateSnapshot, task_prompt: str, n: int) -> urllib.request.Request:
        url = self.config.base_url.rstrip("/") + "/chat/completions"
        api_key = os.environ.get(self.config.api_key_env, "EMPTY")
        payload = {
            "model": self.config.model,
            "n": n,
            "temperature": 0.35,
            "response_format": {"type": "json_object"},
            "messages": [
                {
                    "role": "system",
                    "content": "Return JSON object with keys: label, rationale, patch (dict filename->content).",
                },
                {
                    "role": "user",
                    "content": f"Task: {task_prompt}\nFiles:\n{json.dumps(snapshot.files, ensure_ascii=False)}",
                },
            ],
        }
        return urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )

    def _parse_response(self, body: Dict[str, Any]) -> List[ActionSpec]:
        usage = body.get("usage", {})
        pt = int(usage.get("prompt_tokens", 1024))
        ct = int(usage.get("completion_tokens", 128))
        cached = int(usage.get("prompt_tokens_details", {}).get("cached_tokens", int(pt * 0.90)))
        actions: List[ActionSpec] = []
        for idx, choice in enumerate(body.get("choices", [])):
            content = choice.get("message", {}).get("content", "{}")
            parsed = extract_json_payload(content)
            patch = parsed.get("patch", {})
            actions.append(
                ActionSpec(
                    label=str(parsed.get("label", f"candidate_{idx}")),
                    patch=dict(patch) if isinstance(patch, dict) else {},
                    rationale=str(parsed.get("rationale", "")),
                    model_tier=self.config.tier.value,
                    prompt_tokens=pt,
                    completion_tokens=ct,
                    cached_prefix_tokens=cached,
                    estimated_cost_usd=self.estimate_cost(pt, cached, ct),
                )
            )
        return actions

    def propose(self, snapshot: StateSnapshot, task_prompt: str, n: int = 3) -> List[ActionSpec]:
        req = self._build_request(snapshot, task_prompt, n)
        last_err: Optional[Exception] = None
        for attempt in range(self.retry_policy.max_retries + 1):
            try:
                body = self._http_sender(req, self.config.timeout_sec)
                return self._parse_response(body)
            except Exception as exc:
                last_err = exc
                if attempt < self.retry_policy.max_retries:
                    self.retries_used += 1
                    delay = self.retry_policy.base_delay_sec * (self.retry_policy.backoff_factor ** attempt)
                    time.sleep(delay)

        if self.fallback_backend is not None:
            self.fallbacks_triggered += 1
            return self.fallback_backend.propose(snapshot, task_prompt, n=n)

        raise RuntimeError(f"OpenAICompatibleProvider exhausted retries: {last_err}")


def load_provider_config(config_path: str) -> Dict[str, Any]:
    """Load zero-dependency JSON provider configuration (e.g., configs/4x4090_vllm.json)."""
    with open(config_path, "r", encoding="utf-8") as fh:
        return json.load(fh)
