"""Causal Transaction Graph (MVCC DAG) with O(1) rollback and prefix-cache isolation."""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional, Tuple

from .contracts import VerificationResult
from .state import StateSnapshot


class BranchStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMMITTED = "committed"
    ABORTED = "aborted"


@dataclass
class ActionSpec:
    """Structured action proposed by a local or cloud model backend."""

    label: str
    patch: Dict[str, Optional[str]]
    rationale: str
    model_tier: str
    prompt_tokens: int
    completion_tokens: int
    cached_prefix_tokens: int
    estimated_cost_usd: float


@dataclass
class TxNode:
    """Single node in the Causal Transaction Graph G = (V, E)."""

    node_id: str
    parent_id: Optional[str]
    depth: int
    action: Optional[ActionSpec]
    snapshot: StateSnapshot
    state_hash: str
    status: BranchStatus
    verification: Optional[VerificationResult] = None
    delta_tokens: int = 0
    elapsed_ms: float = 0.0
    error_message: Optional[str] = None
    created_at: float = field(default_factory=time.time)

    def to_record(self) -> Dict[str, Any]:
        return {
            "node_id": self.node_id,
            "parent_id": self.parent_id,
            "depth": self.depth,
            "state_hash": self.state_hash,
            "status": self.status.value,
            "label": self.action.label if self.action else "root",
            "rationale": self.action.rationale if self.action else "initial snapshot",
            "model_tier": self.action.model_tier if self.action else "none",
            "passed": self.verification.passed if self.verification else None,
            "score": self.verification.score if self.verification else None,
            "checks": self.verification.checks if self.verification else {},
            "diagnostics": self.verification.diagnostics if self.verification else [],
            "prompt_tokens": self.action.prompt_tokens if self.action else 0,
            "cached_prefix_tokens": self.action.cached_prefix_tokens if self.action else 0,
            "completion_tokens": self.action.completion_tokens if self.action else 0,
            "cost_usd": round(self.action.estimated_cost_usd, 6) if self.action else 0.0,
            "elapsed_ms": round(self.elapsed_ms, 3),
            "error_message": self.error_message,
        }


class CausalGraph:
    """Append-only MVCC transaction graph supporting O(1) pointer rollback."""

    def __init__(self, initial_snapshot: StateSnapshot):
        self.nodes: Dict[str, TxNode] = {}
        self.children: Dict[str, List[str]] = {}
        root = TxNode(
            node_id="tx_root",
            parent_id=None,
            depth=0,
            action=None,
            snapshot=initial_snapshot,
            state_hash=initial_snapshot.content_hash(),
            status=BranchStatus.COMMITTED,
        )
        self.nodes[root.node_id] = root
        self.children[root.node_id] = []
        self.head_id: str = root.node_id

    @property
    def head(self) -> TxNode:
        return self.nodes[self.head_id]

    def attach(self, parent_id: str, node: TxNode) -> None:
        if parent_id not in self.nodes:
            raise KeyError(f"Unknown parent transaction: {parent_id}")
        self.nodes[node.node_id] = node
        self.children.setdefault(parent_id, []).append(node.node_id)
        self.children.setdefault(node.node_id, [])

    def rollback_to(self, target_id: str) -> TxNode:
        """O(1) pointer rewind without mutating historical snapshots."""
        if target_id not in self.nodes:
            raise KeyError(f"Unknown target transaction: {target_id}")
        self.head_id = target_id
        return self.nodes[target_id]

    def lineage(self, node_id: str) -> List[TxNode]:
        chain: List[TxNode] = []
        cur: Optional[str] = node_id
        while cur is not None:
            node = self.nodes[cur]
            chain.append(node)
            cur = node.parent_id
        return list(reversed(chain))

    def build_prefix_context(self, stable_prefix: str, parent_id: str) -> Tuple[str, int, int]:
        """Keep invariant prefix untouched; append only committed deltas."""
        committed_deltas: List[str] = []
        for node in self.lineage(parent_id):
            if node.status == BranchStatus.COMMITTED and node.action is not None:
                committed_deltas.append(
                    f"[{node.node_id}] {node.action.label}: {node.action.rationale}"
                )
        delta_text = "\n".join(committed_deltas)
        full_prompt = (
            stable_prefix
            if not delta_text
            else f"{stable_prefix}\n\n# Committed Deltas\n{delta_text}"
        )
        prefix_tokens = max(1, len(stable_prefix) // 4)
        delta_tokens = len(delta_text) // 4 if delta_text else 0
        return full_prompt, prefix_tokens, delta_tokens

    def to_dag_payload(self) -> Dict[str, Any]:
        edges = []
        for parent_id, kids in self.children.items():
            for child_id in kids:
                edges.append({"source": parent_id, "target": child_id})
        return {
            "head_id": self.head_id,
            "nodes": [n.to_record() for n in self.nodes.values()],
            "edges": edges,
        }
