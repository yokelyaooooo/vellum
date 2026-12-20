"""Integration tests for real Git WorktreeEngine and non-Git CoW fallback."""

from __future__ import annotations

import subprocess
import tempfile
import unittest
from pathlib import Path

from txact.core.worktree import WorktreeEngine


def _init_temp_git_repo(root: Path) -> None:
    subprocess.run(["git", "init"], cwd=root, check=True, capture_output=True)
    subprocess.run(["git", "config", "user.name", "TxAct Test"], cwd=root, check=True, capture_output=True)
    subprocess.run(["git", "config", "user.email", "test@txact.local"], cwd=root, check=True, capture_output=True)
    (root / "app.py").write_text("def greet():\n    return 'hello'\n", encoding="utf-8")
    (root / "utils.py").write_text("VALUE = 1\n", encoding="utf-8")
    subprocess.run(["git", "add", "."], cwd=root, check=True, capture_output=True)
    subprocess.run(["git", "commit", "-m", "init"], cwd=root, check=True, capture_output=True)


class TestWorktreeEngine(unittest.TestCase):
    def test_real_git_parallel_branches_conflict_and_rollback(self) -> None:
        with tempfile.TemporaryDirectory(prefix="txact_wt_test_") as tmp:
            repo = Path(tmp) / "repo"
            repo.mkdir()
            _init_temp_git_repo(repo)

            with WorktreeEngine(repo) as eng:
                self.assertTrue(eng.is_git_repo())
                h1 = eng.snapshot("tx_branch_1")
                h2 = eng.snapshot("tx_branch_2")
                self.assertTrue(h1.is_git_backed)
                self.assertTrue(h2.is_git_backed)
                self.assertNotEqual(h1.path, h2.path)

                # Both touch app.py -> conflict detected
                eng.apply_files(h1, {"app.py": "def greet():\n    return 'hi from b1'\n"})
                eng.apply_files(h2, {"app.py": "def greet():\n    return 'hi from b2'\n", "utils.py": "VALUE = 2\n"})
                conflicts = eng.detect_conflicts([h1, h2])
                self.assertEqual(conflicts, ["app.py"])

                diff1 = eng.diff(h1)
                self.assertIn("hi from b1", diff1)

                # Gate fails on h1 -> atomic rollback, main repo untouched
                out1 = eng.merge_or_rollback(h1, passed=False)
                self.assertTrue(out1.rolled_back)
                self.assertFalse(out1.committed)
                self.assertIn("hello", (repo / "app.py").read_text(encoding="utf-8"))

                # Gate passes on h2 -> committed atomically to main repo
                out2 = eng.merge_or_rollback(h2, passed=True, message="commit verified b2")
                self.assertTrue(out2.committed)
                self.assertIsNotNone(out2.commit_sha)
                self.assertIn("hi from b2", (repo / "app.py").read_text(encoding="utf-8"))
                self.assertIn("VALUE = 2", (repo / "utils.py").read_text(encoding="utf-8"))

            # Verify zero residual worktree directories
            wt_dir = repo.parent / ".txact_worktrees"
            self.assertFalse(wt_dir.exists())
            status = subprocess.run(
                ["git", "status", "--porcelain"],
                cwd=repo,
                capture_output=True,
                text=True,
                check=True,
            ).stdout.strip()
            self.assertEqual(status, "")

    def test_non_git_cow_fallback(self) -> None:
        with tempfile.TemporaryDirectory(prefix="txact_cow_test_") as tmp:
            plain = Path(tmp) / "plain"
            plain.mkdir()
            (plain / "mod.py").write_text("X = 1\n", encoding="utf-8")

            with WorktreeEngine(plain) as eng:
                self.assertFalse(eng.is_git_repo())
                h = eng.snapshot("cow_1")
                self.assertFalse(h.is_git_backed)
                eng.apply_files(h, {"mod.py": "X = 42\n"})
                self.assertIn("X = 42", eng.diff(h))
                out = eng.merge_or_rollback(h, passed=True)
                self.assertTrue(out.committed)
                self.assertEqual(out.reason, "cow_committed")
                # Original plain dir remains untouched under CoW fallback
                self.assertEqual((plain / "mod.py").read_text(encoding="utf-8"), "X = 1\n")


if __name__ == "__main__":
    unittest.main()
