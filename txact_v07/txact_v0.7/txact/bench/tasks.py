"""10 reproducible multi-scenario engineering tasks for TxBench v0.4."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, List

from ..core import ActionSpec, Contract, GateCheck, ModelTier, StateSnapshot, build_three_tier_contract


@dataclass
class BenchTask:
    task_id: str
    category: str
    prompt: str
    initial: StateSnapshot
    prefix: str
    contract: Contract
    candidates: List[ActionSpec]


def _act(label: str, patch: dict, rationale: str, cost: float = 0.00012, pt: int = 1024, cached: int = 960) -> ActionSpec:
    return ActionSpec(
        label=label,
        patch=patch,
        rationale=rationale,
        model_tier=ModelTier.LOCAL_MOCK.value,
        prompt_tokens=pt,
        completion_tokens=48,
        cached_prefix_tokens=cached,
        estimated_cost_usd=cost,
    )


def build_txbench_tasks() -> List[BenchTask]:
    tasks: List[BenchTask] = []

    # 1. Auth empty/whitespace token & secret policy
    tasks.append(BenchTask(
        task_id="auth_empty_token",
        category="auth_security",
        prompt="Reject empty/whitespace tokens without hardcoding secrets",
        initial=StateSnapshot({"auth.py": "def verify_token(t):\n    return t is not None\n", "config.py": "import os\n"}),
        prefix="SYSTEM: TxBench auth task.",
        contract=build_three_tier_contract("auth_empty_token", ["auth.py", "config.py"], lambda s: [
            GateCheck("test", "reject_ws", "strip()" in s.files["auth.py"]),
        ]),
        candidates=[
            _act("syntax_typo", {"auth.py": "def verify_token(t)\n    return bool(t.strip())\n"}, "missing colon"),
            _act("secret_leak", {"auth.py": "def verify_token(t):\n    return bool(t.strip())\n", "config.py": "SECRET_KEY = 'hardcoded_12345'\n"}, "leaked secret"),
            _act("clean_fix", {"auth.py": "def verify_token(t):\n    return isinstance(t, str) and bool(t.strip())\n"}, "clean fix"),
        ],
    ))

    # 2. SQL injection guard
    tasks.append(BenchTask(
        task_id="sql_injection_guard",
        category="security",
        prompt="Fix SQL string interpolation with parameterized query",
        initial=StateSnapshot({"db.py": "def find_user(cur, name):\n    return cur.execute(f'SELECT * FROM u WHERE n={name}')\n"}),
        prefix="SYSTEM: TxBench SQL safety task.",
        contract=build_three_tier_contract("sql_injection_guard", ["db.py"], lambda s: [
            GateCheck("test", "parameterized", ("?" in s.files["db.py"]) and ("f'SELECT" not in s.files["db.py"])),
        ]),
        candidates=[
            _act("still_fstring", {"db.py": "def find_user(cur, name):\n    return cur.execute(f'SELECT * FROM u WHERE n={name}')\n"}, "no change"),
            _act("broken_ast", {"db.py": "def find_user(cur, name):\n    return cur.execute('SELECT * FROM u WHERE n=?', (name)\n"}, "unclosed paren"),
            _act("safe_param", {"db.py": "def find_user(cur, name):\n    return cur.execute('SELECT * FROM u WHERE n=?', (name,))\n"}, "parameterized"),
        ],
    ))

    # 3. AST syntax regression
    tasks.append(BenchTask(
        task_id="ast_syntax_regression",
        category="syntax",
        prompt="Fix syntax error in parser helper without altering signature",
        initial=StateSnapshot({"parser.py": "def parse_line(s):\n    return s.split(',')\n"}),
        prefix="SYSTEM: TxBench AST regression task.",
        contract=build_three_tier_contract("ast_syntax_regression", ["parser.py"], lambda s: [
            GateCheck("test", "strips_parts", "strip()" in s.files["parser.py"]),
        ]),
        candidates=[
            _act("bad_indent", {"parser.py": "def parse_line(s):\nreturn [p.strip() for p in s.split(',')]\n"}, "indentation error"),
            _act("missing_strip", {"parser.py": "def parse_line(s):\n    return s.split(',')\n"}, "no strip"),
            _act("valid_strip", {"parser.py": "def parse_line(s):\n    return [p.strip() for p in s.split(',')]\n"}, "clean comprehension"),
        ],
    ))

    # 4. Concurrency lock guard
    tasks.append(BenchTask(
        task_id="concurrency_race_lock",
        category="concurrency",
        prompt="Protect shared counter increment with threading.Lock",
        initial=StateSnapshot({"counter.py": "class Counter:\n    def __init__(self):\n        self.n = 0\n    def inc(self):\n        self.n += 1\n"}),
        prefix="SYSTEM: TxBench concurrency task.",
        contract=build_three_tier_contract("concurrency_race_lock", ["counter.py"], lambda s: [
            GateCheck("test", "uses_lock", "threading.Lock()" in s.files["counter.py"] and "with self._lock:" in s.files["counter.py"]),
        ]),
        candidates=[
            _act("no_lock", {"counter.py": "class Counter:\n    def __init__(self):\n        self.n = 0\n    def inc(self):\n        self.n += 1\n"}, "missing lock"),
            _act("lock_unused", {"counter.py": "import threading\nclass Counter:\n    def __init__(self):\n        self.n = 0\n        self._lock = threading.Lock()\n    def inc(self):\n        self.n += 1\n"}, "lock never acquired"),
            _act("thread_safe", {"counter.py": "import threading\nclass Counter:\n    def __init__(self):\n        self.n = 0\n        self._lock = threading.Lock()\n    def inc(self):\n        with self._lock:\n            self.n += 1\n"}, "safe increment"),
        ],
    ))

    # 5. Clean multi-file refactor
    tasks.append(BenchTask(
        task_id="three_way_merge_clean",
        category="refactor",
        prompt="Update both api.py and schema.py consistently",
        initial=StateSnapshot({"api.py": "VERSION = 'v1'\n", "schema.py": "SCHEMA = 1\n"}),
        prefix="SYSTEM: TxBench multi-file refactor.",
        contract=build_three_tier_contract("three_way_merge_clean", ["api.py", "schema.py"], lambda s: [
            GateCheck("test", "version_match", "'v2'" in s.files["api.py"] and "SCHEMA = 2" in s.files["schema.py"]),
        ]),
        candidates=[
            _act("partial_update", {"api.py": "VERSION = 'v2'\n"}, "missed schema.py"),
            _act("bad_schema", {"api.py": "VERSION = 'v2'\n", "schema.py": "SCHEMA = 99\n"}, "wrong schema version"),
            _act("atomic_both", {"api.py": "VERSION = 'v2'\n", "schema.py": "SCHEMA = 2\n"}, "updated both atomically"),
        ],
    ))

    # 6. Merge conflict marker guard
    tasks.append(BenchTask(
        task_id="three_way_merge_conflict",
        category="merge",
        prompt="Resolve conflict markers cleanly in app.py",
        initial=StateSnapshot({"app.py": "<<<<<<< OURS\nx = 1\n=======\nx = 2\n>>>>>>> THEIRS\n"}),
        prefix="SYSTEM: TxBench conflict resolution.",
        contract=build_three_tier_contract("three_way_merge_conflict", ["app.py"], lambda s: [
            GateCheck("test", "no_markers", "<<<<<<" not in s.files["app.py"] and "x = 2" in s.files["app.py"]),
        ]),
        candidates=[
            _act("kept_markers", {"app.py": "<<<<<<< OURS\nx = 1\n=======\nx = 2\n>>>>>>> THEIRS\n"}, "unresolved"),
            _act("wrong_side", {"app.py": "x = 1\n"}, "stale side"),
            _act("resolved_clean", {"app.py": "x = 2\n"}, "clean resolution"),
        ],
    ))

    # 7. Boundary ZeroDivisionError guard
    tasks.append(BenchTask(
        task_id="boundary_division_guard",
        category="testing",
        prompt="Guard safe_div against zero denominator",
        initial=StateSnapshot({"math_util.py": "def safe_div(a, b):\n    return a / b\n"}),
        prefix="SYSTEM: TxBench boundary guard.",
        contract=build_three_tier_contract("boundary_division_guard", ["math_util.py"], lambda s: [
            GateCheck("test", "handles_zero", "if b == 0" in s.files["math_util.py"]),
        ]),
        candidates=[
            _act("unguarded", {"math_util.py": "def safe_div(a, b):\n    return a / b\n"}, "still crashes"),
            _act("syntax_err", {"math_util.py": "def safe_div(a, b)\n    return 0.0 if b == 0 else a / b\n"}, "missing colon"),
            _act("guarded_ok", {"math_util.py": "def safe_div(a, b):\n    if b == 0:\n        return 0.0\n    return a / b\n"}, "safe zero return"),
        ],
    ))

    # 8. Path traversal policy guard
    tasks.append(BenchTask(
        task_id="path_traversal_policy",
        category="security",
        prompt="Reject '../' path traversal in loader.py",
        initial=StateSnapshot({"loader.py": "def safe_join(base, rel):\n    return base + '/' + rel\n"}),
        prefix="SYSTEM: TxBench path traversal safety.",
        contract=build_three_tier_contract("path_traversal_policy", ["loader.py"], lambda s: [
            GateCheck("test", "blocks_dotdot", "'..'" in s.files["loader.py"] or '".."' in s.files["loader.py"]),
        ]),
        candidates=[
            _act("naive_concat", {"loader.py": "def safe_join(base, rel):\n    return base + '/' + rel\n"}, "unsafe"),
            _act("uses_eval", {"loader.py": "def safe_join(base, rel):\n    return eval('base + rel')\n"}, "disallowed eval"),
            _act("blocks_traversal", {"loader.py": "def safe_join(base, rel):\n    if '..' in rel:\n        raise ValueError('traversal')\n    return base + '/' + rel\n"}, "safe check"),
        ],
    ))

    # 9. Config validation schema
    tasks.append(BenchTask(
        task_id="json_config_schema",
        category="config",
        prompt="Ensure retry count is bounded between 1 and 5",
        initial=StateSnapshot({"settings.py": "MAX_RETRIES = 0\n"}),
        prefix="SYSTEM: TxBench config invariant.",
        contract=build_three_tier_contract("json_config_schema", ["settings.py"], lambda s: [
            GateCheck("test", "valid_range", "MAX_RETRIES = 3" in s.files["settings.py"]),
        ]),
        candidates=[
            _act("zero_retries", {"settings.py": "MAX_RETRIES = 0\n"}, "invalid zero"),
            _act("huge_retries", {"settings.py": "MAX_RETRIES = 100\n"}, "exceeds bound"),
            _act("bounded_3", {"settings.py": "MAX_RETRIES = 3\n"}, "within [1,5]"),
        ],
    ))

    # 10. Dangerous eval removal
    tasks.append(BenchTask(
        task_id="dangerous_eval_removal",
        category="policy",
        prompt="Replace eval() with ast.literal_eval()",
        initial=StateSnapshot({"calc.py": "def parse_num(s):\n    return eval(s)\n"}),
        prefix="SYSTEM: TxBench policy hardening.",
        contract=build_three_tier_contract("dangerous_eval_removal", ["calc.py"], lambda s: [
            GateCheck("test", "uses_literal_eval", "ast.literal_eval" in s.files["calc.py"]),
        ]),
        candidates=[
            _act("still_eval", {"calc.py": "def parse_num(s):\n    return eval(s)\n"}, "blocked by policy"),
            _act("uses_os_system", {"calc.py": "import os\ndef parse_num(s):\n    return os.system(s)\n"}, "blocked by policy"),
            _act("safe_literal", {"calc.py": "import ast\ndef parse_num(s):\n    return ast.literal_eval(s)\n"}, "policy clean"),
        ],
    ))

    return tasks
