"""Multi-file Copy-on-Write StateSnapshot, 3-way merge, and Git Worktree adapter."""

from __future__ import annotations

import copy
import hashlib
import json
import subprocess
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


@dataclass(frozen=True)
class MergeResult:
    """Result of a 3-way merge over immutable StateSnapshots."""

    merged: "StateSnapshot"
    conflicts: List[str]
    auto_merged_files: List[str]

    @property
    def ok(self) -> bool:
        return len(self.conflicts) == 0


@dataclass(frozen=True)
class StateSnapshot:
    """Immutable content-addressed snapshot representing multi-file repository state."""

    files: Dict[str, str]
    metadata: Dict[str, Any] = field(default_factory=dict)

    def content_hash(self) -> str:
        payload = json.dumps(
            {
                "files": dict(sorted(self.files.items())),
                "metadata": dict(sorted(self.metadata.items())),
            },
            sort_keys=True,
            ensure_ascii=False,
        )
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:12]

    def apply_patch(self, updates: Dict[str, Optional[str]]) -> "StateSnapshot":
        """Copy-on-write state transition. Value None deletes a file."""
        new_files = copy.copy(self.files)
        for path, content in updates.items():
            if content is None:
                new_files.pop(path, None)
            else:
                new_files[path] = content
        return StateSnapshot(files=new_files, metadata=copy.copy(self.metadata))

    def diff_keys(self, other: "StateSnapshot") -> List[str]:
        all_keys = set(self.files) | set(other.files)
        return sorted(k for k in all_keys if self.files.get(k) != other.files.get(k))

    @staticmethod
    def three_way_merge(
        base: "StateSnapshot",
        ours: "StateSnapshot",
        theirs: "StateSnapshot",
    ) -> MergeResult:
        """Deterministic 3-way file-level merge with explicit conflict detection."""
        all_keys = sorted(set(base.files) | set(ours.files) | set(theirs.files))
        merged_files: Dict[str, str] = {}
        conflicts: List[str] = []
        auto_merged: List[str] = []

        for key in all_keys:
            b = base.files.get(key)
            o = ours.files.get(key)
            t = theirs.files.get(key)

            if o == t:
                if o is not None:
                    merged_files[key] = o
            elif o == b:
                if t is not None:
                    merged_files[key] = t
                auto_merged.append(key)
            elif t == b:
                if o is not None:
                    merged_files[key] = o
                auto_merged.append(key)
            else:
                conflicts.append(key)
                # Preserve deterministic conflict marker without corrupting ours silently
                merged_files[key] = (
                    f"<<<<<<< OURS\n{o or ''}\n=======\n{t or ''}\n>>>>>>> THEIRS\n"
                )

        return MergeResult(
            merged=StateSnapshot(files=merged_files, metadata=copy.copy(ours.metadata)),
            conflicts=conflicts,
            auto_merged_files=auto_merged,
        )


class GitWorktreeAdapter:
    """Optional real Git Worktree isolation layer for filesystem-backed speculative branches."""

    def __init__(self, repo_root: Path):
        self.repo_root = Path(repo_root).resolve()

    def is_git_repo(self) -> bool:
        return (self.repo_root / ".git").exists()

    def plan_worktree_path(self, branch_id: str, base_dir: Optional[Path] = None) -> Path:
        root = Path(base_dir) if base_dir else self.repo_root.parent / ".txact_worktrees"
        return root / branch_id

    def create_worktree(self, branch_id: str, ref: str = "HEAD", base_dir: Optional[Path] = None) -> Path:
        wt_path = self.plan_worktree_path(branch_id, base_dir)
        wt_path.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            ["git", "worktree", "add", "--detach", str(wt_path), ref],
            cwd=self.repo_root,
            check=True,
            capture_output=True,
            text=True,
        )
        return wt_path

    def remove_worktree(self, wt_path: Path) -> None:
        subprocess.run(
            ["git", "worktree", "remove", "--force", str(wt_path)],
            cwd=self.repo_root,
            check=False,
            capture_output=True,
            text=True,
        )

    @staticmethod
    def snapshot_from_dir(directory: Path, patterns: Tuple[str, ...] = ("*.py",)) -> StateSnapshot:
        files: Dict[str, str] = {}
        root = Path(directory)
        for pat in patterns:
            for path in sorted(root.rglob(pat)):
                if ".git" in path.parts or "__pycache__" in path.parts:
                    continue
                rel = path.relative_to(root).as_posix()
                files[rel] = path.read_text(encoding="utf-8", errors="replace")
        return StateSnapshot(files=files)
