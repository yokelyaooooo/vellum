# Contributing to TxAct

Thank you for helping build deterministic, verifiable agent runtimes.

## Local Setup

TxAct v0.2 has zero required runtime dependencies (Python 3.10+):

```bash
python3 -m unittest discover -s tests -v
python3 -m txact bench --iterations 5
```

## Pull Request Checklist

1. Keep `txact/core/` free of heavy external dependencies.
2. Add unit tests for any new contract gate, router backend, or state transition.
3. Verify both `txact tui --headless` and `tests/test_gui_api.py` pass before opening a PR.
4. Keep commits focused and reference any related issue number.
