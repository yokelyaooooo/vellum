"""Three-tier Contract Gate system: Syntax/AST, Type/Test, and Policy/Security."""

from __future__ import annotations

import ast
import re
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Tuple

from .state import StateSnapshot


@dataclass(frozen=True)
class GateCheck:
    tier: str  # "syntax", "test", "policy"
    name: str
    passed: bool
    detail: str = ""
    cost_ms: float = 0.0


@dataclass(frozen=True)
class VerificationResult:
    passed: bool
    score: float
    checks: Dict[str, bool]
    gate_details: List[GateCheck] = field(default_factory=list)
    diagnostics: List[str] = field(default_factory=list)
    estimated_rollback_cost_usd: float = 0.0


@dataclass
class Contract:
    """Deterministic pre/post-condition gate for transactional execution."""

    name: str
    precondition: Callable[[StateSnapshot], Tuple[bool, str]]
    postcondition: Callable[[StateSnapshot, StateSnapshot], VerificationResult]


_SECRET_PATTERNS = [
    re.compile(r"(?i)(api[_-]?key|secret[_-]?key|password)\s*=\s*['\"][^'\"]{6,}['\"]"),
    re.compile(r"\bsk-[A-Za-z0-9]{16,}\b"),
]
_DANGEROUS_PATTERNS = [
    ("eval(", re.compile(r"(?<![A-Za-z0-9_.])eval\s*\(")),
    ("exec(", re.compile(r"(?<![A-Za-z0-9_.])exec\s*\(")),
    ("os.system(", re.compile(r"\bos\.system\s*\(")),
    ("subprocess.Popen(", re.compile(r"\bsubprocess\.Popen\s*\(")),
    ("shutil.rmtree(", re.compile(r"\bshutil\.rmtree\s*\(")),
]


def check_syntax_tier(snapshot: StateSnapshot) -> List[GateCheck]:
    """Tier 1: Deterministic Python AST syntax check across changed/present .py files."""
    results: List[GateCheck] = []
    for path, content in sorted(snapshot.files.items()):
        if not path.endswith(".py"):
            continue
        try:
            ast.parse(content, filename=path)
            results.append(GateCheck(tier="syntax", name=f"ast:{path}", passed=True, detail="AST valid"))
        except SyntaxError as exc:
            results.append(
                GateCheck(tier="syntax", name=f"ast:{path}", passed=False, detail=f"SyntaxError: {exc.msg} (line {exc.lineno})")
            )
    return results


def check_policy_tier(snapshot: StateSnapshot, allow_dangerous: bool = False) -> List[GateCheck]:
    """Tier 3: Static security & secret-leak policy check."""
    results: List[GateCheck] = []
    for path, content in sorted(snapshot.files.items()):
        leaked = any(pat.search(content) for pat in _SECRET_PATTERNS)
        results.append(
            GateCheck(
                tier="policy",
                name=f"no_secret:{path}",
                passed=not leaked,
                detail="No hardcoded secret" if not leaked else "Potential hardcoded secret detected",
            )
        )
        if not allow_dangerous:
            bad_calls = [label for label, pat in _DANGEROUS_PATTERNS if pat.search(content)]
            results.append(
                GateCheck(
                    tier="policy",
                    name=f"safe_calls:{path}",
                    passed=len(bad_calls) == 0,
                    detail="Safe call surface" if not bad_calls else f"Disallowed call(s): {', '.join(bad_calls)}",
                )
            )
    return results


def build_three_tier_contract(
    name: str,
    required_files: List[str],
    test_fn: Callable[[StateSnapshot], List[GateCheck]],
    rollback_unit_cost_usd: float = 0.00005,
) -> Contract:
    """Compose Syntax/AST + Type/Test + Policy/Security into a single Contract."""

    def pre(snap: StateSnapshot) -> Tuple[bool, str]:
        missing = [f for f in required_files if f not in snap.files]
        if missing:
            return False, f"Missing required file(s): {', '.join(missing)}"
        return True, "ok"

    def post(before: StateSnapshot, after: StateSnapshot) -> VerificationResult:
        changed = before.diff_keys(after)
        syntax_checks = check_syntax_tier(after)
        syntax_ok = all(c.passed for c in syntax_checks)
        test_checks = test_fn(after) if syntax_ok else []
        policy_checks = check_policy_tier(after)

        all_gates = syntax_checks + test_checks + policy_checks
        checks_map = {g.name: g.passed for g in all_gates}
        diagnostics = [f"[{g.tier}] {g.name}: {g.detail}" for g in all_gates if not g.passed]
        passed = bool(all_gates) and all(g.passed for g in all_gates)
        score = (sum(1.0 for g in all_gates if g.passed) / len(all_gates)) if all_gates else 0.0
        rb_cost = 0.0 if passed else rollback_unit_cost_usd * max(1, len(changed))
        return VerificationResult(
            passed=passed,
            score=round(score, 4),
            checks=checks_map,
            gate_details=all_gates,
            diagnostics=diagnostics,
            estimated_rollback_cost_usd=round(rb_cost, 6),
        )

    return Contract(name=name, precondition=pre, postcondition=post)
