"""Real Git Worktree isolation engine with atomic rollback and CoW fallback."""

from __future__ import annotations

import difflib
import shutil
import subprocess
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from .state import StateSnapshot


@dataclass
class WorktreeHandle:
    """Handle representing an isolated transactional workspace."""

    tx_id: str
    path: Path
    branch_name: str
    base_ref: str
    is_git_backed: bool
    created_at: float = field(default_factory=time.time)
    modified_files: List[str] = field(default_factory=list)
    _fallback_snapshot: Optional[StateSnapshot] = None
    _fallback_base: Optional[StateSnapshot] = None


@dataclass
class WorktreeOutcome:
    """Outcome of commit or rollback on a transactional worktree."""

    tx_id: str
    committed: bool
    rolled_back: bool
    conflicts: List[str] = field(default_factory=list)
    changed_files: List[str] = field(default_factory=list)
    commit_sha: Optional[str] = None
    reason: str = ""
    diff_text: str = ""


class WorktreeEngine:
    """Manages lightweight Git Worktree snapshots with seamless CoW fallback."""

    def __init__(
        self,
        repo_root: Optional[Path] = None,
        worktree_root: Optional[Path] = None,
    ) -> None:
        self.repo_root = Path(repo_root).resolve() if repo_root else None
        self.worktree_root = (
            Path(worktree_root).resolve()
            if worktree_root
            else (self.repo_root.parent / ".txact_worktrees" if self.repo_root else None)
        )
        self._handles: Dict[str, WorktreeHandle] = {}

    def __enter__(self) -> "WorktreeEngine":
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        self.cleanup()

    def is_git_repo(self) -> bool:
        """Return True only when repo_root is a valid Git repo with a HEAD commit."""
        if not self.repo_root or not self.repo_root.exists():
            return False
        res = subprocess.run(
            ["git", "rev-parse", "--verify", "HEAD"],
            cwd=self.repo_root,
            capture_output=True,
            text=True,
            check=False,
        )
        return res.returncode == 0

    def snapshot(
        self,
        tx_id: str,
        ref: str = "HEAD",
        initial_files: Optional[Dict[str, str]] = None,
    ) -> WorktreeHandle:
        """Create or reuse an isolated worktree; falls back to in-memory CoW if non-Git."""
        if tx_id in self._handles:
            return self._handles[tx_id]

        if self.is_git_repo():
            assert self.repo_root is not None and self.worktree_root is not None
            self.worktree_root.mkdir(parents=True, exist_ok=True)
            wt_path = self.worktree_root / tx_id
            branch_name = f"txact/{tx_id}"
            if wt_path.exists():
                self._remove_git_worktree(wt_path)
            base_sha = subprocess.run(
                ["git", "rev-parse", ref],
                cwd=self.repo_root,
                capture_output=True,
                text=True,
                check=True,
            ).stdout.strip()
            subprocess.run(
                ["git", "worktree", "add", "--detach", str(wt_path), base_sha],
                cwd=self.repo_root,
                capture_output=True,
                text=True,
                check=True,
            )
            handle = WorktreeHandle(
                tx_id=tx_id,
                path=wt_path,
                branch_name=branch_name,
                base_ref=base_sha,
                is_git_backed=True,
            )
        else:
            files = dict(initial_files) if initial_files is not None else self._read_dir_files(self.repo_root)
            snap = StateSnapshot(files=files)
            handle = WorktreeHandle(
                tx_id=tx_id,
                path=self.repo_root or Path("."),
                branch_name=f"cow/{tx_id}",
                base_ref=snap.content_hash(),
                is_git_backed=False,
                _fallback_snapshot=snap,
                _fallback_base=snap,
            )

        self._handles[tx_id] = handle
        return handle

    def apply_files(self, handle: WorktreeHandle, updates: Dict[str, Optional[str]]) -> None:
        """Apply file writes or deletions (value None) inside the isolated handle."""
        for rel, content in updates.items():
            norm = Path(rel).as_posix().lstrip("/")
            if norm not in handle.modified_files:
                handle.modified_files.append(norm)
            if handle.is_git_backed:
                target = handle.path / norm
                if content is None:
                    if target.exists():
                        target.unlink()
                else:
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_text(content, encoding="utf-8")
            else:
                assert handle._fallback_snapshot is not None
                handle._fallback_snapshot = handle._fallback_snapshot.apply_patch({norm: content})

    def read_file(self, handle: WorktreeHandle, rel_path: str) -> Optional[str]:
        norm = Path(rel_path).as_posix().lstrip("/")
        if handle.is_git_backed:
            target = handle.path / norm
            return target.read_text(encoding="utf-8") if target.exists() else None
        assert handle._fallback_snapshot is not None
        return handle._fallback_snapshot.files.get(norm)

    def current_snapshot(self, handle: WorktreeHandle, patterns: Tuple[str, ...] = ("*",)) -> StateSnapshot:
        if not handle.is_git_backed:
            assert handle._fallback_snapshot is not None
            return handle._fallback_snapshot
        return StateSnapshot(files=self._read_dir_files(handle.path, patterns=patterns))

    def diff(self, handle: WorktreeHandle, target_ref: Optional[str] = None) -> str:
        """Return unified diff for the transaction worktree against its base state."""
        ref = target_ref or handle.base_ref
        if handle.is_git_backed:
            # Include untracked files in diff via git status + intent-to-add
            subprocess.run(
                ["git", "add", "-N", "."],
                cwd=handle.path,
                capture_output=True,
                text=True,
                check=False,
            )
            res = subprocess.run(
                ["git", "diff", ref],
                cwd=handle.path,
                capture_output=True,
                text=True,
                check=False,
            )
            return res.stdout

        assert handle._fallback_base is not None and handle._fallback_snapshot is not None
        chunks: List[str] = []
        for key in handle._fallback_base.diff_keys(handle._fallback_snapshot):
            old = (handle._fallback_base.files.get(key) or "").splitlines(keepends=True)
            new = (handle._fallback_snapshot.files.get(key) or "").splitlines(keepends=True)
            chunks.extend(
                difflib.unified_diff(old, new, fromfile=f"a/{key}", tofile=f"b/{key}")
            )
        return "".join(chunks)

    def detect_conflicts(self, handles: List[WorktreeHandle]) -> List[str]:
        """Detect files modified by more than one parallel speculative worktree."""
        touches: Dict[str, int] = {}
        for h in handles:
            seen = set(self._changed_files(h))
            for rel in seen:
                touches[rel] = touches.get(rel, 0) + 1
        return sorted(rel for rel, count in touches.items() if count > 1)

    def merge_or_rollback(
        self,
        handle: WorktreeHandle,
        passed: bool,
        message: str = "txact: commit verified transaction",
    ) -> WorktreeOutcome:
        """Atomically commit verified changes to the main repo, or rollback cleanly."""
        changed = self._changed_files(handle)
        diff_text = self.diff(handle)

        if not passed:
            self.cleanup(handle)
            return WorktreeOutcome(
                tx_id=handle.tx_id,
                committed=False,
                rolled_back=True,
                changed_files=changed,
                reason="contract_gate_failed",
                diff_text=diff_text,
            )

        if not handle.is_git_backed:
            assert handle._fallback_snapshot is not None
            return WorktreeOutcome(
                tx_id=handle.tx_id,
                committed=True,
                rolled_back=False,
                changed_files=changed,
                commit_sha=handle._fallback_snapshot.content_hash(),
                reason="cow_committed",
                diff_text=diff_text,
            )

        assert self.repo_root is not None
        # Check if main repo HEAD moved or has conflicting uncommitted changes
        conflicts = self._check_main_conflicts(handle, changed)
        if conflicts:
            self.cleanup(handle)
            return WorktreeOutcome(
                tx_id=handle.tx_id,
                committed=False,
                rolled_back=True,
                conflicts=conflicts,
                changed_files=changed,
                reason="merge_conflict",
                diff_text=diff_text,
            )

        # Apply verified worktree changes atomically into main repo & commit
        try:
            for rel in changed:
                src = handle.path / rel
                dst = self.repo_root / rel
                if src.exists():
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(src, dst)
                elif dst.exists():
                    dst.unlink()

            if changed:
                subprocess.run(
                    ["git", "add", "-A", "--", *changed],
                    cwd=self.repo_root,
                    capture_output=True,
                    text=True,
                    check=True,
                )
                subprocess.run(
                    ["git", "commit", "-m", message],
                    cwd=self.repo_root,
                    capture_output=True,
                    text=True,
                    check=True,
                )
            sha = subprocess.run(
                ["git", "rev-parse", "--short", "HEAD"],
                cwd=self.repo_root,
                capture_output=True,
                text=True,
                check=True,
            ).stdout.strip()
        except subprocess.CalledProcessError as exc:
            self.cleanup(handle)
            return WorktreeOutcome(
                tx_id=handle.tx_id,
                committed=False,
                rolled_back=True,
                changed_files=changed,
                reason=f"git_error: {exc.stderr.strip() or exc}",
                diff_text=diff_text,
            )

        self.cleanup(handle)
        return WorktreeOutcome(
            tx_id=handle.tx_id,
            committed=True,
            rolled_back=False,
            changed_files=changed,
            commit_sha=sha,
            reason="git_committed",
            diff_text=diff_text,
        )

    def cleanup(self, handle: Optional[WorktreeHandle] = None) -> None:
        """Remove one or all tracked worktrees and prune stale Git metadata."""
        targets = [handle] if handle is not None else list(self._handles.values())
        for h in targets:
            if h.is_git_backed and h.path.exists():
                self._remove_git_worktree(h.path)
            self._handles.pop(h.tx_id, None)

        if self.is_git_repo() and self.repo_root is not None:
            subprocess.run(
                ["git", "worktree", "prune"],
                cwd=self.repo_root,
                capture_output=True,
                text=True,
                check=False,
            )
        if self.worktree_root and self.worktree_root.exists():
            try:
                if not any(self.worktree_root.iterdir()):
                    self.worktree_root.rmdir()
            except OSError:
                pass

    def _remove_git_worktree(self, wt_path: Path) -> None:
        assert self.repo_root is not None
        subprocess.run(
            ["git", "worktree", "remove", "--force", str(wt_path)],
            cwd=self.repo_root,
            capture_output=True,
            text=True,
            check=False,
        )
        if wt_path.exists():
            shutil.rmtree(wt_path, ignore_errors=True)

    def _changed_files(self, handle: WorktreeHandle) -> List[str]:
        if not handle.is_git_backed:
            assert handle._fallback_base is not None and handle._fallback_snapshot is not None
            return handle._fallback_base.diff_keys(handle._fallback_snapshot)
        res = subprocess.run(
            ["git", "status", "--porcelain"],
            cwd=handle.path,
            capture_output=True,
            text=True,
            check=False,
        )
        files: List[str] = []
        for line in res.stdout.splitlines():
            if len(line) >= 4:
                path_part = line[3:].strip()
                if " -> " in path_part:
                    path_part = path_part.split(" -> ", 1)[1].strip()
                files.append(path_part)
        return sorted(set(files) | set(handle.modified_files))

    def _check_main_conflicts(self, handle: WorktreeHandle, changed: List[str]) -> List[str]:
        assert self.repo_root is not None
        conflicts: List[str] = []
        head_sha = subprocess.run(
            ["git", "rev-parse", "HEAD"],
            cwd=self.repo_root,
            capture_output=True,
            text=True,
            check=False,
        ).stdout.strip()
        if head_sha and head_sha != handle.base_ref:
            diff_res = subprocess.run(
                ["git", "diff", "--name-only", handle.base_ref, head_sha],
                cwd=self.repo_root,
                capture_output=True,
                text=True,
                check=False,
            )
            moved_files = {l.strip() for l in diff_res.stdout.splitlines() if l.strip()}
            conflicts.extend(sorted(moved_files & set(changed)))

        status_res = subprocess.run(
            ["git", "status", "--porcelain"],
            cwd=self.repo_root,
            capture_output=True,
            text=True,
            check=False,
        )
        dirty_files = {l[3:].strip() for l in status_res.stdout.splitlines() if len(l) >= 4}
        conflicts.extend(sorted((dirty_files & set(changed)) - set(conflicts)))
        return conflicts

    @staticmethod
    def _read_dir_files(root: Optional[Path], patterns: Tuple[str, ...] = ("*",)) -> Dict[str, str]:
        if not root or not root.exists():
            return {}
        files: Dict[str, str] = {}
        for pat in patterns:
            for path in sorted(root.rglob(pat)):
                if not path.is_file():
                    continue
                if any(p in path.parts for p in (".git", "__pycache__", ".txact_worktrees")):
                    continue
                rel = path.relative_to(root).as_posix()
                try:
                    files[rel] = path.read_text(encoding="utf-8")
                except UnicodeDecodeError:
                    continue
        return files
