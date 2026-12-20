"""TxRuntime orchestrating contract-gated transactions, speculative races, and telemetry."""

from __future__ import annotations

import json
import time
import uuid
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

from .contracts import Contract
from .graph import ActionSpec, BranchStatus, CausalGraph, TxNode
from .state import StateSnapshot


@dataclass
class ExecutionMetrics:
    committed_tx: int = 0
    aborted_tx: int = 0
    total_prompt_tokens: int = 0
    cached_prefix_tokens: int = 0
    total_completion_tokens: int = 0
    total_cost_usd: float = 0.0
    rollback_cost_usd: float = 0.0
    rollback_events: int = 0
    escaped_hallucinations: int = 0
    total_elapsed_ms: float = 0.0

    @property
    def prefix_cache_hit_ratio(self) -> float:
        return (self.cached_prefix_tokens / self.total_prompt_tokens) if self.total_prompt_tokens else 0.0

    @property
    def rollback_rate(self) -> float:
        total = self.committed_tx + self.aborted_tx
        return (self.aborted_tx / total) if total else 0.0

    @property
    def hallucination_escape_rate(self) -> float:
        return self.escaped_hallucinations / max(1, self.committed_tx)

    @property
    def verification_token_efficiency(self) -> float:
        total = max(1, self.total_prompt_tokens + self.total_completion_tokens)
        return (self.committed_tx * 1000.0) / total

    def to_dict(self) -> Dict[str, Any]:
        return {
            "committed_tx": self.committed_tx,
            "aborted_tx": self.aborted_tx,
            "rollback_events": self.rollback_events,
            "rollback_rate": round(self.rollback_rate, 4),
            "prefix_cache_hit_ratio": round(self.prefix_cache_hit_ratio, 4),
            "hallucination_escape_rate": round(self.hallucination_escape_rate, 4),
            "verification_token_efficiency": round(self.verification_token_efficiency, 4),
            "total_prompt_tokens": self.total_prompt_tokens,
            "cached_prefix_tokens": self.cached_prefix_tokens,
            "total_completion_tokens": self.total_completion_tokens,
            "total_cost_usd": round(self.total_cost_usd, 6),
            "rollback_cost_usd": round(self.rollback_cost_usd, 6),
            "total_elapsed_ms": round(self.total_elapsed_ms, 3),
        }


class TxRuntime:
    """Executes contract-gated transactions and speculative multi-branch races."""

    def __init__(self, initial_snapshot: StateSnapshot, stable_prefix: str):
        self.graph = CausalGraph(initial_snapshot)
        self.stable_prefix = stable_prefix
        self.metrics = ExecutionMetrics()

    def execute_transaction(
        self,
        action: ActionSpec,
        contract: Contract,
        parent_id: Optional[str] = None,
    ) -> TxNode:
        t0 = time.perf_counter()
        pid = parent_id or self.graph.head_id
        parent = self.graph.nodes[pid]
        node_id = f"tx_{uuid.uuid4().hex[:8]}"

        ok_pre, pre_msg = contract.precondition(parent.snapshot)
        if not ok_pre:
            elapsed = (time.perf_counter() - t0) * 1000.0
            node = TxNode(
                node_id=node_id,
                parent_id=pid,
                depth=parent.depth + 1,
                action=action,
                snapshot=parent.snapshot,
                state_hash=parent.state_hash,
                status=BranchStatus.ABORTED,
                error_message=f"Precondition failed: {pre_msg}",
                elapsed_ms=elapsed,
            )
            self.graph.attach(pid, node)
            self.metrics.aborted_tx += 1
            self.metrics.rollback_events += 1
            self.metrics.total_elapsed_ms += elapsed
            return node

        candidate_snapshot = parent.snapshot.apply_patch(action.patch)
        verdict = contract.postcondition(parent.snapshot, candidate_snapshot)
        status = BranchStatus.COMMITTED if verdict.passed else BranchStatus.ABORTED
        final_snapshot = candidate_snapshot if verdict.passed else parent.snapshot
        elapsed = (time.perf_counter() - t0) * 1000.0

        node = TxNode(
            node_id=node_id,
            parent_id=pid,
            depth=parent.depth + 1,
            action=action,
            snapshot=final_snapshot,
            state_hash=final_snapshot.content_hash(),
            status=status,
            verification=verdict,
            delta_tokens=len(json.dumps(action.patch)) // 4,
            elapsed_ms=elapsed,
            error_message=None if verdict.passed else "; ".join(verdict.diagnostics),
        )
        self.graph.attach(pid, node)

        self.metrics.total_prompt_tokens += action.prompt_tokens
        self.metrics.cached_prefix_tokens += action.cached_prefix_tokens
        self.metrics.total_completion_tokens += action.completion_tokens
        self.metrics.total_cost_usd += action.estimated_cost_usd
        self.metrics.rollback_cost_usd += verdict.estimated_rollback_cost_usd
        self.metrics.total_elapsed_ms += elapsed

        if verdict.passed:
            self.metrics.committed_tx += 1
        else:
            self.metrics.aborted_tx += 1
            self.metrics.rollback_events += 1

        return node

    def race_branches(
        self,
        candidates: List[ActionSpec],
        contract: Contract,
        parent_id: Optional[str] = None,
    ) -> Tuple[Optional[TxNode], List[TxNode]]:
        """Speculatively evaluate candidate branches against an isolated parent snapshot."""
        pid = parent_id or self.graph.head_id
        evaluated: List[TxNode] = []
        for action in candidates:
            evaluated.append(self.execute_transaction(action, contract, parent_id=pid))

        passing = [
            n
            for n in evaluated
            if n.status == BranchStatus.COMMITTED and n.verification is not None
        ]
        if not passing:
            self.graph.rollback_to(pid)
            return None, evaluated

        passing.sort(
            key=lambda n: (
                n.verification.score,
                -(n.action.estimated_cost_usd if n.action else 0.0),
            ),
            reverse=True,
        )
        winner = passing[0]
        for runner_up in passing[1:]:
            runner_up.status = BranchStatus.ABORTED
            runner_up.error_message = "Superseded by higher-scoring speculative branch"
            self.metrics.committed_tx -= 1
            self.metrics.aborted_tx += 1

        self.graph.head_id = winner.node_id
        return winner, evaluated
