#!/usr/bin/env python3
"""作業ブランチごとの worktree を `<メインクローン>-worktree/` 配下で作成・削除する。

- create <branch>: worktree を作る（既にあれば再利用）。gitignored の `.env*` をメインクローンからコピーする
- cleanup [--dry-run]: PR がマージ済みで安全に消せる worktree とローカルブランチを削除する
- root: 配置先ディレクトリを表示する

配置先は環境変数 SHOKUJII_WORKTREE_ROOT で上書きできる。
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

DEFAULT_ORIGIN_REPO = "nijuniinc/bokudeli-event-new"
DEFAULT_BASE = "origin/development"
ROOT_ENV = "SHOKUJII_WORKTREE_ROOT"
PROTECTED_BRANCHES = {"development", "main", "production"}
FORBIDDEN_PREFIXES = ("tree/", "backup/", "dependabot/")

PrListFn = Callable[[str], list[dict[str, Any]]]


def _git(args: list[str], cwd: Path, check: bool = True) -> subprocess.CompletedProcess[str]:
    result = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, check=False)
    if check and result.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)} が失敗: {result.stderr.strip()}")
    return result


def resolve_main_clone_root(cwd: Path | None = None) -> Path:
    work = cwd or Path.cwd()
    out = _git(["rev-parse", "--git-common-dir"], work).stdout.strip()
    common = Path(out)
    if not common.is_absolute():
        common = work / common
    return common.resolve().parent


def worktree_root(main: Path) -> Path:
    override = os.environ.get(ROOT_ENV)
    if override:
        return Path(override).expanduser().resolve()
    return main.parent / f"{main.name}-worktree"


def branch_slug(branch: str) -> str:
    return branch.replace("/", "-")


def validate_branch(branch: str) -> None:
    if not branch or branch in PROTECTED_BRANCHES:
        raise ValueError(f"作業ブランチにできない: {branch!r}")
    if branch.startswith(FORBIDDEN_PREFIXES):
        raise ValueError(f"{branch} は作業ブランチに使えないプレフィックス")
    if "/" not in branch:
        raise ValueError(f"<prefix>/<issue番号>-<説明> の形式にする: {branch}")


def list_worktrees(main: Path) -> list[dict[str, Any]]:
    out = _git(["worktree", "list", "--porcelain"], main).stdout
    items: list[dict[str, Any]] = []
    current: dict[str, Any] = {}
    for line in out.splitlines() + [""]:
        if not line:
            if current:
                items.append(current)
                current = {}
            continue
        key, _, value = line.partition(" ")
        if key == "worktree":
            current["path"] = Path(value).resolve()
        elif key == "HEAD":
            current["head"] = value
        elif key == "branch":
            current["branch"] = value.removeprefix("refs/heads/")
        elif key in ("locked", "prunable", "detached", "bare"):
            current[key] = True
    return items


def _is_within(path: Path, parent: Path) -> bool:
    try:
        path.resolve().relative_to(parent.resolve())
    except ValueError:
        return False
    return True


def _ref_exists(main: Path, ref: str) -> bool:
    return _git(["rev-parse", "--verify", "--quiet", ref], main, check=False).returncode == 0


def _remote_branch_exists(main: Path, branch: str) -> bool:
    result = _git(["ls-remote", "--exit-code", "--heads", "origin", branch], main, check=False)
    return result.returncode == 0


def copy_env_files(main: Path, dest: Path) -> list[str]:
    """メインクローンにある gitignored の `.env*` を同じ相対パスへコピーする。中身は読まない。"""
    out = _git(
        ["ls-files", "--others", "--ignored", "--exclude-standard", "--directory"], main
    ).stdout
    copied: list[str] = []
    for rel in out.splitlines():
        if rel.endswith("/") or not Path(rel).name.startswith(".env"):
            continue
        src = main / rel
        target = dest / rel
        if not src.is_file() or target.exists():
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, target)
        copied.append(rel)
    return copied


def create(branch: str, base: str = DEFAULT_BASE, cwd: Path | None = None) -> dict[str, Any]:
    validate_branch(branch)
    main = resolve_main_clone_root(cwd)
    for wt in list_worktrees(main):
        if wt.get("branch") == branch:
            return {"path": str(wt["path"]), "branch": branch, "created": False, "copied_env": []}

    root = worktree_root(main)
    path = root / branch_slug(branch)
    if path.exists():
        raise RuntimeError(f"配置先が既に存在し、worktree として登録されていない: {path}")
    root.mkdir(parents=True, exist_ok=True)

    remote, _, remote_branch = base.partition("/")
    if remote == "origin" and remote_branch:
        _git(["fetch", "origin", remote_branch], main)

    if _ref_exists(main, f"refs/heads/{branch}"):
        _git(["worktree", "add", str(path), branch], main)
        source = branch
    elif _remote_branch_exists(main, branch):
        _git(["fetch", "origin", f"{branch}:refs/remotes/origin/{branch}"], main)
        _git(["worktree", "add", "--track", "-b", branch, str(path), f"origin/{branch}"], main)
        source = f"origin/{branch}"
    else:
        _git(["worktree", "add", "--no-track", "-b", branch, str(path), base], main)
        source = base

    copied = copy_env_files(main, path)
    return {
        "path": str(path),
        "branch": branch,
        "created": True,
        "source": source,
        "copied_env": copied,
    }


def gh_pr_list(branch: str, repo: str = DEFAULT_ORIGIN_REPO) -> list[dict[str, Any]]:
    try:
        result = subprocess.run(
            [
                "gh", "pr", "list", "--repo", repo, "--head", branch, "--state", "all",
                "--json", "number,state,headRefOid",
            ],
            capture_output=True,
            text=True,
            check=False,
        )
    except OSError as exc:
        raise RuntimeError(f"gh を実行できない: {exc}") from exc
    if result.returncode != 0:
        raise RuntimeError(f"gh pr list が失敗: {result.stderr.strip()}")
    data = json.loads(result.stdout or "[]")
    if not isinstance(data, list):
        raise RuntimeError("gh pr list の出力が配列ではない")
    return data


def _head_in_merged_pr(main: Path, head: str, merged: list[dict[str, Any]]) -> bool:
    for pr in merged:
        oid = pr.get("headRefOid")
        if not isinstance(oid, str) or not oid:
            continue
        if oid == head:
            return True
        if _git(["cat-file", "-e", f"{oid}^{{commit}}"], main, check=False).returncode != 0:
            continue
        if _git(["merge-base", "--is-ancestor", head, oid], main, check=False).returncode == 0:
            return True
    return False


def cleanup(
    dry_run: bool = False,
    cwd: Path | None = None,
    pr_list: PrListFn | None = None,
) -> list[dict[str, Any]]:
    """配置先配下の worktree のうち、次をすべて満たすものだけ削除する。

    PR がマージ済みで open PR が無い / 未コミット変更が無い / HEAD がマージ済み PR の head に含まれる /
    lock されていない / 現在のセッションの作業ディレクトリではない
    """
    work = (cwd or Path.cwd()).resolve()
    main = resolve_main_clone_root(work)
    root = worktree_root(main)
    fetch_prs = pr_list or gh_pr_list
    if not dry_run:
        _git(["worktree", "prune"], main, check=False)

    results: list[dict[str, Any]] = []
    for wt in list_worktrees(main):
        path: Path = wt["path"]
        branch = wt.get("branch")
        if not _is_within(path, root) or path == main:
            continue
        entry: dict[str, Any] = {"path": str(path), "branch": branch}
        results.append(entry)
        if not branch:
            entry["action"] = "skip"
            entry["reason"] = "detached"
            continue
        if wt.get("locked"):
            entry["action"] = "skip"
            entry["reason"] = "locked"
            continue
        if _is_within(work, path):
            entry["action"] = "skip"
            entry["reason"] = "current"
            continue
        if wt.get("prunable") or not path.exists():
            entry["action"] = "skip"
            entry["reason"] = "missing"
            continue
        if _git(["status", "--porcelain"], path).stdout.strip():
            entry["action"] = "skip"
            entry["reason"] = "dirty"
            continue
        try:
            prs = fetch_prs(branch)
        except (RuntimeError, json.JSONDecodeError) as exc:
            entry["action"] = "skip"
            entry["reason"] = f"pr_lookup_failed: {exc}"
            continue
        if any(pr.get("state") == "OPEN" for pr in prs):
            entry["action"] = "skip"
            entry["reason"] = "open_pr"
            continue
        merged = [pr for pr in prs if pr.get("state") == "MERGED"]
        if not merged:
            entry["action"] = "skip"
            entry["reason"] = "not_merged"
            continue
        entry["prs"] = [pr.get("number") for pr in merged]
        if not _head_in_merged_pr(main, wt["head"], merged):
            entry["action"] = "skip"
            entry["reason"] = "unmerged_commits"
            continue
        if dry_run:
            entry["action"] = "would_remove"
            continue
        removed = _git(["worktree", "remove", str(path)], main, check=False)
        if removed.returncode != 0:
            entry["action"] = "error"
            entry["reason"] = removed.stderr.strip()
            continue
        # squash merge では `branch -d` が通らないため、HEAD がマージ済み PR に含まれることを確認したうえで -D
        deleted = _git(["branch", "-D", branch], main, check=False)
        entry["action"] = "removed"
        entry["branch_deleted"] = deleted.returncode == 0
    return results


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    p_create = sub.add_parser("create", help="作業ブランチの worktree を作る（既存なら再利用）")
    p_create.add_argument("branch")
    p_create.add_argument("--base", default=DEFAULT_BASE)
    p_cleanup = sub.add_parser("cleanup", help="マージ済み PR の worktree を削除する")
    p_cleanup.add_argument("--dry-run", action="store_true")
    sub.add_parser("root", help="worktree の配置先を表示する")
    args = parser.parse_args(argv)

    try:
        if args.command == "create":
            print(json.dumps(create(args.branch, base=args.base), ensure_ascii=False, indent=2))
        elif args.command == "cleanup":
            print(json.dumps(cleanup(dry_run=args.dry_run), ensure_ascii=False, indent=2))
        else:
            print(worktree_root(resolve_main_clone_root()))
    except (RuntimeError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
