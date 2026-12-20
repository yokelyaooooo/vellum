"""Core engine exports for TxAct v0.6."""

from .contracts import Contract, GateCheck, VerificationResult, build_three_tier_contract, check_policy_tier, check_syntax_tier
from .distill import ContrastivePair, TrajectoryExporter
from .graph import ActionSpec, BranchStatus, CausalGraph, TxNode
from .mcp import MCPRegistry, MCPTool, TxPlugin
from .router import BackendConfig, HybridRouter, MockBackend, ModelBackend, ModelTier, OpenAICompatBackend
from .runtime import ExecutionMetrics, TxRuntime
from .state import GitWorktreeAdapter, MergeResult, StateSnapshot
from .worktree import WorktreeEngine, WorktreeHandle, WorktreeOutcome
from .agent_loop import EventBus, ReActTxLoop, ToolExecutor, TxEvent, run_sample_fix_demo

__all__ = [
    "ActionSpec",
    "BackendConfig",
    "BranchStatus",
    "CausalGraph",
    "Contract",
    "ContrastivePair",
    "EventBus",
    "ExecutionMetrics",
    "GateCheck",
    "GitWorktreeAdapter",
    "HybridRouter",
    "MCPRegistry",
    "MCPTool",
    "MergeResult",
    "MockBackend",
    "ModelBackend",
    "ModelTier",
    "OpenAICompatBackend",
    "ReActTxLoop",
    "StateSnapshot",
    "ToolExecutor",
    "TrajectoryExporter",
    "TxEvent",
    "TxNode",
    "TxPlugin",
    "TxRuntime",
    "VerificationResult",
    "WorktreeEngine",
    "WorktreeHandle",
    "WorktreeOutcome",
    "build_three_tier_contract",
    "check_policy_tier",
    "check_syntax_tier",
    "run_sample_fix_demo",
]
