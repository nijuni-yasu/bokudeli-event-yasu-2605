# ブランチ fix/2226 レビュー記録

このファイルはブランチ `fix/2226` のレビュー記録です。パス解決の正本は `.agents/skills/review-comments-evaluate/references/review-doc-path.md`。

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 変更ファイルの判定で rename 検出が働く<br>`.github/scripts/detect-deploy-targets.sh` の `git diff --name-only`<br>移動元のパスで判定できず、blob:none の clone では類似度計算のため blob を取りに行く<br>`--no-renames` を付けて対応済み |

---

## 評価セッション（2026-12-04 16:00・shokujii-code-review）

- **評価日時**: 2026-12-04 16:00 JST
- **評価者**: Claude Code（`/shokujii-code-review`）
- **ブランチ名**: `fix/2226`
- **PR**: 未作成
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 変更ファイルの判定で rename 検出が働く<br>`.github/scripts/detect-deploy-targets.sh` の `git diff --name-only`<br>移動元のパスで判定できず、blob:none の clone では類似度計算のため blob を取りに行く<br>`--no-renames` を付けて対応済み |

---

**識別子**: RC-1（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `.github/scripts/detect-deploy-targets.sh:48`

**該当コード（レビュー時点の diff）**:

```diff
+# 2 点 diff（ツリー同士の比較）。祖先関係が無くても（production のロールバック等）差分を取れる。
+CHANGED="$(git diff --name-only "$BASE_SHA" "$HEAD_SHA")"
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: `git diff --name-only` は既定で rename 検出が働き、移動先のパスしか出ない。`plan` ジョブは `filter: blob:none` で clone するため、類似度計算のために blob を逐次取得して遅くなる → `--no-renames` を付け、移動元・移動先の両方のパスで判定する。

**コメント要約**: 変更ファイルの判定で rename 検出が働く<br>`.github/scripts/detect-deploy-targets.sh` の `git diff --name-only`<br>移動元のパスで判定できず、blob:none の clone では類似度計算のため blob を取りに行く<br>`--no-renames` を付けて対応済み

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 例えば `functions/` から別ディレクトリへファイルを移すと、移動元側の対象（functions）が判定から漏れる。修正方針が一意で工数 S のため、手順 3b で自動修正した。
