# ブランチ ai/2557-worktree-per-issue レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📑 仕様書 | 📄 ドキュメントのみ | S | スキルの削除条件の説明が実装と食い違う<br>git-reflect-after-commit の標準フロー開始前の注記<br>pushed だがマージ済み PR に無いコミットも残る理由が読めない<br>「マージ済み PR に含まれないコミット」に直した |
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | gh が無い環境で FileNotFoundError が素通りする<br>worktree_manager.py の gh_pr_list<br>cleanup 全体がトレースバックで落ちる<br>OSError を RuntimeError に変換し、worktree ごとの skip にした |
| [x] | RC-3 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | — | 🔧 微修正 | S | テストに branch_slug と同じ処理の関数がある<br>worktree_manager_test.py の branch_file<br>重複実装で、命名規則を変えたときにずれる<br>wm.branch_slug を使うようにした |
| [x] | RC-4 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | — | 🔧 微修正 | S | 使わない戻り値を `_, _` で受けている<br>worktree_manager_test.py の test_cleanup_skips_unsafe_cases<br>読み手に意図のない代入に見える<br>戻り値を受けない呼び出しにした |

---

## 評価セッション（2026-12-05 23:06・shokujii-code-review）

- **評価日時**: 2026-12-05 23:06 JST
- **評価者**: Claude Code（`/shokujii-code-review`）
- **ブランチ名**: `ai/2557-worktree-per-issue`
- **PR**: 未作成
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📑 仕様書 | 📄 ドキュメントのみ | S | スキルの削除条件の説明が実装と食い違う<br>git-reflect-after-commit の標準フロー開始前の注記<br>pushed だがマージ済み PR に無いコミットも残る理由が読めない<br>「マージ済み PR に含まれないコミット」に直した |
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | gh が無い環境で FileNotFoundError が素通りする<br>worktree_manager.py の gh_pr_list<br>cleanup 全体がトレースバックで落ちる<br>OSError を RuntimeError に変換し、worktree ごとの skip にした |
| [x] | RC-3 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | — | 🔧 微修正 | S | テストに branch_slug と同じ処理の関数がある<br>worktree_manager_test.py の branch_file<br>重複実装で、命名規則を変えたときにずれる<br>wm.branch_slug を使うようにした |
| [x] | RC-4 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | — | 🔧 微修正 | S | 使わない戻り値を `_, _` で受けている<br>worktree_manager_test.py の test_cleanup_skips_unsafe_cases<br>読み手に意図のない代入に見える<br>戻り値を受けない呼び出しにした |

---

**識別子**: RC-1（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `.agents/skills/git-reflect-after-commit/SKILL.md:36`

**該当コード（レビュー時点の diff）**:

```diff
+worktree は PR がマージされた後、次に標準フローを始めたときの手順 3-1 で削除される。未コミット変更・未 push のコミット・open PR がある worktree と、いま作業中の worktree は削除しない。
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [📄ドキュメントのみ/S]: スキルの削除条件が「未 push のコミット」となっているが、実装の判定は「マージ済み PR の head に含まれないコミット」→ 文言を実装に合わせる

**コメント要約**: スキルの削除条件の説明が実装と食い違う。git-reflect-after-commit の標準フロー開始前の注記。push 済みでもマージ済み PR に無いコミットがあれば残る理由が読めない。「マージ済み PR に含まれないコミット」に直した。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📑 仕様書

**変更種別**: 📄 ドキュメントのみ

**想定工数**: S

**判断理由**: 手順書と `worktree_manager.py cleanup` の判定（`_head_in_merged_pr`）を一致させるため。

---

**識別子**: RC-2（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `.agents/scripts/worktree_manager.py:164`

**該当コード（レビュー時点の diff）**:

```diff
+def gh_pr_list(branch: str, repo: str = DEFAULT_ORIGIN_REPO) -> list[dict[str, Any]]:
+    result = subprocess.run(
+        [
+            "gh", "pr", "list", "--repo", repo, "--head", branch, "--state", "all",
+            "--json", "number,state,headRefOid",
+        ],
+        capture_output=True,
+        text=True,
+        check=False,
+    )
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: `gh` が未インストールだと `subprocess.run` が `FileNotFoundError` を投げ、cleanup 全体が落ちる → `OSError` を `RuntimeError` に変換し、worktree ごとに skip にする

**コメント要約**: gh が無い環境で FileNotFoundError が素通りする。worktree_manager.py の gh_pr_list。cleanup 全体がトレースバックで落ちる。OSError を RuntimeError に変換し、worktree ごとの skip にした。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: PR の状態が分からないときは削除しない方針なので、例外も skip 理由（`pr_lookup_failed`）として扱うのが一貫する。

---

**識別子**: RC-3（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `.agents/scripts/worktree_manager_test.py:213`

**該当コード（レビュー時点の diff）**:

```diff
+def branch_file(branch: str) -> str:
+    return branch.replace("/", "-")
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: テストの `branch_file` が `wm.branch_slug` と同じ処理の重複 → `wm.branch_slug` を使う

**コメント要約**: テストに branch_slug と同じ処理の関数がある。worktree_manager_test.py の branch_file。重複実装で、命名規則を変えたときにずれる。wm.branch_slug を使うようにした。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: —（規約違反ではなく重複の整理のため）

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 差分品質（Q-1）の重複実装に当たる。

---

**識別子**: RC-4（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `.agents/scripts/worktree_manager_test.py:151`

**該当コード（レビュー時点の diff）**:

```diff
+        _, _ = self._make("feat/22-unmerged")
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: テストの `_, _ = self._make(...)` は不要な代入 → 戻り値を捨てる呼び出しにする

**コメント要約**: 使わない戻り値を `_, _` で受けている。worktree_manager_test.py の test_cleanup_skips_unsafe_cases。読み手に意図のない代入に見える。戻り値を受けない呼び出しにした。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: —（可読性のみ）

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 不要な変数への代入の中継に当たる。

---

## 評価セッション（2026-12-05 23:16・review-comments-evaluate）

- **評価日時**: 2026-12-05 23:16 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `ai/2557-worktree-per-issue`
- **PR**: #2558
- **対象 HEAD**: `7e38855`
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 4（Codex usage limits 返信 2 件、Codex Review Summary「Failed」1 件、Codex への依頼コメント 1 件）
- **重複除外**: なし
- **partial**: true（Codex は usage limits によりレビュー未実施。D-10 に従い「外部AIレビュー未実施」として扱う）
- **結果**: 新規 RC なし
