"""Contrastive trajectory exporter for DPO / SmartAD capacity-aligned LoRA distillation."""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Dict, List, Optional

from .graph import BranchStatus, TxNode


@dataclass(frozen=True)
class ContrastivePair:
    """Zero-label preference tuple emitted automatically from speculative races."""

    task: str
    parent_state_hash: str
    chosen_node_id: str
    chosen_label: str
    chosen_score: float
    chosen_patch: Dict[str, Optional[str]]
    rejected_node_id: str
    rejected_label: str
    rejected_score: float
    rejected_error: Optional[str]


class TrajectoryExporter:
    """Exports (win, lose) pairs formatted for DPO or SmartAD LoRA fine-tuning."""

    def __init__(self) -> None:
        self.pairs: List[ContrastivePair] = []

    def harvest_race(
        self,
        task: str,
        winner: Optional[TxNode],
        evaluated: List[TxNode],
    ) -> List[ContrastivePair]:
        if winner is None or winner.action is None or winner.verification is None:
            return []
        new_pairs: List[ContrastivePair] = []
        for node in evaluated:
            if node.node_id == winner.node_id or node.action is None:
                continue
            if node.status != BranchStatus.ABORTED:
                continue
            rej_score = node.verification.score if node.verification else 0.0
            pair = ContrastivePair(
                task=task,
                parent_state_hash=node.parent_id or "tx_root",
                chosen_node_id=winner.node_id,
                chosen_label=winner.action.label,
                chosen_score=winner.verification.score,
                chosen_patch=winner.action.patch,
                rejected_node_id=node.node_id,
                rejected_label=node.action.label,
                rejected_score=rej_score,
                rejected_error=node.error_message,
            )
            new_pairs.append(pair)
        self.pairs.extend(new_pairs)
        return new_pairs

    def to_records(self) -> List[dict]:
        return [asdict(p) for p in self.pairs]

    def write_jsonl(self, output_path: Path) -> Path:
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        with out.open("w", encoding="utf-8") as fh:
            for pair in self.pairs:
                fh.write(json.dumps(asdict(pair), ensure_ascii=False) + "\n")
        return out
