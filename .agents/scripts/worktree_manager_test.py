#!/usr/bin/env python3
"""worktree_manager のユニットテスト。一時ディレクトリの Git リポジトリだけを使う。"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))

import worktree_manager as wm  # noqa: E402

GIT_ENV = {
    "GIT_AUTHOR_NAME": "test",
    "GIT_AUTHOR_EMAIL": "test@example.com",
    "GIT_COMMITTER_NAME": "test",
    "GIT_COMMITTER_EMAIL": "test@example.com",
    "GIT_CONFIG_GLOBAL": os.devnull,
    "GIT_CONFIG_NOSYSTEM": "1",
}


def git(cwd: Path, *args: str) -> str:
    result = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, check=True)
    return result.stdout.strip()


class WorktreeManagerTest(unittest.TestCase):
    def setUp(self) -> None:
        self.env = patch.dict(os.environ, GIT_ENV)
        self.env.start()
        os.environ.pop(wm.ROOT_ENV, None)
        self.tmp = Path(tempfile.mkdtemp()).resolve()
        origin = self.tmp / "origin.git"
        git(self.tmp, "init", "--bare", "-b", "development", str(origin))
        self.main = self.tmp / "repo"
        git(self.tmp, "clone", "-q", str(origin), str(self.main))
        (self.main / ".gitignore").write_text(".env*\nnode_modules/\n", encoding="utf-8")
        (self.main / "README.md").write_text("x\n", encoding="utf-8")
        git(self.main, "add", ".")
        git(self.main, "commit", "-q", "-m", "init")
        git(self.main, "push", "-q", "origin", "HEAD:development")
        git(self.main, "fetch", "-q", "origin")
        (self.main / "user").mkdir()
        (self.main / "user" / ".env.development").write_text("A=1\n", encoding="utf-8")
        (self.main / "node_modules").mkdir()
        (self.main / "node_modules" / ".env.ignored").write_text("B=1\n", encoding="utf-8")
        self.root = self.tmp / "repo-worktree"

    def tearDown(self) -> None:
        self.env.stop()
        shutil.rmtree(self.tmp, ignore_errors=True)

    def _commit_in(self, path: Path, name: str) -> str:
        (path / name).write_text(name, encoding="utf-8")
        git(path, "add", name)
        git(path, "commit", "-q", "-m", name)
        return git(path, "rev-parse", "HEAD")

    # --- root / validate ---

    def test_root_is_sibling_of_main_clone(self) -> None:
        self.assertEqual(wm.worktree_root(wm.resolve_main_clone_root(self.main)), self.root)

    def test_root_env_override(self) -> None:
        with patch.dict(os.environ, {wm.ROOT_ENV: str(self.tmp / "custom")}):
            self.assertEqual(wm.worktree_root(self.main), self.tmp / "custom")

    def test_validate_rejects_protected_and_tree(self) -> None:
        for branch in ("development", "main", "production", "tree/4", "backup/x", "nobranch", ""):
            with self.subTest(branch=branch), self.assertRaises(ValueError):
                wm.validate_branch(branch)
        wm.validate_branch("ai/2557-worktree-per-issue")

    # --- create ---

    def test_create_new_branch_from_development_and_copy_env(self) -> None:
        result = wm.create("feat/1-new-thing", cwd=self.main)
        path = self.root / "feat-1-new-thing"
        self.assertTrue(result["created"])
        self.assertEqual(Path(result["path"]), path)
        self.assertEqual(result["source"], "origin/development")
        self.assertEqual(result["copied_env"], ["user/.env.development"])
        self.assertEqual((path / "user" / ".env.development").read_text(), "A=1\n")
        self.assertFalse((path / "node_modules").exists())
        self.assertEqual(git(path, "branch", "--show-current"), "feat/1-new-thing")
        self.assertEqual(
            git(path, "rev-parse", "HEAD"), git(self.main, "rev-parse", "origin/development")
        )

    def test_create_reuses_existing_worktree(self) -> None:
        first = wm.create("feat/1-new-thing", cwd=self.main)
        second = wm.create("feat/1-new-thing", cwd=Path(first["path"]))
        self.assertFalse(second["created"])
        self.assertEqual(first["path"], second["path"])

    def test_create_tracks_remote_only_branch(self) -> None:
        git(self.main, "checkout", "-q", "-b", "fix/2-remote")
        sha = self._commit_in(self.main, "remote.txt")
        git(self.main, "push", "-q", "origin", "fix/2-remote")
        git(self.main, "checkout", "-q", "development")
        git(self.main, "branch", "-q", "-D", "fix/2-remote")
        result = wm.create("fix/2-remote", cwd=self.main)
        self.assertEqual(result["source"], "origin/fix/2-remote")
        self.assertEqual(git(Path(result["path"]), "rev-parse", "HEAD"), sha)

    def test_create_uses_existing_local_branch(self) -> None:
        git(self.main, "branch", "doc/3-local", "development")
        result = wm.create("doc/3-local", cwd=self.main)
        self.assertEqual(result["source"], "doc/3-local")

    # --- cleanup ---

    def _make(self, branch: str) -> tuple[Path, str]:
        path = Path(wm.create(branch, cwd=self.main)["path"])
        head = self._commit_in(path, f"{wm.branch_slug(branch)}.txt")
        return path, head

    def _cleanup(self, prs: dict[str, list[dict[str, Any]]], **kwargs: Any) -> dict[str, dict]:
        cwd = kwargs.pop("cwd", self.main)
        results = wm.cleanup(cwd=cwd, pr_list=lambda b: prs.get(b, []), **kwargs)
        return {r["branch"]: r for r in results}

    def test_cleanup_removes_merged_and_deletes_branch(self) -> None:
        path, head = self._make("feat/10-merged")
        (path / "node_modules").mkdir()
        (path / "node_modules" / "x.js").write_text("1", encoding="utf-8")
        res = self._cleanup({"feat/10-merged": [{"number": 1, "state": "MERGED", "headRefOid": head}]})
        self.assertEqual(res["feat/10-merged"]["action"], "removed")
        self.assertTrue(res["feat/10-merged"]["branch_deleted"])
        self.assertFalse(path.exists())
        self.assertEqual(git(self.main, "branch", "--list", "feat/10-merged"), "")

    def test_cleanup_removes_when_head_is_ancestor_of_merged_head(self) -> None:
        path, head = self._make("feat/11-ancestor")
        later = self._commit_in(path, "later.txt")
        git(path, "reset", "-q", "--hard", head)
        res = self._cleanup({"feat/11-ancestor": [{"number": 2, "state": "MERGED", "headRefOid": later}]})
        self.assertEqual(res["feat/11-ancestor"]["action"], "removed")

    def test_cleanup_skips_unsafe_cases(self) -> None:
        _, head_open = self._make("feat/20-open")
        dirty, head_dirty = self._make("feat/21-dirty")
        (dirty / "wip.txt").write_text("wip", encoding="utf-8")
        self._make("feat/22-unmerged")
        self._make("feat/23-nopr")
        prs = {
            "feat/20-open": [
                {"number": 3, "state": "MERGED", "headRefOid": head_open},
                {"number": 4, "state": "OPEN", "headRefOid": head_open},
            ],
            "feat/21-dirty": [{"number": 5, "state": "MERGED", "headRefOid": head_dirty}],
            "feat/22-unmerged": [{"number": 6, "state": "MERGED", "headRefOid": "0" * 40}],
        }
        res = self._cleanup(prs)
        self.assertEqual(res["feat/20-open"]["reason"], "open_pr")
        self.assertEqual(res["feat/21-dirty"]["reason"], "dirty")
        self.assertEqual(res["feat/22-unmerged"]["reason"], "unmerged_commits")
        self.assertEqual(res["feat/23-nopr"]["reason"], "not_merged")
        for branch in res:
            self.assertTrue(Path(res[branch]["path"]).exists())

    def test_cleanup_skips_current_worktree(self) -> None:
        path, head = self._make("feat/30-current")
        res = self._cleanup(
            {"feat/30-current": [{"number": 7, "state": "MERGED", "headRefOid": head}]},
            cwd=path / "user",
        )
        self.assertEqual(res["feat/30-current"]["reason"], "current")
        self.assertTrue(path.exists())

    def test_cleanup_dry_run_keeps_worktree(self) -> None:
        path, head = self._make("feat/40-dry")
        res = self._cleanup(
            {"feat/40-dry": [{"number": 8, "state": "MERGED", "headRefOid": head}]}, dry_run=True
        )
        self.assertEqual(res["feat/40-dry"]["action"], "would_remove")
        self.assertTrue(path.exists())

    def test_cleanup_skips_when_pr_lookup_fails(self) -> None:
        path, _ = self._make("feat/50-ghfail")

        def boom(_: str) -> list[dict[str, Any]]:
            raise RuntimeError("gh not available")

        results = wm.cleanup(cwd=self.main, pr_list=boom)
        self.assertTrue(results[0]["reason"].startswith("pr_lookup_failed"))
        self.assertTrue(path.exists())

    def test_cleanup_ignores_worktrees_outside_root(self) -> None:
        outside = self.tmp / "elsewhere"
        git(self.main, "worktree", "add", "-q", "-b", "feat/60-outside", str(outside), "development")
        head = git(outside, "rev-parse", "HEAD")
        res = self._cleanup({"feat/60-outside": [{"number": 9, "state": "MERGED", "headRefOid": head}]})
        self.assertNotIn("feat/60-outside", res)
        self.assertTrue(outside.exists())


if __name__ == "__main__":
    unittest.main()
