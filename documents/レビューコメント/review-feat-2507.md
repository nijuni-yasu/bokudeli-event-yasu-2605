# ブランチ feat/2507 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | ファイル選択ハンドラで `e.target` を `as HTMLInputElement` でキャストしている<br>`base/src/components/eventcreate/EventDescEditor.vue` の `onFileSelected`<br>規約の「`as` を使わない」に反する<br>`instanceof HTMLInputElement` の型ガードに置き換える |
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 関数 props `uploadImage` の型を `eslint-disable` 付きでインライン定義している<br>`base/src/components/eventcreate/EventDescEditor.vue` の `defineProps`<br>規約の「関数 props は型エイリアスを定義する（eslint-disable 不可）」に反する<br>`managePathResolvers.ts` と同じく `.ts` に `_` 付き引数の型エイリアスを置いて import する |

---

## 評価セッション（2026-12-02 19:39・shokujii-code-review）

- **評価日時**: 2026-12-02 19:39 JST
- **評価者**: Claude Code（`/shokujii-code-review`）
- **ブランチ名**: `feat/2507`
- **PR**: 未作成
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | ファイル選択ハンドラで `e.target` を `as HTMLInputElement` でキャストしている<br>`base/src/components/eventcreate/EventDescEditor.vue` の `onFileSelected`<br>規約の「`as` を使わない」に反する<br>`instanceof HTMLInputElement` の型ガードに置き換える |
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 関数 props `uploadImage` の型を `eslint-disable` 付きでインライン定義している<br>`base/src/components/eventcreate/EventDescEditor.vue` の `defineProps`<br>規約の「関数 props は型エイリアスを定義する（eslint-disable 不可）」に反する<br>`managePathResolvers.ts` と同じく `.ts` に `_` 付き引数の型エイリアスを置いて import する |

---

**識別子**: RC-1（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `base/src/components/eventcreate/EventDescEditor.vue:144`

**該当コード（レビュー時点の diff）**:

```diff
+const onFileSelected = async (e: Event) => {
+  const input = e.target as HTMLInputElement
+  const files = Array.from(input.files ?? [])
+  input.value = ''
+  if (editor.value == null || files.length === 0) return
+  await insertImages(editor.value, files)
+}
```

**レビュワーのコメント（原文）**:

🟡 `e.target as HTMLInputElement` は `as` キャスト。規約では `as` を使わず型で解決する。`instanceof HTMLInputElement` の型ガードで絞り込む。

**コメント要約**: ファイル選択ハンドラで `e.target` を `as HTMLInputElement` でキャストしている。場所は `EventDescEditor.vue` の `onFileSelected`。規約の「`as` を使わない」に反する。`instanceof HTMLInputElement` の型ガードに置き換える。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 本 PR で新規に書いたコードの規約違反で、直し方が一つに決まるため自動修正した。

---

**識別子**: RC-2（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `base/src/components/eventcreate/EventDescEditor.vue:30`

**該当コード（レビュー時点の diff）**:

```diff
+const props = withDefaults(
+  defineProps<{
+    readonly?: boolean
+    error?: boolean
+    /** 本文画像をアップロードし、表示用 URL を返す。失敗時は表示用メッセージを持つ Error を投げる */
+    // 関数型のパラメータ名に no-unused-vars が出る（CommunityEdit.vue と同じ回避）
+    // eslint-disable-next-line no-unused-vars
+    uploadImage: (file: File) => Promise<string>
+  }>(),
+  { readonly: false, error: false },
+)
```

**レビュワーのコメント（原文）**:

🟡 関数 props を `eslint-disable` 付きのインライン型で定義している。規約は「関数 props は型エイリアスを定義し、eslint-disable は不可」。`managePathResolvers.ts` と同じく `.ts` に型エイリアス（引数名は `_` 始まり）を置いて import する。

**コメント要約**: 関数 props `uploadImage` の型を `eslint-disable` 付きでインライン定義している。場所は `EventDescEditor.vue` の `defineProps`。規約の「関数 props は型エイリアスを定義する（eslint-disable 不可）」に反する。`.ts` に型エイリアス `EventDescImageUploader` を置いて import する。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: `.vue` 内の型エイリアスでも no-unused-vars が出るため、既存の `managePathResolvers.ts` と同じく `.ts` 側へ置いた。直し方が一つに決まるため自動修正した。
