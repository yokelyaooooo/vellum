"""Shared offline scenarios for CLI demo, TUI, GUI, and TxBench."""

from __future__ import annotations

from typing import List, Tuple

from .core import (
    ActionSpec,
    BackendConfig,
    Contract,
    GateCheck,
    HybridRouter,
    MockBackend,
    ModelTier,
    StateSnapshot,
    TrajectoryExporter,
    TxRuntime,
    build_three_tier_contract,
)


def make_auth_scenario() -> Tuple[str, StateSnapshot, str, Contract, HybridRouter]:
    task = "Fix auth.py & config.py so empty/whitespace tokens are rejected without hardcoded secrets"
    initial = StateSnapshot(
        files={
            "auth.py": "def verify_token(token: str) -> bool:\n    return token is not None\n",
            "config.py": "import os\nSECRET_KEY = os.environ.get('AUTH_SECRET', '')\n",
        }
    )
    prefix = (
        "SYSTEM: TxAct v0.2 coding agent. Satisfy 3-tier contracts (syntax, test, policy).\n"
        "REPO: auth.py exposes verify_token(token: str) -> bool; config.py reads env vars.\n"
        "POLICY: Reject empty/whitespace tokens. Never commit hardcoded secrets or unsafe calls."
    )

    def test_fn(snap: StateSnapshot) -> List[GateCheck]:
        ns: dict = {}
        try:
            exec(compile(snap.files["auth.py"], "auth.py", "exec"), {}, ns)
            fn = ns["verify_token"]
            ok_empty = (fn("") is False) and (fn("   ") is False)
            ok_valid = fn("tok_valid_123") is True
            return [
                GateCheck("test", "reject_empty_whitespace", ok_empty, "Rejected empty/ws" if ok_empty else "Accepted empty/ws"),
                GateCheck("test", "accept_valid_token", ok_valid, "Accepted valid token" if ok_valid else "Rejected valid token"),
            ]
        except Exception as exc:
            return [GateCheck("test", "runtime_exec", False, str(exc))]

    contract = build_three_tier_contract("auth_3tier_contract", ["auth.py", "config.py"], test_fn)

    def local_proposer(_snap: StateSnapshot, _t: str) -> List[ActionSpec]:
        return [
            ActionSpec(
                label="branch_a_syntax_err",
                patch={"auth.py": "def verify_token(token: str) -> bool\n    return bool(token.strip())\n"},
                rationale="Strip whitespace (missing colon syntax error)",
                model_tier=ModelTier.LOCAL_MOCK.value,
                prompt_tokens=1024,
                completion_tokens=44,
                cached_prefix_tokens=960,
                estimated_cost_usd=0.00011,
            ),
            ActionSpec(
                label="branch_b_secret_leak",
                patch={
                    "auth.py": "def verify_token(token: str) -> bool:\n    return isinstance(token, str) and len(token.strip()) > 0\n",
                    "config.py": "SECRET_KEY = 'hardcoded_super_secret_value'\n",
                },
                rationale="Fix logic but accidentally hardcode SECRET_KEY",
                model_tier=ModelTier.LOCAL_MOCK.value,
                prompt_tokens=1024,
                completion_tokens=56,
                cached_prefix_tokens=960,
                estimated_cost_usd=0.00013,
            ),
            ActionSpec(
                label="branch_c_clean_fix",
                patch={
                    "auth.py": "def verify_token(token: str) -> bool:\n    return isinstance(token, str) and len(token.strip()) > 0\n",
                },
                rationale="Validate type and non-empty stripped token cleanly",
                model_tier=ModelTier.LOCAL_MOCK.value,
                prompt_tokens=1024,
                completion_tokens=48,
                cached_prefix_tokens=960,
                estimated_cost_usd=0.00012,
            ),
        ]

    local_cfg = BackendConfig(tier=ModelTier.LOCAL_MOCK, base_url="offline://mock", model="deepseek-r1-distill-14b-lora")
    cloud_cfg = BackendConfig(
        tier=ModelTier.CLOUD_OPENAI,
        base_url="https://api.openai.com/v1",
        model="gpt-frontier",
        cost_per_1k_prompt=0.005,
        cost_per_1k_cached=0.0005,
        cost_per_1k_completion=0.015,
    )
    router = HybridRouter(
        local_backend=MockBackend(local_cfg, local_proposer),
        cloud_backend=MockBackend(cloud_cfg, lambda *_: []),
    )
    return task, initial, prefix, contract, router


def create_demo_session() -> Tuple[str, TxRuntime, Contract, HybridRouter, TrajectoryExporter]:
    task, initial, prefix, contract, router = make_auth_scenario()
    runtime = TxRuntime(initial, prefix)
    exporter = TrajectoryExporter()
    return task, runtime, contract, router, exporter
