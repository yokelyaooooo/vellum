#!/usr/bin/env bash
set -euo pipefail

echo "=== TxAct v0.6 Installer ==="

if ! command -v python3 >/dev/null 2>&1; then
  echo "ERROR: python3 is required (>= 3.10)." >&2
  exit 1
fi

PY_VER="$(python3 -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')"
echo "Detected Python: ${PY_VER}"

if command -v git >/dev/null 2>&1; then
  echo "Detected Git: $(git --version)"
else
  echo "WARN: git not found; WorktreeEngine will automatically fall back to in-memory CoW snapshots."
fi

echo "Installing TxAct in editable mode..."
python3 -m pip install -e . --no-build-isolation >/dev/null 2>&1 || python3 -m pip install -e .

echo "Running self-check..."
python3 -m txact demo --json >/dev/null
python3 -m txact run --sample-fix >/dev/null
echo "Python CLI self-check PASSED."

if command -v cargo >/dev/null 2>&1 && command -v rustc >/dev/null 2>&1; then
  echo "Detected Rust: $(rustc --version)"
  echo "You can build the native TUI with: cd txact-rs && cargo build --release"
else
  echo "INFO: Rust toolchain not detected (optional). Install via https://rustup.rs to build txact-rs."
fi

echo "=== Done! Try: txact gui  |  txact tui  |  txact run --sample-fix ==="
