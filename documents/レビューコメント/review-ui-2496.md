# ブランチ ui/2496 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 4514931885 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害, 👤 UX | 🔧 微修正 | S | メール欄の入力例に含まれる `@` が vue-i18n のリンク構文として解釈され、コンパイルエラーになる<br>`base/src/locales/messages/ja.ts` の `manage.forms.answer_placeholder.email`<br>メール欄の placeholder が正しく表示されない<br>enterprise と同じく `{'@'}` でリテラル化した |

---

## 評価セッション（2026-11-10 01:12・review-comments-evaluate）

- **評価日時**: 2026-11-10 01:12 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `ui/2496`
- **PR**: #2497
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 4（Codex「Didn't find any major issues」サマリ 2 件、Copilot の「修正が必要な指摘はありませんでした」返信 1 件、レビュー依頼定型文 1 件）
- **重複除外**: なし
- **備考**: watcher は `partial: true` で wake したが、Codex は `02661d22b` のレビューを完了しており指摘なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 4514931885 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害, 👤 UX | 🔧 微修正 | S | メール欄の入力例に含まれる `@` が vue-i18n のリンク構文として解釈され、コンパイルエラーになる<br>`base/src/locales/messages/ja.ts` の `manage.forms.answer_placeholder.email`<br>メール欄の placeholder が正しく表示されない<br>enterprise と同じく `{'@'}` でリテラル化した |

---

**識別子**: RC-1（GitHub id: 4514931885）

**レビュワー**: Copilot

**指摘箇所**: `base/src/locales/messages/ja.ts:1271`

**該当コード（レビュー時点の diff）**:

```diff
@@ -1267,6 +1267,11 @@ export default {
       fields_empty_hint: '氏名や参加目的など、参加者に聞きたいことを設定できます。',
       field_count: '{count} / {max} 問',
       question_number: '設問 {number}',
+      answer_placeholder: {
+        email: '例：example@example.com',
```

**レビュワーのコメント（原文）**:

[must] vue-i18n のメッセージでは `@` はリンク構文の特殊文字なので、この文字列をメール欄の `$t()` で評価すると `Invalid linked format` などのコンパイルエラーになります。既存の `enterprise/src/locales/messages/ja.ts:18` と同様に `{'@'}` でリテラル化し、入力例を正常に翻訳できるようにしてください。

**コメント要約**: メール欄の入力例に含まれる `@` が vue-i18n のリンク構文として解釈され、コンパイルエラーになる。場所は `base/src/locales/messages/ja.ts` の `manage.forms.answer_placeholder.email`。メール欄の placeholder が正しく表示されない。enterprise と同じく `{'@'}` でリテラル化した。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害, 👤 UX

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: `createI18n` で修正前の文字列を評価すると `Message compilation error: Invalid linked format` が出ることをローカルで再現した。本 PR で追加した文言の不具合で、修正方針も既存の enterprise の書き方に合わせる一通りなので自動修正の対象。修正後は `例：example@example.com` と表示されることを確認した。
